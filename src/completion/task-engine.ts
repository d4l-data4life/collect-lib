import { isAfter } from 'date-fns';
import { DateTime, Duration } from 'luxon';
import {
  getTimeFuncs,
  isBeforeStartDate,
  isNotAfterEndDate,
  isNotBeforeStartDate,
  overwriteTime,
  TimeFuncs,
  timeOverwriter,
  TimeWindow,
  TimeZone,
  timezonelessDate,
} from '../timefuncs';
import { CompletionStatus, TaskFrequency } from '../types';
import { LatestWindow, ResourceCompletion, WindowResult } from './types';

/**
 * Calculates the Task Windows of one participant for one Task and their Completion Status.
 * All windows are calculated in `zone`, the participant's time zone (luxon's default zone if undefined).
 */
export class TaskEngine {
  now: Date;
  frequency: TaskFrequency;
  startDate: Date | undefined;
  endDate: Date | undefined;
  enrollmentDate: Date;
  taskResults: ResourceCompletion[];
  zone?: TimeZone;
  readonly effectiveStartDate: Date;
  readonly effectiveEndDate: Date | undefined;

  constructor(
    frequency: TaskFrequency,
    taskResults: ResourceCompletion[],
    enrollmentDate: Date,
    startDate: Date | undefined,
    endDate: Date | undefined,
    now?: Date,
    zone?: TimeZone
  ) {
    this.zone = zone;
    this.now = now ?? new Date();
    this.frequency = frequency;
    this.enrollmentDate = enrollmentDate;
    this.startDate = startDate ? overwriteTime(startDate, frequency.start, zone) : undefined;
    this.endDate = endDate;
    const taskStart = timezonelessDate(frequency.start, zone);
    this.effectiveStartDate =
      this.startDate && isAfter(this.startDate, taskStart) ? this.startDate : taskStart;
    const taskEnd = frequency.end !== undefined ? timezonelessDate(frequency.end, zone) : undefined;
    this.effectiveEndDate = taskEnd && endDate && endDate < taskEnd ? endDate : (taskEnd ?? endDate);
    const end = this.effectiveEndDate;
    this.taskResults = sortByTime(
      end ? taskResults.filter((result) => new Date(result.time) < end) : taskResults
    );
  }

  process(): WindowResult[] {
    const { frequency } = this;
    const events: WindowResult[] = [];
    switch (frequency.type) {
      case 'single':
        events.push(...this.handleSingleTask());
        break;
      case 'onDemand':
        events.push(...this.handleOnDemandTask());
        break;
      default:
        events.push(...this.handleRecurringTask());
        break;
    }
    return events;
  }

  /**
   * The Latest Window: the window of `process()` with the latest Beginning not after now, with its Expiration.
   * Undefined if there is none, and for a recurring Task before its start, even with generated results.
   */
  latestWindow(): LatestWindow | undefined {
    const { frequency } = this;
    if (frequency.type === 'single' || frequency.type === 'onDemand') {
      const beginning = this.effectiveStartDate;
      const [first] = this.taskResults;
      if (beginning > this.now) {
        return undefined;
      }
      // On-demand Tasks have a window only once done, and no Expiration
      if (frequency.type === 'onDemand') {
        return first && { beginning, status: 'completed' };
      }
      const expiration = this.windowExpiration(beginning);
      const status = first ? resultStatus(first) : this.singleWindowStatus(expiration);
      return { beginning, ...(expiration && { expiration }), status };
    }
    const buckets = this.buckets();
    if (!buckets.started) {
      return undefined;
    }
    const { timeFuncs, startWindow, currentWindow } = buckets;
    const previous = (window: TimeWindow) => timeFuncs.window(timeFuncs.add(window.start, -1));
    // The current window counts once it has begun
    let window = currentWindow.start > this.now ? previous(currentWindow) : currentWindow;
    // After the end, the last window that began before it
    const end = this.effectiveEndDate;
    if (end && window.start >= end) {
      const endWindow = timeFuncs.window(end);
      window = endWindow.start < end ? endWindow : previous(endWindow);
    }
    if (window.start < startWindow.start) {
      return undefined;
    }
    const beginning = window.start;
    // A window holds the results of its calendar window, also those before its start time of day
    const calendarStart = DateTime.fromJSDate(beginning, { zone: this.zone })
      .startOf(timeFuncs.unit)
      .toJSDate();
    const result = this.taskResults.find((taskResult) => {
      const time = new Date(taskResult.time);
      return time >= calendarStart && time <= window.end;
    });
    const slotEnd = this.availabilitySlotEnd(beginning);
    const status = result
      ? resultStatus(result)
      : // Begins before the end, so the window exists
        this.emptyWindowStatus(beginning, beginning.getTime() === currentWindow.start.getTime(), slotEnd)!;
    const expiration = this.expiration(slotEnd, window.end);
    return { beginning, ...(expiration && { expiration }), status };
  }

  private handleSingleTask(): WindowResult[] {
    const { taskResults } = this;
    const isAfterStart = isNotBeforeStartDate(this.effectiveStartDate, this.now);
    if (!isAfterStart) {
      return [];
    }
    if (taskResults.length < 1) {
      const expiration = this.windowExpiration(this.effectiveStartDate);
      return [
        {
          id: '',
          window: this.formatWindow(this.effectiveStartDate),
          time: '',
          status: this.singleWindowStatus(expiration),
        },
      ];
    }
    return taskResults.map((el) => ({
      id: el.id,
      window: this.formatWindow(this.effectiveStartDate),
      time: el.time,
      status: el.skipped ? 'skipped' : 'completed',
    }));
  }

  /**
   * Expiration of the Task Window that begins at `beginning`: the first of the end of its calendar
   * window (recurring Tasks, e.g. midnight for daily), the end of its availability slot and the schedule end.
   * Results are sorted into windows by calendar window, so this keeps Expiration and Completion Status in line.
   * Undefined when none is known, e.g. for on-demand Tasks.
   */
  windowExpiration(beginning: Date): Date | undefined {
    const { frequency } = this;
    if (frequency.type === 'onDemand') {
      return undefined;
    }
    const calendarEnd =
      frequency.type !== 'single'
        ? getTimeFuncs(frequency, this.startDate, this.zone).window(beginning).end
        : undefined;
    return this.expiration(this.availabilitySlotEnd(beginning), calendarEnd);
  }

  /**
   * End of the availability slot for an occurrence starting at `windowStart`, i.e.
   * `windowStart + availabilityDuration`, clamped to the schedule end. Returns undefined when there
   * is no (or an invalid/non-positive) availabilityDuration — the occurrence is then open for the
   * whole window, matching the previous behaviour. Mirrors the phoenix task-engine so the reported
   * status reflects when participants can actually still act.
   */
  private availabilitySlotEnd(windowStart: Date): Date | undefined {
    const { availabilityDuration } = this.frequency;
    const duration = availabilityDuration ? Duration.fromISO(availabilityDuration) : undefined;
    if (!duration || !duration.isValid || duration.toMillis() <= 0) {
      return undefined;
    }
    const slotEnd = DateTime.fromJSDate(windowStart, { zone: this.zone }).plus(duration).toJSDate();
    const end = this.effectiveEndDate;
    return end && end < slotEnd ? end : slotEnd;
  }

  private expiration(slotEnd: Date | undefined, calendarEnd?: Date): Date | undefined {
    const ends = [slotEnd, this.effectiveEndDate];
    if (calendarEnd) {
      // The calendar window ends at its last millisecond, e.g. 23:59:59.999
      ends.push(new Date(calendarEnd.getTime() + 1));
    }
    return ends
      .filter((end): end is Date => end !== undefined)
      .reduce<Date | undefined>((a, b) => (a && a < b ? a : b), undefined);
  }

  private singleWindowStatus(expiration: Date | undefined): CompletionStatus {
    return isNotAfterEndDate(expiration, this.now) ? 'pending' : 'missed';
  }

  private formatWindow(date: Date): string {
    return DateTime.fromJSDate(date, { zone: this.zone }).toISO()!;
  }

  private handleOnDemandTask(): WindowResult[] {
    const { taskResults } = this;
    return taskResults.map((el) => ({
      id: el.id,
      window: this.formatWindow(this.effectiveStartDate),
      time: el.time,
      status: 'completed',
    }));
  }

  private handleRecurringTask(): WindowResult[] {
    const buckets = this.buckets();
    if (!buckets.started) {
      // If we are before start time, use all events because of timemachine
      return this.taskResults.map((el) => ({
        id: el.id,
        window: this.formatWindow(buckets.timeFuncs.window(new Date(el.time)).start),
        time: el.time,
        status: 'completed',
      }));
    }
    const { timeFuncs, count: numBuckets } = buckets;

    const eventBuckets: ResourceCompletion[][] = [...Array(numBuckets)].map(() => []);
    const outOfTimeRange: ResourceCompletion[] = [];

    for (const taskResult of this.taskResults) {
      const timeDiff = buckets.index(new Date(taskResult.time));
      if (0 <= timeDiff && timeDiff < numBuckets) {
        eventBuckets[timeDiff].push(taskResult);
      } else {
        outOfTimeRange.push(taskResult);
      }
    }

    const results: WindowResult[] = [];
    if (outOfTimeRange.length > 0) {
      results.push(
        ...outOfTimeRange.map((el) => this.resultWindow(el, timeFuncs.window(new Date(el.time)).start))
      );
    }

    for (let i = 0; i < numBuckets; i++) {
      const window = buckets.beginning(i);
      const result =
        eventBuckets[i].length > 0
          ? this.resultWindow(eventBuckets[i][0], window)
          : this.emptyWindow(window, i === numBuckets - 1);
      if (result) {
        results.push(result);
      }
    }

    return results;
  }

  // The recurring windows from the start to now, numbered from 0, with the window of any date as its bucket index.
  // Not `started` while now is before the start: then every window lies in the future.
  private buckets():
    | { started: false; timeFuncs: TimeFuncs }
    | {
        started: true;
        timeFuncs: TimeFuncs;
        startWindow: TimeWindow;
        currentWindow: TimeWindow;
        count: number;
        index: (date: Date) => number;
        beginning: (index: number) => Date;
      } {
    const { frequency } = this;
    const timeFuncs = getTimeFuncs(frequency, this.startDate, this.zone);
    const frequencyStart = this.effectiveStartDate;
    // Do not start before program enrollment time
    const startTime =
      this.enrollmentDate && this.enrollmentDate > frequencyStart ? this.enrollmentDate : frequencyStart;
    if (isBeforeStartDate(startTime, this.now)) {
      return { started: false, timeFuncs };
    }
    const startWindow = timeFuncs.window(startTime);
    const currentWindow = timeFuncs.window(this.now);
    const setStartTime = timeOverwriter(frequency.start, this.zone);
    return {
      started: true,
      timeFuncs,
      startWindow,
      currentWindow,
      count: Math.max(timeFuncs.diff(currentWindow.start, startWindow.start) + 1, 1),
      index: (date) => timeFuncs.diff(timeFuncs.window(date).start, startWindow.start),
      beginning: (index) => setStartTime(timeFuncs.add(startWindow.start, index)),
    };
  }

  private resultWindow(result: ResourceCompletion, window: Date): WindowResult {
    return {
      id: result.id,
      window: this.formatWindow(window),
      time: result.time,
      status: resultStatus(result),
    };
  }

  private emptyWindow(window: Date, isCurrentWindow: boolean): WindowResult | undefined {
    const status = this.emptyWindowStatus(window, isCurrentWindow, this.availabilitySlotEnd(window));
    return status && { id: '', window: this.formatWindow(window), time: '', status };
  }

  private emptyWindowStatus(
    window: Date,
    isCurrentWindow: boolean,
    slotEnd: Date | undefined
  ): CompletionStatus | undefined {
    if (!isNotAfterEndDate(this.effectiveEndDate, window)) {
      return undefined;
    }
    const withinSlot = !slotEnd || !isAfter(this.now, slotEnd);
    return isCurrentWindow && isNotAfterEndDate(this.effectiveEndDate, this.now) && withinSlot
      ? 'pending'
      : 'missed';
  }
}

const sortByTime = (results: ResourceCompletion[]): ResourceCompletion[] =>
  [...results].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

const resultStatus = (result: ResourceCompletion): CompletionStatus =>
  result.skipped ? 'skipped' : 'completed';

import { isAfter } from 'date-fns';
import { DateTime, Duration } from 'luxon';
import {
  getTimeFuncs,
  isBeforeStartDate,
  isNotAfterEndDate,
  isNotBeforeStartDate,
  overwriteTime,
  TimeZone,
  timezonelessDate,
} from '../timefuncs';
import { TaskFrequency } from '../types';
import { ResourceCompletion, WindowResult } from './types';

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
    this.taskResults = taskResults;
    this.enrollmentDate = enrollmentDate;
    this.startDate = startDate ? overwriteTime(startDate, frequency.start, zone) : undefined;
    this.endDate = endDate;
  }

  /**
   * Uses the later of startDate and task.frequency.start
   * and returns the date. The frequency start ignores timezone
   */
  get effectiveStartDate() {
    const start = timezonelessDate(this.frequency.start, this.zone);
    if (this.startDate && isAfter(this.startDate, start)) {
      return this.startDate;
    }
    return start;
  }

  /**
   * Uses the earlier of endDate and task.frequency.end
   * and returns undefined if both are undefined
   * Frequency.end ignores timezones
   */
  get effectiveEndDate() {
    if (this.frequency.end !== undefined && !this.endDate) {
      return timezonelessDate(this.frequency.end, this.zone);
    }
    if (this.frequency.end == undefined && !!this.endDate) {
      return this.endDate;
    }
    if (this.frequency.end !== undefined && !!this.endDate) {
      const taskEnd = timezonelessDate(this.frequency.end, this.zone);
      return this.endDate < taskEnd ? this.endDate : taskEnd;
    }
    return undefined;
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
    const ends = [this.availabilitySlotEnd(beginning), this.effectiveEndDate];
    if (frequency.type !== 'single') {
      const timeFuncs = getTimeFuncs(frequency, this.startDate, this.zone);
      // The calendar window ends at its last millisecond, e.g. 23:59:59.999
      ends.push(new Date(timeFuncs.window(beginning).end.getTime() + 1));
    }
    return ends
      .filter((end): end is Date => end !== undefined)
      .reduce<Date | undefined>((a, b) => (a && a < b ? a : b), undefined);
  }

  private formatWindow(date: Date): string {
    return DateTime.fromJSDate(date, { zone: this.zone }).toISO()!;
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

  handleSingleTask(): WindowResult[] {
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
          // Once the availability slot or the schedule has ended the participant can no longer act -> missed
          status: isNotAfterEndDate(expiration, this.now) ? 'pending' : 'missed',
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

  handleRecurringTask(): WindowResult[] {
    const { frequency, taskResults } = this;
    const timeFuncs = getTimeFuncs(frequency, this.startDate, this.zone);
    const frequencyStart = this.effectiveStartDate;
    // Do not start before program enrollment time
    const startTime =
      this.enrollmentDate && this.enrollmentDate > frequencyStart ? this.enrollmentDate : frequencyStart;
    if (isBeforeStartDate(startTime, this.now)) {
      // If we are before start time, use all events because of timemachine
      return taskResults.map((el) => ({
        id: el.id,
        window: this.formatWindow(timeFuncs.window(new Date(el.time)).start),
        time: el.time,
        status: 'completed',
      }));
    }
    const startWindow = timeFuncs.window(startTime);
    const currentWindow = timeFuncs.window(this.now);
    const numBuckets = Math.max(timeFuncs.diff(currentWindow.start, startWindow.start) + 1, 1);

    const sortedResults = [...taskResults].sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
    );
    const eventBuckets: ResourceCompletion[][] = [...Array(numBuckets)].map(() => []);
    const outOfTimeRange: ResourceCompletion[] = [];

    // Sort task results into time buckets
    for (const taskResult of sortedResults) {
      const timeWindow = timeFuncs.window(new Date(taskResult.time));
      const timeDiff = timeFuncs.diff(timeWindow.start, startWindow.start);
      if (0 <= timeDiff && timeDiff < numBuckets) {
        eventBuckets[timeDiff].push(taskResult);
      } else {
        outOfTimeRange.push(taskResult);
      }
    }

    const results: WindowResult[] = [];
    // Add all events that are outside of the sorted time range
    if (outOfTimeRange.length > 0) {
      results.push(
        ...outOfTimeRange.map(
          (el) =>
            <WindowResult>{
              id: el.id,
              window: this.formatWindow(timeFuncs.window(new Date(el.time)).start),
              time: el.time,
              status: el.skipped ? 'skipped' : 'completed',
            }
        )
      );
    }

    const isCurrentTimeWindow = (index: number) => index === numBuckets - 1;
    // Handle each bucket separately
    for (let i = 0; i < numBuckets; i++) {
      const window = overwriteTime(timeFuncs.add(startWindow.start, i), frequency.start, this.zone)!;
      if (eventBuckets[i].length > 0) {
        results.push({
          id: eventBuckets[i][0].id,
          window: this.formatWindow(window),
          time: eventBuckets[i][0].time,
          status: eventBuckets[i][0].skipped ? 'skipped' : 'completed',
        });
      } else {
        if (!isNotAfterEndDate(this.effectiveEndDate, window)) {
          continue;
        }
        // The current window is only still 'pending' while its availability slot is open; once the
        // slot has passed the participant can no longer act, so it counts as 'missed' like the app.
        const slotEnd = this.availabilitySlotEnd(window);
        const withinSlot = !slotEnd || !isAfter(this.now, slotEnd);
        results.push({
          id: '',
          window: this.formatWindow(window),
          time: '',
          status:
            isCurrentTimeWindow(i) && isNotAfterEndDate(this.effectiveEndDate, this.now) && withinSlot
              ? 'pending'
              : 'missed',
        });
      }
    }

    return results;
  }

  handleOnDemandTask(): WindowResult[] {
    const { taskResults } = this;
    return taskResults.map((el) => ({
      id: el.id,
      window: this.formatWindow(this.effectiveStartDate),
      time: el.time,
      status: 'completed',
    }));
  }
}

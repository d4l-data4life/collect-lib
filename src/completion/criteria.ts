import { DateTime, Duration } from 'luxon';
import { overwriteTime, TimeZone } from '../timefuncs';
import {
  CompletionStatus,
  CompletionTask,
  CriteriaInput,
  CriteriaResult,
  LatestWindow,
  ProgramStep,
  RelativeSchedule,
  RelativeScheduleInput,
  SubjectCompletion,
  TaskFrequency,
  TaskType,
} from '../types';
import { createTaskEngine, findTaskStep } from './completion';
import { participantZone } from './zone';

/**
 * The statuses criteria on a Task can match, the same for every Task type.
 * On-demand Tasks allow no criteria.
 */
export const criteriaStatuses = (frequency: TaskFrequency): CompletionStatus[] =>
  frequency.type === 'onDemand' ? [] : ['completed', 'skipped', 'pending', 'missed'];

export type LatestWindowInput = {
  subject: SubjectCompletion;
  taskType: TaskType;
  task: CompletionTask;
  step: ProgramStep;
  now?: Date;
};

/**
 * A participant's Latest Window for a Task at `now`, in the participant's time zone.
 * Undefined while the Task has not started for the participant.
 */
export const getLatestWindow = ({
  subject,
  taskType,
  task,
  step,
  now = new Date(),
}: LatestWindowInput): LatestWindow | undefined => {
  const { engine } = createTaskEngine(subject, taskType, task, step, now) ?? {};
  return engine?.latestWindow();
};

/**
 * When a Recipient with a Relative Schedule is released: Beginning + N or Expiration − N of their Latest Window.
 * Days are calendar days in `zone`, the participant's time zone, at the Task's start time of day.
 * May lie in the past. Undefined when counting before an unknown Expiration.
 */
export const plannedReleaseTime = (
  schedule: RelativeSchedule,
  latestWindow: LatestWindow,
  frequency: TaskFrequency,
  zone: TimeZone
): Date | undefined => {
  const offset = { [schedule.unit]: schedule.amount };
  const anchor = schedule.anchor === 'beginning' ? latestWindow.beginning : latestWindow.expiration;
  if (!anchor) {
    return undefined;
  }
  const time = DateTime.fromJSDate(anchor, { zone });
  const releaseTime = (schedule.anchor === 'beginning' ? time.plus(offset) : time.minus(offset)).toJSDate();
  // Not at an Expiration's midnight, but when the Task starts, like its windows
  return schedule.unit === 'days' ? overwriteTime(releaseTime, frequency.start, zone) : releaseTime;
};

/**
 * Evaluates criteria for every participant in `statistics`, each in their own time zone, by subject ID.
 * Nobody matches when the criteria's Task has no step.
 * With a Relative Schedule, everyone with a Latest Window gets a planned release time, matching or not:
 * activating a Relative Schedule plans a release for each of them, and checks the status only at that time.
 */
export const evaluateCriteria = ({
  statistics,
  criteria,
  relativeSchedule,
  task,
  steps,
  now = new Date(),
}: CriteriaInput): { [subjectID: string]: CriteriaResult } => {
  const { taskType, taskName } = criteria;
  const step = findTaskStep(steps, taskType, taskName);
  const results: { [subjectID: string]: CriteriaResult } = {};
  for (const subject of Object.values(statistics)) {
    const latestWindow = step ? getLatestWindow({ subject, taskType, task, step, now }) : undefined;
    const matches = latestWindow?.status === criteria.status;
    const releaseTime =
      relativeSchedule && latestWindow
        ? plannedReleaseTime(relativeSchedule, latestWindow, task.frequency, participantZone(subject))
        : undefined;
    results[subject.subjectID] = {
      ...(latestWindow && { latestWindow }),
      matches,
      ...(releaseTime && { plannedReleaseTime: releaseTime }),
    };
  }
  return results;
};

/** The largest allowed N per unit. */
export type MaxAmount = { [unit in RelativeSchedule['unit']]: number };

/**
 * The anchors a Relative Schedule may use, each with its largest N; a missing anchor is not allowed,
 * a missing `maxAmount` means no upper bound.
 */
export type RelativeScheduleRange = {
  beginning?: { maxAmount?: MaxAmount };
  expiration?: { maxAmount: MaxAmount };
};

/**
 * Which anchors and N a Relative Schedule for criteria with `status` on the Task may use.
 * Planned release times must stay inside the window, so N must be greater than 0 and less than the window length.
 */
export const relativeScheduleRange = (
  task: Pick<CompletionTask, 'frequency'>,
  step: ProgramStep,
  status: CompletionStatus
): RelativeScheduleRange => {
  // On-demand Tasks have no windows to time against and allow no criteria at all
  if (task.frequency.type === 'onDemand') {
    return {};
  }
  const length = windowLengthHours(task.frequency, step);
  // Without a known length there is no Expiration and no upper bound
  if (length === undefined) {
    return { beginning: {} };
  }
  const maxAmount = { hours: Math.ceil(length) - 1, days: Math.ceil(length / 24) - 1 };
  // Before the Expiration the window is still open, so nobody has missed it yet
  if (status === 'missed') {
    return { beginning: { maxAmount } };
  }
  return { beginning: { maxAmount }, expiration: { maxAmount } };
};

/**
 * Whether a Relative Schedule for criteria fits the range rules of `relativeScheduleRange`:
 * an allowed anchor, a known unit, and N a whole number from 1 up to the anchor's largest N.
 * Never when the criteria's Task has no step.
 */
export const isRelativeScheduleAllowed = ({
  criteria,
  relativeSchedule,
  task,
  steps,
}: RelativeScheduleInput): boolean => {
  const { amount, unit, anchor } = relativeSchedule;
  const step = findTaskStep(steps, criteria.taskType, criteria.taskName);
  if (!step || (unit !== 'hours' && unit !== 'days') || (anchor !== 'beginning' && anchor !== 'expiration')) {
    return false;
  }
  const allowed = relativeScheduleRange(task, step, criteria.status)[anchor];
  if (!allowed || !Number.isInteger(amount) || amount < 1) {
    return false;
  }
  return allowed.maxAmount === undefined || amount <= allowed.maxAmount[unit];
};

// The window length all participants share, in hours; undefined when it is not known
const windowLengthHours = (frequency: TaskFrequency, step: ProgramStep): number | undefined => {
  const availability = positiveDurationHours(frequency.availabilityDuration);
  // Rule 1: recurring Task, the recurrence period or the availabilityDuration if shorter.
  // Windows begin at the start time of day but end with their calendar window, so that time is not part of it.
  if (frequency.type !== 'single') {
    const period = recurrencePeriodHours(frequency) - startTimeOfDayHours(frequency.start);
    return availability !== undefined && availability < period ? availability : period;
  }
  // Rule 2: single Task with an availabilityDuration, that duration
  if (availability !== undefined) {
    return availability;
  }
  // Rule 3: step end with an offset (usually step start + offset), that offset
  // Rule 4: otherwise no known length
  return positiveDurationHours(step.end?.offset);
};

// An ISO 8601 duration in hours; undefined if missing, invalid or not positive
const positiveDurationHours = (duration: string | undefined): number | undefined => {
  const hours = duration ? Duration.fromISO(duration).as('hours') : NaN;
  return hours > 0 ? hours : undefined;
};

// The local time of day of the Task's start in hours, e.g. 10.5 for 10:30; Task times ignore time zones
const startTimeOfDayHours = (start: string): number => {
  const time = DateTime.fromISO(start, { setZone: true });
  return time.isValid ? time.hour + time.minute / 60 + time.second / 3600 : 0;
};

// The shortest period of a recurring Task in hours, e.g. 28 days for a monthly Task
const recurrencePeriodHours = (frequency: TaskFrequency): number => {
  const factor = frequency.factor !== undefined && frequency.factor > 1 ? frequency.factor : 1;
  switch (frequency.type) {
    case 'weekly':
      return factor * 7 * 24;
    case 'monthly':
      return shortestMonthsHours(factor);
    default:
      return factor * 24;
  }
};

// The shortest span of `months` consecutive months in hours, starting each month of a non-leap year
const shortestMonthsHours = (months: number): number =>
  Math.min(
    ...Array.from({ length: 12 }, (_, index) => {
      const start = DateTime.utc(2023, index + 1, 1);
      return start.plus({ months }).diff(start, 'hours').hours;
    })
  );

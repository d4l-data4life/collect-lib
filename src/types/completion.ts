import { CompletionStatus, FrequencyType, ProgramStep, RecipientCriteria, RelativeSchedule, Survey } from '.';

/**
 * One questionnaire response, routine recording, recommendation or report of a participant, from data-receiver.
 */
export type ResourceCompletion = {
  id: string;
  time: string; // go:time
  skipped: boolean;
  // questionnaire version, for questionnaire responses only
  version?: string;
};

/** Completion data of one participant, as data-receiver's completion statistics return it. */
export type SubjectCompletion = {
  subjectID: string;
  participantCode: string;
  startDate: string; // go:time
  // IANA time zone from the participant's latest upload that had one, e.g. `Europe/Berlin`
  timeZone?: string;
  // UTC offset of the participant's latest upload in minutes east of UTC, e.g. `60`; used without a valid `timeZone`
  utcOffsetMinutes?: number; // go:int
  // language of the participant's latest upload that had one, e.g. `de`
  language?: string;
  // When each Message and Notification was sent to the participant, by name; added by research-pillars
  responseTimes?: { [responseName: string]: string }; // go:time
  questionnaires: { [name: string]: ResourceCompletion[] };
  routines: { [name: string]: ResourceCompletion[] };
  recommendations: { [name: string]: ResourceCompletion[] };
  reports: { [name: string]: ResourceCompletion[] };
};

export type CompletionStatistics = { [subjectID: string]: SubjectCompletion };

/** Completion Status of one Task Window; `window` is the window's Beginning as ISO timestamp. */
export type WindowResult = {
  id: string;
  window: string;
  time: string;
  status: CompletionStatus;
};

/** A participant's Latest Window for a Task: its Beginning, Expiration if known, and Completion Status. */
export type LatestWindow = {
  beginning: Date;
  expiration?: Date;
  status: CompletionStatus;
};

export type CompletionData = { [inner: string]: { data: WindowResult[]; startDate: Date } };
export type CompletionMap = { [outer: string]: CompletionData };

export type TaskMap = {
  [task: string]: {
    index: number; // go:int
    type: FrequencyType;
  };
};

/** The fields of a questionnaire or routine the completion calculation needs. */
export type CompletionTask = Pick<Survey, 'name' | 'frequency' | 'publishedAt'>;

/** What `evaluateCriteria` evaluates: the criteria's Task and the program's steps, all phases. */
export type CriteriaInput = {
  statistics: CompletionStatistics;
  criteria: RecipientCriteria;
  relativeSchedule?: RelativeSchedule;
  task: CompletionTask;
  steps: ProgramStep[];
  now?: Date;
};

/** What `isRelativeScheduleAllowed` checks: a Relative Schedule for criteria, their Task and the program's steps. */
export type RelativeScheduleInput = {
  criteria: RecipientCriteria;
  relativeSchedule: RelativeSchedule;
  task: CompletionTask;
  steps: ProgramStep[];
};

/**
 * One participant's evaluation of criteria: their Latest Window, whether it has the criteria's status,
 * and with a Relative Schedule when they are released, whether they match or not.
 */
export type CriteriaResult = {
  latestWindow?: LatestWindow;
  matches: boolean;
  plannedReleaseTime?: Date;
};

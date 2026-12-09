import { CompletionStatus, FrequencyType, RecipientCriteria } from '../types';

export type TaskType = RecipientCriteria['taskType'];

/**
 * One questionnaire response, routine recording, recommendation or report of a participant, from data-receiver.
 * Go twin: `pkg/statistics`.
 */
export type ResourceCompletion = {
  id: string;
  time: string;
  skipped: boolean;
  // questionnaire version, for questionnaire responses only
  version?: string;
};

/** Completion data of one participant, as data-receiver's completion statistics return it. Go twin: `pkg/statistics`. */
export type SubjectCompletion = {
  subjectID: string;
  participantCode: string;
  startDate: string;
  // IANA time zone from the participant's latest upload that had one, e.g. `Europe/Berlin`
  timeZone?: string;
  // UTC offset of the participant's latest upload in minutes east of UTC, e.g. `60`; used without a valid `timeZone`
  utcOffsetMinutes?: number;
  // language of the participant's latest upload that had one, e.g. `de`
  language?: string;
  // When each notification was sent to the participant, by notification name; added by research-pillars
  notificationTimes?: { [notificationName: string]: string };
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

export type TaskMap = { [task: string]: { index: number; type: FrequencyType } };

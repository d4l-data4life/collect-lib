// ### ResponseBase
// Common base of [Message](#Message) and [Notification](#Notification).
// `relativeSchedule` and `scheduledAt` exclude each other: set at most one of them.
// Properties | Required | Type | Description
export interface ResponseBase {
  // name | true | string | Primary identifier
  name: string;
  // programName | true | string | The name of the program the item belongs to
  programName: string;
  // recipients | false | string[] | List of subject Ids to receive the item. With `criteria`, set by the server to the Sent recipients.
  recipients?: string[];
  // plannedRecipients | false | string[] | With `criteria`, set by the server to the recipients waiting for their planned release time of the `relativeSchedule`
  plannedRecipients?: string[];
  // fileName | false | string | File used to upload recipients.
  fileName?: string;
  // createdAt | false | string | ISO Date string when the item was created
  createdAt?: string;
  // updatedAt | false | string | ISO Date string when the item was last updated
  updatedAt?: string;
  // sentAt | false | string | ISO Date string when the item was sent
  sentAt?: string;
  // state | false | 'draft' / 'scheduled' / 'sent' | Lifecycle state, set by the server
  state?: ResponseState;
  // scheduledAt | false | string | ISO Date string (UTC) when the item should be released. Excludes `relativeSchedule`.
  scheduledAt?: string;
  // criteria | false | [RecipientCriteria](#RecipientCriteria) | Selects recipients by Completion Status instead of `recipients`
  criteria?: RecipientCriteria;
  // relativeSchedule | false | [RelativeSchedule](#RelativeSchedule) | Release time per recipient relative to their Task Window. Requires `criteria`, excludes `scheduledAt`.
  relativeSchedule?: RelativeSchedule;
}

export type ResponseState = 'draft' | 'scheduled' | 'sent';

// #### RecipientSendState
// Send progress of one recipient, set by the server. Missing until the first send attempt.
// Type | Description
export type RecipientSendState =
  // success | The data dispatcher accepted the item for the recipient
  | 'success'
  // failed | The last attempt failed and is retried
  | 'failed'
  // abandoned | Every attempt failed, it is not retried anymore
  | 'abandoned'
  // planned | Waits for its planned release time `scheduledAt`, when its criteria are checked again
  | 'planned';

// #### TaskType
// Type of a Task.
// Type | Description
export type TaskType =
  // questionnaire | A survey
  | 'questionnaire'
  // routine | A routine
  | 'routine'
  // display | A recommendation or report
  | 'display';

// ### RecipientCriteria
// A participant matches when the Completion Status of their Latest Window for the Task equals `status`.
// Properties | Required | Type | Description
export interface RecipientCriteria {
  // taskType | true | [TaskType](#TaskType) | Type of the Task
  taskType: TaskType;
  // taskName | true | string | Name of the questionnaire, routine or display
  taskName: string;
  // status | true | [CompletionStatus](#CompletionStatus) | Completion Status to match.
  status: CompletionStatus;
}

// #### CompletionStatus
// Completion Status of one Task Window for one participant.
// Type | Description
export type CompletionStatus =
  // completed | The participant completed the Task in the window
  | 'completed'
  // skipped | The participant skipped the routine in the window. Routines only.
  | 'skipped'
  // pending | The window is still open and has no result yet
  | 'pending'
  // missed | The window closed without a result
  | 'missed';

// ### RelativeSchedule
// Release time of each recipient: `amount` `unit` since the Beginning or before the Expiration of their Latest Window.
// Properties | Required | Type | Description
export interface RelativeSchedule {
  // amount | true | number | Number of `unit`s, greater than 0
  amount: number; // go:int
  // unit | true | 'hours' / 'days' | Unit of `amount`
  unit: 'hours' | 'days';
  // anchor | true | 'beginning' / 'expiration' | Count since the Beginning or before the Expiration of the Latest Window
  anchor: 'beginning' | 'expiration';
}

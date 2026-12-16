import { RecipientSendState, ResponseBase } from './response';

// ### Notification
// Extends [ResponseBase](#ResponseBase). Empty `recipients` without `criteria` means everyone.
// Properties | Required | Type | Description
export interface Notification extends ResponseBase {
  // notificationKey | true | string | notification key to be displayed by device
  notificationKey: string;
}

export type ResponseTimes = { [key: string]: Date | null };

export interface NotificationRecipient {
  notificationName: string;
  programName: string;
  subjectID: string;
  scheduledAt?: string;
  sendState?: RecipientSendState;
  sentAt?: string;
  pushedAt?: string;
  readAt?: string;
}

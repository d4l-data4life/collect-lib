import { ContentBlock, RecursiveKeyOf, TranslatedString } from '.';
import { ResponseBase, ResponseState } from './response';

// ### Message
// Extends [ResponseBase](#ResponseBase).
// Properties | Required | Type | Description
export interface Message extends ResponseBase {
  // recipients | true | string[] | List of subject Ids to receive the message. Ignored and filled by the server when `criteria` is set.
  recipients: string[];
  // subject | true | {[language]: text} | Message subject in available languages
  subject: TranslatedString;
  // blocks | false | [ContentBlock](#ContentBlock)[] | Content blocks for the display
  blocks?: ContentBlock[];
}

export type MessageState = ResponseState;

export type MessagePath = RecursiveKeyOf<Message>;

export interface MessageRecipient {
  messageName: string;
  programName: string;
  subjectID: string;
  scheduledAt?: string;
  sentAt?: string;
  pushedAt?: string;
  readAt?: string;
}

export interface SeenMessage {
  name: string;
  programName: string;
  seenAt: string;
  sentAt: string;
  lng: string;
  subject: TranslatedString;
  blocks?: ContentBlock[];
}

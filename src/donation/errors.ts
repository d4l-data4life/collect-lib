import { RequesterError } from '../helper/requester';
import { ERROR_CODES } from './types';

/**
 * Machine-readable error codes sent by the donation service (data-dispatcher) in the
 * `error_code` field of a JSON error body. Codes starting with `participant_code_`,
 * `alp_id_` and `program_` originate in research-pillars (`ParticipantCodeErrorReason`
 * in grpc-modules); the others are owned by data-dispatcher.
 *
 * The service may send codes this version does not know yet, so consumers must
 * handle unknown values (see {@link DonationServiceError.errorCode}).
 */
export enum DONATION_ERROR_CODES {
  /** The participation code is already assigned to another donor. HTTP 400. */
  PARTICIPANT_CODE_USED = 'participant_code_used',
  /** The participation code does not exist for the program. HTTP 404. */
  PARTICIPANT_CODE_NOT_FOUND = 'participant_code_not_found',
  /** Code or donor ID missing from the request. HTTP 400. */
  PARTICIPANT_CODE_INVALID_PARAMS = 'participant_code_invalid_params',
  /** The donor already has a different participation code. HTTP 409. */
  ALP_ID_ALREADY_HAS_CODE = 'alp_id_already_has_code',
  /** No program name in the request. HTTP 400. */
  PROGRAM_NAME_MISSING = 'program_name_missing',
  /** The program does not exist. HTTP 400. */
  PROGRAM_NOT_FOUND = 'program_not_found',
  /** The program has ended. HTTP 400. */
  PROGRAM_ENDED = 'program_ended',
  /** The request body could not be read or parsed. HTTP 400. */
  INVALID_REQUEST = 'invalid_request',
  /** The donor ID (public key) is malformed. HTTP 400. */
  INVALID_DONOR_ID = 'invalid_donor_id',
  /** Unexpected server-side failure. HTTP 500. */
  INTERNAL_ERROR = 'internal_error',
}

const KNOWN_DONATION_ERROR_CODES = new Set<string>(Object.values(DONATION_ERROR_CODES));

/** Whether `value` is a {@link DONATION_ERROR_CODES} value known to this version. */
export function isDonationErrorCode(value: unknown): value is DONATION_ERROR_CODES {
  return typeof value === 'string' && KNOWN_DONATION_ERROR_CODES.has(value);
}

export interface DonationServiceErrorDetails {
  /** HTTP status of the failed response, if the error came from a response. */
  httpStatus?: number;
  /** `error_code` sent by the service, if any. May be a code unknown to this version. */
  errorCode?: DONATION_ERROR_CODES | string;
  /** Human-readable explanation sent by the service (`message` or plain-text body). */
  detail?: string;
}

/**
 * Error thrown by {@link DonationSDK} operations that fail because of the donation service.
 *
 * Backward compatible with the plain `Error`s thrown before: `message` is still the
 * {@link ERROR_CODES} value, so `error.message === ERROR_CODES.X` checks keep working.
 * New consumers should use `code`, `errorCode` and `httpStatus` instead.
 */
export class DonationServiceError extends Error {
  /** Coarse, stable classification. Equal to `message`. */
  readonly code: ERROR_CODES;
  /** HTTP status of the failed response, if any. */
  readonly httpStatus?: number;
  /** Fine-grained `error_code` sent by the service, if any (may be unknown to this version). */
  readonly errorCode?: DONATION_ERROR_CODES | string;
  /** Human-readable explanation sent by the service, if any. */
  readonly detail?: string;

  constructor(code: ERROR_CODES, details: DonationServiceErrorDetails = {}) {
    super(code);
    this.name = 'DonationServiceError';
    this.code = code;
    this.httpStatus = details.httpStatus;
    this.errorCode = details.errorCode;
    this.detail = details.detail;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /** Readable one-line summary for logs, e.g. `donor_registration_failed (HTTP 400, participant_code_used): participant code already used`. */
  describe(): string {
    const context = [this.httpStatus !== undefined ? `HTTP ${this.httpStatus}` : undefined, this.errorCode]
      .filter(Boolean)
      .join(', ');
    return `${this.code}${context ? ` (${context})` : ''}${this.detail ? `: ${this.detail}` : ''}`;
  }
}

/**
 * Reads `httpStatus`, `errorCode` and `detail` from an error thrown by the
 * {@link Requester}. The body is parsed as `{"error_code": string, "message"?: string}`;
 * any other body (e.g. legacy plain text) becomes `detail` as is.
 */
export function parseDonationServiceErrorDetails(error: unknown): DonationServiceErrorDetails {
  if (!(error instanceof RequesterError)) {
    return { detail: error instanceof Error ? error.message : undefined };
  }
  const details: DonationServiceErrorDetails = {
    httpStatus: error.status,
    detail: error.message || undefined,
  };
  try {
    const body: unknown = JSON.parse(error.message);
    if (body && typeof body === 'object') {
      const { error_code: errorCode, message } = body as Record<string, unknown>;
      if (typeof errorCode === 'string' && errorCode) {
        details.errorCode = errorCode;
        details.detail = typeof message === 'string' && message ? message : undefined;
      }
    }
  } catch {
    // Not JSON: keep the raw body as detail.
  }
  return details;
}

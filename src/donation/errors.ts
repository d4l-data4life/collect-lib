import { RequesterError } from '../helper/requester';
import { ERROR_CODES } from './types';

/** `error_code` values of the donation service. It may send codes this version doesn't know. */
export enum DONATION_ERROR_CODES {
  PARTICIPANT_CODE_USED = 'participant_code_used',
  PARTICIPANT_CODE_NOT_FOUND = 'participant_code_not_found',
  /** Participation code or donor ID missing from the request. */
  PARTICIPANT_CODE_INVALID_PARAMS = 'participant_code_invalid_params',
  /** The donor already has a different participation code. */
  ALP_ID_ALREADY_HAS_CODE = 'alp_id_already_has_code',
  PROGRAM_NAME_MISSING = 'program_name_missing',
  PROGRAM_NOT_FOUND = 'program_not_found',
  PROGRAM_ENDED = 'program_ended',
  INVALID_REQUEST = 'invalid_request',
  INVALID_DONOR_ID = 'invalid_donor_id',
  INTERNAL_ERROR = 'internal_error',
}

const KNOWN_DONATION_ERROR_CODES = new Set<string>(Object.values(DONATION_ERROR_CODES));

export function isDonationErrorCode(value: unknown): value is DONATION_ERROR_CODES {
  return typeof value === 'string' && KNOWN_DONATION_ERROR_CODES.has(value);
}

export interface DonationServiceErrorDetails {
  httpStatus?: number;
  errorCode?: DONATION_ERROR_CODES | string;
  detail?: string;
}

/** `message` stays the {@link ERROR_CODES} value, so `error.message === ERROR_CODES.X` checks keep working. */
export class DonationServiceError extends Error {
  readonly code: ERROR_CODES;
  readonly httpStatus?: number;
  readonly errorCode?: DONATION_ERROR_CODES | string;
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

  describe(): string {
    const context = [this.httpStatus !== undefined ? `HTTP ${this.httpStatus}` : undefined, this.errorCode]
      .filter(Boolean)
      .join(', ');
    return `${this.code}${context ? ` (${context})` : ''}${this.detail ? `: ${this.detail}` : ''}`;
  }
}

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
    // Plain-text body: keep it as detail.
  }
  return details;
}

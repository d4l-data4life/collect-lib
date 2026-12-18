import { RequesterError } from '../helper/requester';
import {
  DONATION_ERROR_CODES,
  DonationServiceError,
  isDonationErrorCode,
  parseDonationServiceErrorDetails,
} from './errors';
import { ERROR_CODES } from './types';

describe('DonationServiceError', () => {
  it('keeps the legacy ERROR_CODES value as message', () => {
    const error = new DonationServiceError(ERROR_CODES.DONOR_REGISTRATION_FAILED, {
      httpStatus: 400,
      errorCode: DONATION_ERROR_CODES.PARTICIPANT_CODE_USED,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(DonationServiceError);
    expect(error.message).toBe(ERROR_CODES.DONOR_REGISTRATION_FAILED);
    expect(error.code).toBe(ERROR_CODES.DONOR_REGISTRATION_FAILED);
    expect(error.name).toBe('DonationServiceError');
    expect(error.httpStatus).toBe(400);
    expect(error.errorCode).toBe(DONATION_ERROR_CODES.PARTICIPANT_CODE_USED);
  });

  it('describes itself in one readable line', () => {
    expect(
      new DonationServiceError(ERROR_CODES.DONOR_REGISTRATION_FAILED, {
        httpStatus: 400,
        errorCode: 'participant_code_used',
        detail: 'participant code already used',
      }).toString()
    ).toBe('donor_registration_failed (HTTP 400, participant_code_used): participant code already used');
    expect(new DonationServiceError(ERROR_CODES.NOT_ONLINE).toString()).toBe('not_online');
    expect(new DonationServiceError(ERROR_CODES.INTERNAL_SERVER_ERROR, { httpStatus: 500 }).toString()).toBe(
      'internal_server_error (HTTP 500)'
    );
  });
});

describe('isDonationErrorCode', () => {
  it('accepts known codes only', () => {
    expect(isDonationErrorCode('participant_code_used')).toBe(true);
    expect(isDonationErrorCode('something_new')).toBe(false);
    expect(isDonationErrorCode(undefined)).toBe(false);
    expect(isDonationErrorCode(42)).toBe(false);
  });
});

describe('parseDonationServiceErrorDetails', () => {
  it('reads error_code and message from a JSON body', () => {
    const error = new RequesterError(
      JSON.stringify({ error_code: 'participant_code_used', message: 'participant code already used' }),
      400
    );
    expect(parseDonationServiceErrorDetails(error)).toEqual({
      httpStatus: 400,
      errorCode: 'participant_code_used',
      detail: 'participant code already used',
    });
  });

  it('keeps an unknown error_code as is', () => {
    const error = new RequesterError(JSON.stringify({ error_code: 'something_new' }), 400);
    expect(parseDonationServiceErrorDetails(error)).toEqual({
      httpStatus: 400,
      errorCode: 'something_new',
      detail: undefined,
    });
  });

  it('keeps a legacy plain-text body as detail', () => {
    const body = 'rpc error: code = InvalidArgument desc = participant code already used\n';
    expect(parseDonationServiceErrorDetails(new RequesterError(body, 400))).toEqual({
      httpStatus: 400,
      detail: body,
    });
  });

  it.each([
    ['JSON without error_code', JSON.stringify({ message: 'nope' })],
    ['JSON with non-string error_code', JSON.stringify({ error_code: 3 })],
    ['JSON array', '[1,2]'],
    ['JSON string', '"x"'],
  ])('ignores %s', (_name, body) => {
    expect(parseDonationServiceErrorDetails(new RequesterError(body, 400))).toEqual({
      httpStatus: 400,
      detail: body,
    });
  });

  it('handles errors without a response', () => {
    expect(parseDonationServiceErrorDetails(new RequesterError('No response'))).toEqual({
      httpStatus: undefined,
      detail: 'No response',
    });
    expect(parseDonationServiceErrorDetails(new TypeError('boom'))).toEqual({ detail: 'boom' });
    expect(parseDonationServiceErrorDetails('weird')).toEqual({ detail: undefined });
  });
});

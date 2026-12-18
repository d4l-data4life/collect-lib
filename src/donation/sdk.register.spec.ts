import { CryptoModule, WebConverter } from '..';
import { Program } from '../types';
import { DONATION_ERROR_CODES, DonationServiceError } from './errors';
import { DonationSDK } from './sdk';
import { ERROR_CODES } from './types';

class StubCrypto implements CryptoModule {
  generateKey = (size: number): Uint8Array => new Uint8Array(size);
  deriveEncryptionKey = async (seed: Uint8Array, _salt = 'phoenix'): Promise<Uint8Array> => seed;
}

const donorIdentity = {
  t: 'data-donation' as const,
  keys: { priv: 'priv', pub: 'pub-key', rec: 'rec' },
  v: 2,
  scope: 'demo-bp',
};

const program = { name: 'demo-bp', phases: [] } as unknown as Program;

type RegisterResponse = { status: number; body: string; contentType?: string } | 'network-error';

describe('DonationSDK.register errors', () => {
  let registerResponse: RegisterResponse;
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    registerResponse = { status: 200, body: JSON.stringify('subject-1'), contentType: 'application/json' };
    global.fetch = jest.fn(async (url: string) => {
      if (url.endsWith('/checks/readiness')) {
        return new Response('ok', { status: 200 });
      }
      if (url.endsWith('/register')) {
        if (registerResponse === 'network-error') {
          throw new TypeError('Network request failed');
        }
        return new Response(registerResponse.body, {
          status: registerResponse.status,
          headers: { 'Content-Type': registerResponse.contentType ?? 'text/plain; charset=utf-8' },
        });
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  const buildSDK = () => {
    const sdk = new DonationSDK(
      'self-sign-secret',
      'https://donation.example/v2',
      new WebConverter(),
      new StubCrypto()
    );
    jest.spyOn(sdk, 'createDonorIdentity').mockResolvedValue(donorIdentity);
    return sdk;
  };

  const registerError = async (): Promise<DonationServiceError> => {
    try {
      await buildSDK().register(new Uint8Array(16), program, 'ABCD1234');
    } catch (error) {
      expect(error).toBeInstanceOf(DonationServiceError);
      return error as DonationServiceError;
    }
    throw new Error('register did not fail');
  };

  const json = (status: number, errorCode: string, message: string): RegisterResponse => ({
    status,
    body: JSON.stringify({ error_code: errorCode, message }),
    contentType: 'application/json; charset=utf-8',
  });

  it('returns the subject ID on success', async () => {
    await expect(buildSDK().register(new Uint8Array(16), program, 'ABCD1234')).resolves.toEqual({
      donorIdentity,
      subjectId: 'subject-1',
    });
  });

  it.each([
    [400, DONATION_ERROR_CODES.PARTICIPANT_CODE_USED, ERROR_CODES.DONOR_REGISTRATION_FAILED],
    [404, DONATION_ERROR_CODES.PARTICIPANT_CODE_NOT_FOUND, ERROR_CODES.DONOR_REGISTRATION_FAILED],
    [400, DONATION_ERROR_CODES.PROGRAM_ENDED, ERROR_CODES.DONOR_REGISTRATION_FAILED],
    [400, DONATION_ERROR_CODES.PROGRAM_NOT_FOUND, ERROR_CODES.DONOR_REGISTRATION_FAILED],
    [400, DONATION_ERROR_CODES.INVALID_DONOR_ID, ERROR_CODES.DONOR_REGISTRATION_FAILED],
    [409, DONATION_ERROR_CODES.DONOR_HAS_OTHER_PARTICIPANT_CODE, ERROR_CODES.DONOR_ALREADY_REGISTERED],
    [500, DONATION_ERROR_CODES.INTERNAL_ERROR, ERROR_CODES.INTERNAL_SERVER_ERROR],
  ])('HTTP %i with error_code %s → code %s, errorCode kept', async (status, errorCode, code) => {
    registerResponse = json(status, errorCode, 'human readable');

    const error = await registerError();

    expect(error.code).toBe(code);
    expect(error.message).toBe(code); // legacy consumers compare error.message
    expect(error.httpStatus).toBe(status);
    expect(error.errorCode).toBe(errorCode);
    expect(error.detail).toBe('human readable');
  });

  it('keeps the legacy mapping for plain-text bodies from older services', async () => {
    registerResponse = {
      status: 400,
      body: 'rpc error: code = InvalidArgument desc = participant code already used\n',
    };

    const error = await registerError();

    expect(error.code).toBe(ERROR_CODES.DONOR_REGISTRATION_FAILED);
    expect(error.httpStatus).toBe(400);
    expect(error.errorCode).toBeUndefined();
    expect(error.detail).toContain('participant code already used');
  });

  it('passes through error codes unknown to this version', async () => {
    registerResponse = json(400, 'something_new', 'new case');

    const error = await registerError();

    expect(error.code).toBe(ERROR_CODES.DONOR_REGISTRATION_FAILED);
    expect(error.errorCode).toBe('something_new');
  });

  it('maps a network failure during /register to DONOR_REGISTRATION_FAILED', async () => {
    registerResponse = 'network-error';

    const error = await registerError();

    expect(error.code).toBe(ERROR_CODES.DONOR_REGISTRATION_FAILED);
    expect(error.httpStatus).toBeUndefined();
    expect(error.errorCode).toBeUndefined();
  });

  it('logs a readable line', async () => {
    registerResponse = json(400, DONATION_ERROR_CODES.PARTICIPANT_CODE_USED, 'participant code already used');

    await registerError();

    expect(consoleError).toHaveBeenCalledWith(
      new Error(
        '[Donation Service] register failed: donor_registration_failed (HTTP 400, participant_code_used): participant code already used'
      )
    );
  });

  it('throws DonationServiceError when the service is offline', async () => {
    (global.fetch as jest.Mock).mockImplementation(async () => new Response('down', { status: 503 }));

    const error = await registerError();

    expect(error.code).toBe(ERROR_CODES.NOT_ONLINE);
    expect(error.message).toBe(ERROR_CODES.NOT_ONLINE);
  });

  it('throws DonationServiceError when a private program has no code', async () => {
    const privateProgram = { ...program, phases: [[{ type: 'token' }]] } as unknown as Program;
    const sdk = buildSDK();

    await expect(sdk.register(new Uint8Array(16), privateProgram)).rejects.toMatchObject({
      name: 'DonationServiceError',
      code: ERROR_CODES.MISSING_PARTICIPATION_CODE,
      message: ERROR_CODES.MISSING_PARTICIPATION_CODE,
    });
  });
});

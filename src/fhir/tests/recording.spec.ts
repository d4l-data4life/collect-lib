import { Settings } from 'luxon';
import { Recording } from '../../types';
import { generateFHIRRecordingBundle } from '../recording';

const recording: Recording = {
  version: '1',
  tags: [],
  deviceKeys: [],
  dataTypes: [],
};

describe('generateFHIRRecordingBundle', () => {
  const defaultZone = Settings.defaultZone;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-01-15T10:00:00Z'));
    Settings.defaultZone = 'Europe/Berlin';
  });

  afterEach(() => {
    jest.useRealTimers();
    Settings.defaultZone = defaultZone;
  });

  it('writes the bundle timestamp and composition date with the local offset', () => {
    const bundle = generateFHIRRecordingBundle('id', recording, [], (s) => s);
    const composition = bundle.entry?.[0].resource as fhir5.Composition;

    expect(bundle.timestamp).toBe('2026-01-15T11:00:00.000+01:00');
    expect(composition.date).toBe('2026-01-15T11:00:00.000+01:00');
  });
});

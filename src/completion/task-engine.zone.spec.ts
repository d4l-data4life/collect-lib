import { Settings } from 'luxon';
import { TaskFrequency } from '../types';
import { TaskEngine } from './task-engine';

describe('TaskEngine in a participant time zone', () => {
  const defaultZone = Settings.defaultZone;
  const zone = 'America/New_York';
  // Wall-clock start 10:00; New York switches to daylight saving time on 2021-03-14
  const frequency: TaskFrequency = { type: 'daily', start: '2021-03-01T10:00:00.000Z' };
  const enrollmentDate = new Date('2021-03-12T10:00:00.000-05:00');
  const now = new Date('2021-03-15T12:00:00.000-04:00');

  beforeEach(() => {
    // Differs from the participant's zone, so the test fails if any step ignores the zone
    Settings.defaultZone = 'Europe/Berlin';
  });

  afterEach(() => {
    Settings.defaultZone = defaultZone;
  });

  it('keeps the wall-clock window start across a DST change', () => {
    const result = new TaskEngine(
      frequency,
      [{ id: 'r1', time: '2021-03-14T14:30:00.000Z', skipped: false }],
      enrollmentDate,
      enrollmentDate,
      undefined,
      now,
      zone
    ).process();

    expect(result).toEqual([
      { id: '', window: '2021-03-12T10:00:00.000-05:00', time: '', status: 'missed' },
      { id: '', window: '2021-03-13T10:00:00.000-05:00', time: '', status: 'missed' },
      {
        id: 'r1',
        window: '2021-03-14T10:00:00.000-04:00',
        time: '2021-03-14T14:30:00.000Z',
        status: 'completed',
      },
      { id: '', window: '2021-03-15T10:00:00.000-04:00', time: '', status: 'pending' },
    ]);
  });

  it('assigns a result to the window of its local day', () => {
    // 03:00 UTC on the 13th is 22:00 on the 12th in New York
    const time = '2021-03-13T03:00:00.000Z';
    const result = new TaskEngine(
      frequency,
      [{ id: 'r1', time, skipped: false }],
      enrollmentDate,
      enrollmentDate,
      undefined,
      now,
      zone
    ).process();

    expect(result.map((w) => [w.window, w.status])).toEqual([
      ['2021-03-12T10:00:00.000-05:00', 'completed'],
      ['2021-03-13T10:00:00.000-05:00', 'missed'],
      ['2021-03-14T10:00:00.000-04:00', 'missed'],
      ['2021-03-15T10:00:00.000-04:00', 'pending'],
    ]);
  });

  it('opens a single task at the wall-clock start in the zone', () => {
    const single: TaskFrequency = { type: 'single', start: '2021-03-01T10:00:00.000Z' };
    const start = new Date('2021-03-14T00:30:00.000-05:00');

    const before = new TaskEngine(
      single,
      [],
      start,
      start,
      undefined,
      new Date('2021-03-14T09:59:00.000-04:00'),
      zone
    ).process();
    expect(before).toEqual([]);

    const after = new TaskEngine(
      single,
      [],
      start,
      start,
      undefined,
      new Date('2021-03-14T10:00:00.000-04:00'),
      zone
    ).process();
    expect(after).toEqual([{ id: '', window: '2021-03-14T10:00:00.000-04:00', time: '', status: 'pending' }]);
  });

  it('does not reorder the given results', () => {
    const taskResults = [
      { id: 'b', time: '2021-03-14T14:30:00.000Z', skipped: false },
      { id: 'a', time: '2021-03-13T14:30:00.000Z', skipped: false },
    ];
    new TaskEngine(frequency, taskResults, enrollmentDate, enrollmentDate, undefined, now, zone).process();
    expect(taskResults.map((r) => r.id)).toEqual(['b', 'a']);
  });
});

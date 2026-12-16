import { addDays } from 'date-fns';
import { DateTime, Settings } from 'luxon';
import {
  FrequencySubset,
  getTimeFuncs as getZonelessTimeFuncs,
  overwriteTime as overwriteZonelessTime,
  TimeFuncs,
} from '../timefuncs';
import {
  CompletionStatus,
  FrequencyType,
  LatestWindow,
  ResourceCompletion,
  TaskFrequency,
  WindowResult,
} from '../types';
import { TaskEngine as ZonelessTaskEngine } from './task-engine';

// Moved from the studio, where it ran in the local zone. Runs in UTC here.
const ZONE = 'UTC';
const formatISOTimestamp = (date: Date) => DateTime.fromJSDate(date, { zone: ZONE }).toISO()!;
const overwriteTime = (date: Date, timeComponent: string) => overwriteZonelessTime(date, timeComponent, ZONE);
const getTimeFuncs = (frequency: FrequencySubset, startDate?: Date) =>
  getZonelessTimeFuncs(frequency, startDate, ZONE);
class TaskEngine extends ZonelessTaskEngine {
  constructor(
    frequency: TaskFrequency,
    taskResults: ResourceCompletion[],
    enrollmentDate: Date,
    startDate: Date | undefined,
    endDate: Date | undefined,
    now?: Date
  ) {
    super(frequency, taskResults, enrollmentDate, startDate, endDate, now, ZONE);
  }
}

const baseFrequency: TaskFrequency = {
  type: 'daily',
  start: '2020-04-01T10:00:00.000Z',
};

const mockEvent = (
  time: string | null,
  status: CompletionStatus,
  id: string | null,
  frequency: TaskFrequency,
  date?: Date
): WindowResult => {
  const windowDate = overwriteTime(date ?? new Date(), frequency.start)!;
  return { time: time || '', status, id: id || '', window: formatISOTimestamp(windowDate) };
};

// A participant's first window is shown from their enrollment when it started earlier
const fromEnrollment = (event: WindowResult, enrollmentDate: Date): WindowResult => ({
  ...event,
  window: formatISOTimestamp(enrollmentDate),
});

describe('Task-Engine', () => {
  let frequency: TaskFrequency;
  let startDate: Date;
  let timeFuncs: TimeFuncs;
  // Before alls are executed before beforeEachs so I need both to first set it up...
  beforeAll(() => {
    // set a fake time to prevent random time comparison conflicts on ms level
    // note that the fake time is not used as an assumption for tests specification
    const mockNow = new Date('2021-02-18T18:24:00.000Z');
    jest.useFakeTimers({ now: mockNow });
  });

  // ...and then reset it all the time if I changed it for a spec
  beforeEach(() => {
    const mockNow = new Date('2021-02-18T18:24:00.000Z');
    jest.useFakeTimers({ now: mockNow });
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  describe('single task handling', () => {
    beforeEach(() => {
      frequency = { ...baseFrequency, type: 'single' };
      startDate = addDays(new Date(), -1);
      timeFuncs = getTimeFuncs(frequency, startDate);
    });

    it('returns nothing before start date', async () => {
      const taskEngine = new TaskEngine(frequency, [], startDate, addDays(new Date(), 1), undefined);
      const result = taskEngine.process();
      const expected: WindowResult[] = [];
      expect(result).toEqual(expected);
    });

    it('returns pending without responses for the current day', async () => {
      const taskEngine = new TaskEngine(frequency, [], startDate, startDate, undefined);
      const result = taskEngine.process();
      const expected = [fromEnrollment(mockEvent(null, 'pending', null, frequency), startDate)];
      expect(result).toEqual(expected);
    });

    it('creates a completed event when a completed response exists', async () => {
      const taskEngine = new TaskEngine(
        frequency,
        [{ id: 'test', time: '2020-08-01T10:00:00.000Z', skipped: false }],
        startDate,
        startDate,
        undefined
      );
      const result = taskEngine.process();
      const expected = [
        fromEnrollment(mockEvent('2020-08-01T10:00:00.000Z', 'completed', 'test', frequency), startDate),
      ];
      expect(result).toEqual(expected);
    });

    it('returns missed once the availability window has passed, counted from enrollment', () => {
      frequency = { ...baseFrequency, type: 'single', availabilityDuration: 'PT5H' };
      startDate = addDays(new Date(), -1);
      // Enrolled at 18:24, after the Task's 10:00 start that day
      const start = startDate;
      const H = 60 * 60 * 1000;

      const openResult = new TaskEngine(
        frequency,
        [],
        startDate,
        startDate,
        undefined,
        new Date(start.getTime() + 2 * H) // 2h into a 5h window
      ).process();
      expect(openResult).toEqual([fromEnrollment(mockEvent(null, 'pending', null, frequency), startDate)]);

      const closedResult = new TaskEngine(
        frequency,
        [],
        startDate,
        startDate,
        undefined,
        new Date(start.getTime() + 6 * H) // past the 5h window
      ).process();
      expect(closedResult).toEqual([fromEnrollment(mockEvent(null, 'missed', null, frequency), startDate)]);
    });
  });

  describe('recurring task handling', () => {
    describe('general', () => {
      beforeEach(() => {
        frequency = { ...baseFrequency, type: 'weekly' };
        startDate = addDays(new Date(), -28);
        timeFuncs = getTimeFuncs(frequency, startDate);
      });

      it('returns nothing before start date', async () => {
        const taskEngine = new TaskEngine(frequency, [], startDate, addDays(new Date(), 1), undefined);
        const result = taskEngine.process();
        const expected: WindowResult[] = [];
        expect(result).toEqual(expected);
      });

      it('responds with missed or answer date for each week', async () => {
        const mockDate1 = '2021-02-04T18:44:31.922Z';
        const mockDate2 = '2021-02-17T14:44:31.922Z';
        const taskEngine = new TaskEngine(
          frequency,
          [
            { id: 'test1', time: mockDate1, skipped: false },
            { id: 'test2', time: mockDate2, skipped: false },
          ],
          startDate,
          startDate,
          undefined
        );
        const result = taskEngine.process();
        const windowStart = timeFuncs.window(startDate).start;
        const expected = [
          fromEnrollment(mockEvent(null, 'missed', null, frequency), startDate),
          mockEvent(null, 'missed', null, frequency, timeFuncs.add(windowStart, 1)),
          mockEvent(mockDate1, 'completed', 'test1', frequency, timeFuncs.add(windowStart, 2)),
          mockEvent(null, 'missed', null, frequency, timeFuncs.add(windowStart, 3)),
          mockEvent(mockDate2, 'completed', 'test2', frequency, timeFuncs.add(windowStart, 4)),
        ];
        expect(result).toEqual(expected);
      });

      it('respects the endDate', async () => {
        const mockDate1 = '2021-02-04T18:44:31.922Z';
        const endDate = addDays(new Date(), -7);
        const taskEngine = new TaskEngine(
          frequency,
          [{ id: 'test1', time: mockDate1, skipped: false }],
          startDate,
          startDate,
          endDate
        );
        const result = taskEngine.process();
        const windowStart = timeFuncs.window(startDate).start;
        const expected = [
          fromEnrollment(mockEvent(null, 'missed', null, frequency), startDate),
          mockEvent(null, 'missed', null, frequency, timeFuncs.add(windowStart, 1)),
          mockEvent(mockDate1, 'completed', 'test1', frequency, timeFuncs.add(windowStart, 2)),
          mockEvent(null, 'missed', null, frequency, timeFuncs.add(windowStart, 3)),
        ];
        expect(result).toEqual(expected);
      });

      it('marks the current window missed once its availability slot has passed', () => {
        frequency = { ...baseFrequency, type: 'daily', availabilityDuration: 'PT5H' };
        startDate = addDays(new Date(), -3);
        const H = 60 * 60 * 1000;
        const currentWindowStart = overwriteTime(new Date(), frequency.start)!; // today at the start time

        const open = new TaskEngine(
          frequency,
          [],
          startDate,
          startDate,
          undefined,
          new Date(currentWindowStart.getTime() + 2 * H) // slot open (2h into a 5h window)
        ).process();
        expect(open[open.length - 1].status).toBe('pending');

        const closed = new TaskEngine(
          frequency,
          [],
          startDate,
          startDate,
          undefined,
          new Date(currentWindowStart.getTime() + 6 * H) // slot closed (past the 5h window)
        ).process();
        expect(closed[closed.length - 1].status).toBe('missed');
        expect(closed.some((w) => w.status === 'pending')).toBe(false);
      });
    });
  });
});

describe('TaskEngine in a participant time zone', () => {
  const defaultZone = Settings.defaultZone;
  const zone = 'America/New_York';
  // Local start 10:00; New York switches to daylight saving time on 2021-03-14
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

  it('keeps the local window start across a DST change', () => {
    const result = new ZonelessTaskEngine(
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
    const result = new ZonelessTaskEngine(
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

  it('opens a single task at the local start in the zone', () => {
    const single: TaskFrequency = { type: 'single', start: '2021-03-01T10:00:00.000Z' };
    const start = new Date('2021-03-14T00:30:00.000-05:00');

    const before = new ZonelessTaskEngine(
      single,
      [],
      start,
      start,
      undefined,
      new Date('2021-03-14T09:59:00.000-04:00'),
      zone
    ).process();
    expect(before).toEqual([]);

    const after = new ZonelessTaskEngine(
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
    new ZonelessTaskEngine(
      frequency,
      taskResults,
      enrollmentDate,
      enrollmentDate,
      undefined,
      now,
      zone
    ).process();
    expect(taskResults.map((r) => r.id)).toEqual(['b', 'a']);
  });
});

// latestWindow() must give the Beginning and status of the window process() gives with the latest Beginning
// not after now. process() is the reference: it calculates every window, latestWindow() only the ones it needs.
const referenceLatestWindow = (engine: ZonelessTaskEngine): Omit<LatestWindow, 'expiration'> | undefined => {
  // Before the start a recurring Task has no Latest Window
  const recurring = engine.frequency.type !== 'single' && engine.frequency.type !== 'onDemand';
  if (recurring && engine.now < startTime(engine)) {
    return undefined;
  }
  const latest = engine
    .process()
    .filter((result) => new Date(result.window).getTime() <= engine.now.getTime())
    .reduce<WindowResult | undefined>(
      (a, b) => (!a || new Date(b.window).getTime() > new Date(a.window).getTime() ? b : a),
      undefined
    );
  if (!latest) {
    return undefined;
  }
  return { beginning: new Date(latest.window), status: latest.status };
};

// When windows start for the participant: the later of enrollment and the effective start
const startTime = (engine: ZonelessTaskEngine): Date =>
  engine.enrollmentDate > engine.effectiveStartDate ? engine.enrollmentDate : engine.effectiveStartDate;

// Deterministic pseudo-random numbers, so a failure can be reproduced from its seed
const random = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
};

const DAY = 24 * 3600 * 1000;
const base = Date.UTC(2026, 0, 1);

const scenario = (seed: number) => {
  const next = random(seed);
  const pick = <T>(values: T[]): T => values[Math.floor(next() * values.length)];
  const at = (fromDay: number, toDay: number) =>
    new Date(base + (fromDay + next() * (toDay - fromDay)) * DAY);
  const type = pick<FrequencyType>(['daily', 'daily', 'weekly', 'monthly', 'single', 'onDemand']);
  const hour = pick(['00', '07', '09', '23']);
  const frequency: TaskFrequency = {
    type,
    start: `2026-01-0${pick([1, 3, 5])}T${hour}:${pick(['00', '30'])}:00.000Z`,
    ...(next() < 0.4 && { factor: pick([2, 3]) }),
    ...(next() < 0.3 && { skipFirst: true }),
    ...(next() < 0.3 && { availabilityDuration: pick(['PT2H', 'PT20H', 'P1D', 'P3D']) }),
    ...(next() < 0.2 && { end: `2026-0${pick([3, 4, 6])}-15T12:00:00.000Z` }),
  };
  const enrollment = at(0, 60);
  const startDate = next() < 0.8 ? new Date(enrollment.getTime() + next() * 10 * DAY) : enrollment;
  const endDate = next() < 0.3 ? at(30, 200) : undefined;
  const now = at(-5, 300);
  const zone = pick(['UTC', 'Europe/Berlin', 'America/New_York', 'UTC+5:30']);
  // Results from the participant's start on; earlier ones only exist in generated data
  const start = startTime(new ZonelessTaskEngine(frequency, [], enrollment, startDate, endDate, now, zone));
  const results: ResourceCompletion[] = Array.from({ length: Math.floor(next() * 12) }, (_, index) => ({
    id: `r${index}`,
    time: new Date(start.getTime() + next() * 330 * DAY).toISOString(),
    skipped: next() < 0.3,
  }));
  return new ZonelessTaskEngine(frequency, results, enrollment, startDate, endDate, now, zone);
};

describe('TaskEngine.latestWindow', () => {
  it.each(Array.from({ length: 500 }, (_, seed) => seed + 1))(
    'agrees with process() for generated scenario %i',
    (seed) => {
      const engine = scenario(seed);
      const actual = engine.latestWindow();
      const reference = referenceLatestWindow(engine);
      // process() shows each window from its event date, but counts its slot and Expiration from the window's
      // start, which it does not return; the getLatestWindow examples pin the Expiration
      expect(actual && { beginning: actual.beginning, status: actual.status }).toEqual(
        reference && { beginning: reference.beginning, status: reference.status }
      );
    }
  );

  it('ignores results at or after the end', () => {
    const frequency: TaskFrequency = { type: 'daily', start: '2026-01-01T09:00:00.000Z' };
    const enrollment = new Date('2026-03-01T12:00:00.000Z');
    const results = [
      { id: 'late', time: '2026-03-10T13:00:00.000Z', skipped: false },
      { id: 'after', time: '2026-03-12T10:00:00.000Z', skipped: false },
    ];
    const engine = new ZonelessTaskEngine(
      frequency,
      results,
      enrollment,
      enrollment,
      new Date('2026-03-10T12:00:00.000Z'),
      new Date('2026-03-15T12:00:00.000Z'),
      'UTC'
    );
    expect(engine.process().filter((window) => window.status === 'completed')).toEqual([]);
    expect(engine.latestWindow()).toEqual({
      beginning: new Date('2026-03-10T09:00:00.000Z'),
      expiration: new Date('2026-03-10T12:00:00.000Z'),
      status: 'missed',
    });
  });

  it('has no Latest Window before the start, also with results from generated data', () => {
    const frequency: TaskFrequency = { type: 'daily', start: '2026-01-01T09:00:00.000Z' };
    const enrollment = new Date('2026-03-10T12:00:00.000Z');
    const results = [{ id: 'generated', time: '2026-03-09T10:00:00.000Z', skipped: false }];
    const engine = new ZonelessTaskEngine(
      frequency,
      results,
      enrollment,
      enrollment,
      undefined,
      new Date('2026-03-09T12:00:00.000Z'),
      'UTC'
    );
    expect(engine.process().map((window) => window.status)).toEqual(['completed']);
    expect(engine.latestWindow()).toBeUndefined();
  });

  it('calculates few windows for a participant enrolled long ago', () => {
    const frequency: TaskFrequency = { type: 'daily', start: '2026-01-01T09:00:00.000Z' };
    const enrollment = new Date('2026-01-01T12:00:00.000Z');
    const results = [{ id: 'r1', time: '2026-03-10T10:00:00.000Z', skipped: false }];
    const engine = new ZonelessTaskEngine(
      frequency,
      results,
      enrollment,
      enrollment,
      undefined,
      new Date('2026-12-31T12:00:00.000Z'),
      'Europe/Berlin'
    );
    const process = jest.spyOn(engine, 'process');
    expect(engine.latestWindow()).toEqual({
      beginning: new Date('2026-12-31T09:00:00.000+01:00'),
      expiration: new Date('2027-01-01T00:00:00.000+01:00'),
      status: 'pending',
    });
    expect(process).not.toHaveBeenCalled();
  });
});

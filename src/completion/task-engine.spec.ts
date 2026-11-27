import { addDays } from 'date-fns';
import { DateTime } from 'luxon';
import {
  FrequencySubset,
  getTimeFuncs as getZonelessTimeFuncs,
  overwriteTime as overwriteZonelessTime,
  TimeFuncs,
} from '../timefuncs';
import { CompletionStatus, TaskFrequency } from '../types';
import { TaskEngine as ZonelessTaskEngine } from './task-engine';
import { ResourceCompletion, WindowResult } from './types';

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
      const expected = [mockEvent(null, 'pending', null, frequency, startDate)];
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
      const expected = [mockEvent('2020-08-01T10:00:00.000Z', 'completed', 'test', frequency, startDate)];
      expect(result).toEqual(expected);
    });

    it('returns missed once the availability window has passed', () => {
      frequency = { ...baseFrequency, type: 'single', availabilityDuration: 'PT5H' };
      startDate = addDays(new Date(), -1);
      const start = overwriteTime(startDate, frequency.start)!;
      const H = 60 * 60 * 1000;

      const openResult = new TaskEngine(
        frequency,
        [],
        startDate,
        startDate,
        undefined,
        new Date(start.getTime() + 2 * H) // 2h into a 5h window
      ).process();
      expect(openResult).toEqual([mockEvent(null, 'pending', null, frequency, startDate)]);

      const closedResult = new TaskEngine(
        frequency,
        [],
        startDate,
        startDate,
        undefined,
        new Date(start.getTime() + 6 * H) // past the 5h window
      ).process();
      expect(closedResult).toEqual([mockEvent(null, 'missed', null, frequency, startDate)]);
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
          mockEvent(null, 'missed', null, frequency, windowStart),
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
          mockEvent(null, 'missed', null, frequency, windowStart),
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

import {
  CompletionTask,
  LatestWindow,
  ProgramStep,
  RelativeSchedule,
  SubjectCompletion,
  TaskFrequency,
} from '../types';
import { findTaskStep } from './completion';
import {
  criteriaStatuses,
  evaluateCriteria,
  getLatestWindow,
  isRelativeScheduleAllowed,
  plannedReleaseTime,
  relativeScheduleRange,
} from './criteria';

const subject = (extra: Partial<SubjectCompletion> = {}): SubjectCompletion => ({
  subjectID: 's1',
  participantCode: 'code-s1',
  startDate: '2021-03-10T15:00:00.000Z',
  timeZone: 'UTC',
  questionnaires: {},
  routines: {},
  recommendations: {},
  reports: {},
  ...extra,
});

const task = (frequency: TaskFrequency): CompletionTask => ({
  name: 'q1',
  frequency,
  publishedAt: '2021-01-01T00:00:00.000Z',
});

const step: ProgramStep = { type: 'survey', surveyName: 'q1', required: false };

describe('getLatestWindow', () => {
  it('returns the pending window of a single Task without known Expiration', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'single', start: '2021-01-01T10:00:00.000Z' }),
      step,
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toEqual({ beginning: new Date('2021-03-10T15:00:00.000Z'), status: 'pending' });
  });

  it('returns the Latest Window of a recurring Task, expiring at the end of its calendar day', () => {
    const window = getLatestWindow({
      subject: subject({
        questionnaires: { q1: [{ id: 'a', time: '2021-03-12T11:00:00.000Z', skipped: false }] },
      }),
      taskType: 'questionnaire',
      task: task({ type: 'daily', start: '2021-01-01T10:00:00.000Z' }),
      step,
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toEqual({
      beginning: new Date('2021-03-12T10:00:00.000Z'),
      expiration: new Date('2021-03-13T00:00:00.000Z'),
      status: 'completed',
    });
  });

  it('expires a window after its availabilityDuration, missed once that has passed', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'single', start: '2021-01-01T10:00:00.000Z', availabilityDuration: 'P2D' }),
      step,
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toEqual({
      beginning: new Date('2021-03-10T15:00:00.000Z'),
      // Counted from enrollment, after the Task's 10:00 start that day
      expiration: new Date('2021-03-12T15:00:00.000Z'),
      status: 'missed',
    });
  });

  it('misses a single Task once its end has passed', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'single', start: '2021-01-01T10:00:00.000Z', end: '2021-03-11T00:00:00.000Z' }),
      step,
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toEqual({
      beginning: new Date('2021-03-10T15:00:00.000Z'),
      expiration: new Date('2021-03-11T00:00:00.000Z'),
      status: 'missed',
    });
  });

  it('expires a window when the step ends', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'single', start: '2021-01-01T10:00:00.000Z' }),
      step: { ...step, end: { type: 'consent', consentKey: 'main', offset: 'P5D' } },
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window?.expiration).toEqual(new Date('2021-03-15T15:00:00.000Z'));
  });

  it('returns no window while the step has not started', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'single', start: '2021-01-01T10:00:00.000Z' }),
      step: { ...step, start: { type: 'survey', surveyName: 'q0' } },
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toBeUndefined();
  });

  it('returns no window before the Task starts', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'daily', start: '2021-04-01T10:00:00.000Z' }),
      step,
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toBeUndefined();
  });

  it('calculates windows in the participant time zone', () => {
    const input = {
      taskType: 'questionnaire' as const,
      task: task({ type: 'daily', start: '2021-01-01T10:00:00.000Z' }),
      step,
      now: new Date('2021-03-12T09:30:00.000Z'),
    };
    expect(getLatestWindow({ ...input, subject: subject({ timeZone: 'Europe/Berlin' }) })).toEqual({
      beginning: new Date('2021-03-12T10:00:00.000+01:00'),
      expiration: new Date('2021-03-13T00:00:00.000+01:00'),
      status: 'pending',
    });
    expect(getLatestWindow({ ...input, subject: subject({ timeZone: 'UTC' }) })).toEqual({
      beginning: new Date('2021-03-11T10:00:00.000Z'),
      expiration: new Date('2021-03-12T00:00:00.000Z'),
      status: 'missed',
    });
  });

  it('keeps the local Beginning and Expiration across a DST change', () => {
    // Berlin switches to summer time (UTC+2) on 2021-03-28
    const window = getLatestWindow({
      subject: subject({ timeZone: 'Europe/Berlin' }),
      taskType: 'questionnaire',
      task: task({ type: 'daily', start: '2021-01-01T10:00:00.000Z' }),
      step,
      now: new Date('2021-03-28T18:00:00.000Z'),
    });
    expect(window).toEqual({
      beginning: new Date('2021-03-28T10:00:00.000+02:00'),
      expiration: new Date('2021-03-29T00:00:00.000+02:00'),
      status: 'pending',
    });
  });

  it('aligns daily windows with a factor to the participant start, expiring after factor days', () => {
    // The participant starts on Wednesday 2021-03-10, so their 7-day windows run Wednesday to Tuesday
    const daily7 = task({ type: 'daily', start: '2021-01-01T10:00:00.000Z', factor: 7 });
    const input = { subject: subject(), taskType: 'questionnaire' as const, task: daily7, step };
    expect(getLatestWindow({ ...input, now: new Date('2021-03-16T18:00:00.000Z') })).toEqual({
      beginning: new Date('2021-03-10T15:00:00.000Z'),
      expiration: new Date('2021-03-17T00:00:00.000Z'),
      status: 'pending',
    });
    expect(getLatestWindow({ ...input, now: new Date('2021-03-17T18:00:00.000Z') })).toEqual({
      beginning: new Date('2021-03-17T10:00:00.000Z'),
      expiration: new Date('2021-03-24T00:00:00.000Z'),
      status: 'pending',
    });
  });

  it('expires a weekly window at the end of its week', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'weekly', start: '2021-01-01T10:00:00.000Z' }),
      step,
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toEqual({
      beginning: new Date('2021-03-10T15:00:00.000Z'),
      expiration: new Date('2021-03-15T00:00:00.000Z'),
      status: 'pending',
    });
  });

  it('expires a monthly window at the end of its month', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'monthly', start: '2021-01-01T10:00:00.000Z' }),
      step,
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toEqual({
      beginning: new Date('2021-03-10T15:00:00.000Z'),
      expiration: new Date('2021-04-01T00:00:00.000Z'),
      status: 'pending',
    });
  });

  it('expires a recurring window after its availabilityDuration if that is earlier', () => {
    const window = getLatestWindow({
      subject: subject(),
      taskType: 'questionnaire',
      task: task({ type: 'daily', start: '2021-01-01T10:00:00.000Z', availabilityDuration: 'PT4H' }),
      step,
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window).toEqual({
      beginning: new Date('2021-03-12T10:00:00.000Z'),
      expiration: new Date('2021-03-12T14:00:00.000Z'),
      status: 'missed',
    });
  });

  it('reads routine results for routines, which can be skipped', () => {
    const window = getLatestWindow({
      subject: subject({
        questionnaires: { q1: [{ id: 'a', time: '2021-03-12T11:00:00.000Z', skipped: false }] },
        routines: { q1: [{ id: 'b', time: '2021-03-12T11:00:00.000Z', skipped: true }] },
      }),
      taskType: 'routine',
      task: task({ type: 'daily', start: '2021-01-01T10:00:00.000Z' }),
      step: { type: 'routine', routineName: 'q1', required: false },
      now: new Date('2021-03-12T18:00:00.000Z'),
    });
    expect(window?.status).toBe('skipped');
  });
});

describe('evaluateCriteria', () => {
  // 2021-03-12 is a Friday; weekly windows begin on Monday at the Task's start time
  it.each<[string, TaskFrequency]>([
    ['single', { type: 'single', start: '2021-01-01T10:00:00.000Z' }],
    ['weekly', { type: 'weekly', start: '2021-01-01T10:00:00.000Z' }],
  ])(
    'plans "1 hour since beginning" of a %s Task one hour after a participant consented today',
    (_, frequency) => {
      const results = evaluateCriteria({
        statistics: { s1: subject({ startDate: '2021-03-12T15:00:00.000Z' }) },
        criteria: { taskType: 'questionnaire', taskName: 'q1', status: 'pending' },
        relativeSchedule: { amount: 1, unit: 'hours', anchor: 'beginning' },
        task: task(frequency),
        steps: [{ ...step, start: { type: 'consent', consentKey: 'main' } }],
        now: new Date('2021-03-12T15:10:00.000Z'),
      });
      expect(results.s1.plannedReleaseTime).toEqual(new Date('2021-03-12T16:00:00.000Z'));
    }
  );

  const q1 = task({ type: 'daily', start: '2021-01-01T10:00:00.000Z' });
  const statistics = {
    s1: subject({
      questionnaires: { q1: [{ id: 'a', time: '2021-03-12T11:00:00.000Z', skipped: false }] },
    }),
    s2: subject({ subjectID: 's2', participantCode: 'code-s2', timeZone: 'Europe/Berlin' }),
    s3: subject({ subjectID: 's3', participantCode: 'code-s3', startDate: '2021-04-01T00:00:00.000Z' }),
  };
  const input = {
    statistics,
    criteria: { taskType: 'questionnaire' as const, taskName: 'q1', status: 'pending' as const },
    task: q1,
    steps: [step],
    now: new Date('2021-03-12T18:00:00.000Z'),
  };

  it('matches participants whose Latest Window has the criteria status', () => {
    const results = evaluateCriteria(input);
    expect(results.s1).toEqual({
      latestWindow: {
        beginning: new Date('2021-03-12T10:00:00.000Z'),
        expiration: new Date('2021-03-13T00:00:00.000Z'),
        status: 'completed',
      },
      matches: false,
    });
    expect(results.s2).toEqual({
      latestWindow: {
        beginning: new Date('2021-03-12T10:00:00.000+01:00'),
        expiration: new Date('2021-03-13T00:00:00.000+01:00'),
        status: 'pending',
      },
      matches: true,
    });
  });

  it('never matches a participant without a Latest Window', () => {
    expect(evaluateCriteria(input).s3).toEqual({ matches: false });
  });

  it('plans the release of everyone with a Latest Window in their own time zone, matching or not', () => {
    const results = evaluateCriteria({
      ...input,
      relativeSchedule: { amount: 2, unit: 'hours', anchor: 'beginning' },
    });
    expect(results.s1.plannedReleaseTime).toEqual(new Date('2021-03-12T12:00:00.000Z'));
    expect(results.s2.plannedReleaseTime).toEqual(new Date('2021-03-12T12:00:00.000+01:00'));
    expect(results.s3.plannedReleaseTime).toBeUndefined();
  });

  it('matches nobody when the Task has no step', () => {
    expect(evaluateCriteria({ ...input, steps: [] }).s2).toEqual({ matches: false });
  });

  it('evaluates the Task of the criteria Task type', () => {
    const results = evaluateCriteria({
      ...input,
      statistics: {
        s1: subject({ routines: { q1: [{ id: 'b', time: '2021-03-12T11:00:00.000Z', skipped: true }] } }),
      },
      criteria: { taskType: 'routine', taskName: 'q1', status: 'skipped' },
      steps: [{ type: 'routine', routineName: 'q1', required: false }],
    });
    expect(results.s1.matches).toBe(true);
  });
});

describe('plannedReleaseTime', () => {
  // A daily window over two days; Berlin switches to summer time on 2021-03-28
  const window: LatestWindow = {
    beginning: new Date('2021-03-27T10:00:00.000+01:00'),
    expiration: new Date('2021-03-29T00:00:00.000+02:00'),
    status: 'pending',
  };
  const frequency: TaskFrequency = { type: 'daily', start: '2021-01-01T10:00:00.000+01:00', factor: 2 };
  const release = (schedule: RelativeSchedule, latestWindow = window) =>
    plannedReleaseTime(schedule, latestWindow, frequency, 'Europe/Berlin');

  it('counts days since the Beginning as calendar days in the participant time zone', () => {
    expect(release({ amount: 1, unit: 'days', anchor: 'beginning' })).toEqual(
      new Date('2021-03-28T10:00:00.000+02:00')
    );
  });

  it('counts hours since the Beginning as elapsed hours', () => {
    expect(release({ amount: 24, unit: 'hours', anchor: 'beginning' })).toEqual(
      new Date('2021-03-28T11:00:00.000+02:00')
    );
  });

  it("counts back from the Expiration, days to the Task's start time of day", () => {
    expect(release({ amount: 1, unit: 'days', anchor: 'expiration' })).toEqual(
      new Date('2021-03-28T10:00:00.000+02:00')
    );
    expect(release({ amount: 2, unit: 'hours', anchor: 'expiration' })).toEqual(
      new Date('2021-03-28T22:00:00.000+02:00')
    );
  });

  it('has no time before an unknown Expiration', () => {
    expect(
      release({ amount: 1, unit: 'days', anchor: 'expiration' }, { ...window, expiration: undefined })
    ).toBe(undefined);
  });

  // The first window of a weekly Task for a participant who joined on Friday at 15:00, expiring at midnight
  describe('in a first window shortened by a late enrollment', () => {
    const firstWindow: LatestWindow = {
      beginning: new Date('2021-03-12T15:00:00.000+01:00'),
      expiration: new Date('2021-03-15T00:00:00.000+01:00'),
      status: 'pending',
    };

    it.each<[string, RelativeSchedule, string]>([
      [
        '1 day since beginning',
        { amount: 1, unit: 'days', anchor: 'beginning' },
        '2021-03-13T10:00:00.000+01:00',
      ],
      [
        '1 day before expiration',
        { amount: 1, unit: 'days', anchor: 'expiration' },
        '2021-03-14T10:00:00.000+01:00',
      ],
      [
        '2 hours since beginning',
        { amount: 2, unit: 'hours', anchor: 'beginning' },
        '2021-03-12T17:00:00.000+01:00',
      ],
    ])('releases %s inside the window as counted', (_, schedule, expected) => {
      expect(release(schedule, firstWindow)).toEqual(new Date(expected));
    });

    it.each<[string, RelativeSchedule, string]>([
      [
        '4 days since beginning',
        { amount: 4, unit: 'days', anchor: 'beginning' },
        '2021-03-14T10:00:00.000+01:00',
      ],
      [
        '4 days before expiration',
        { amount: 4, unit: 'days', anchor: 'expiration' },
        '2021-03-13T10:00:00.000+01:00',
      ],
      [
        '60 hours since beginning',
        { amount: 60, unit: 'hours', anchor: 'beginning' },
        '2021-03-14T23:00:00.000+01:00',
      ],
      [
        '60 hours before expiration',
        { amount: 60, unit: 'hours', anchor: 'expiration' },
        '2021-03-12T15:00:00.000+01:00',
      ],
    ])('keeps %s inside the window, days at its nearest start time', (_, schedule, expected) => {
      expect(release(schedule, firstWindow)).toEqual(new Date(expected));
    });

    it('releases days at the Beginning when no start time lies in the window', () => {
      const shortWindow = { ...firstWindow, expiration: new Date('2021-03-13T05:00:00.000+01:00') };
      expect(release({ amount: 1, unit: 'days', anchor: 'expiration' }, shortWindow)).toEqual(
        firstWindow.beginning
      );
    });
  });
});

describe('relativeScheduleRange', () => {
  const start = '2021-01-01T10:00:00.000Z';
  const bounded = (hours: number, days: number) => ({ maxAmount: { hours, days } });

  it('rule 1: bounds a recurring Task by its recurrence period after the start time of day', () => {
    expect(relativeScheduleRange(task({ type: 'daily', start }), step, 'pending')).toEqual({
      beginning: bounded(13, 0),
      expiration: bounded(13, 0),
    });
    expect(relativeScheduleRange(task({ type: 'daily', start, factor: 2 }), step, 'pending')).toEqual({
      beginning: bounded(37, 1),
      expiration: bounded(37, 1),
    });
    expect(relativeScheduleRange(task({ type: 'daily', start, factor: 7 }), step, 'pending')).toEqual({
      beginning: bounded(157, 6),
      expiration: bounded(157, 6),
    });
    expect(
      relativeScheduleRange(task({ type: 'weekly', start: '2021-01-01T00:00:00+02:00' }), step, 'pending')
    ).toEqual({
      beginning: bounded(167, 6),
      expiration: bounded(167, 6),
    });
  });

  it('rule 1: uses the shortest month for a monthly Task', () => {
    expect(relativeScheduleRange(task({ type: 'monthly', start }), step, 'pending')).toEqual({
      beginning: bounded(661, 27),
      expiration: bounded(661, 27),
    });
  });

  it('rule 1: uses the availabilityDuration if shorter than the recurrence period', () => {
    const weekly = { type: 'weekly' as const, start };
    expect(relativeScheduleRange(task({ ...weekly, availabilityDuration: 'P2D' }), step, 'pending')).toEqual({
      beginning: bounded(47, 1),
      expiration: bounded(47, 1),
    });
    expect(relativeScheduleRange(task({ ...weekly, availabilityDuration: 'P8D' }), step, 'pending')).toEqual({
      beginning: bounded(157, 6),
      expiration: bounded(157, 6),
    });
  });

  it('rule 2: bounds a single Task by its availabilityDuration', () => {
    const single = task({ type: 'single', start, availabilityDuration: 'P3D' });
    expect(relativeScheduleRange(single, step, 'pending')).toEqual({
      beginning: bounded(71, 2),
      expiration: bounded(71, 2),
    });
  });

  it('rule 3: bounds a Task by the offset of its step end', () => {
    const single = task({ type: 'single', start });
    const ends: ProgramStep['end'][] = [
      { type: 'consent', consentKey: 'main', offset: 'P5D' },
      { type: 'offset', offset: 'P5D', item: { type: 'consent', consentKey: 'main' } },
    ];
    for (const end of ends) {
      expect(relativeScheduleRange(single, { ...step, end }, 'pending')).toEqual({
        beginning: bounded(119, 4),
        expiration: bounded(119, 4),
      });
    }
  });

  it('rule 4: without a known length, allows only an unbounded "since beginning"', () => {
    const single = task({ type: 'single', start });
    expect(relativeScheduleRange(single, step, 'pending')).toEqual({ beginning: {} });
    const end = { type: 'consent' as const, consentKey: 'main' };
    expect(relativeScheduleRange(single, { ...step, end }, 'pending')).toEqual({ beginning: {} });
  });

  it('does not allow "before expiration" for missed', () => {
    expect(relativeScheduleRange(task({ type: 'daily', start }), step, 'missed')).toEqual({
      beginning: bounded(13, 0),
    });
  });

  it('allows no Relative Schedule for an on-demand Task', () => {
    expect(relativeScheduleRange(task({ type: 'onDemand', start }), step, 'completed')).toEqual({});
  });
});

describe('isRelativeScheduleAllowed', () => {
  const daily = task({ type: 'daily', start: '2021-01-01T10:00:00.000Z' });
  const input = {
    criteria: { taskType: 'questionnaire' as const, taskName: 'q1', status: 'pending' as const },
    relativeSchedule: { amount: 13, unit: 'hours' as const, anchor: 'expiration' as const },
    task: daily,
    steps: [step],
  };

  it('allows N from 1 up to the largest N of the anchor and unit', () => {
    expect(isRelativeScheduleAllowed(input)).toBe(true);
    expect(
      isRelativeScheduleAllowed({ ...input, relativeSchedule: { ...input.relativeSchedule, amount: 1 } })
    ).toBe(true);
    expect(
      isRelativeScheduleAllowed({ ...input, relativeSchedule: { ...input.relativeSchedule, amount: 14 } })
    ).toBe(false);
    expect(
      isRelativeScheduleAllowed({
        ...input,
        relativeSchedule: { amount: 1, unit: 'days', anchor: 'beginning' },
      })
    ).toBe(false);
  });

  it('rejects an N that is not a whole number greater than 0', () => {
    for (const amount of [0, -1, 1.5]) {
      expect(
        isRelativeScheduleAllowed({ ...input, relativeSchedule: { ...input.relativeSchedule, amount } })
      ).toBe(false);
    }
  });

  it('rejects an anchor the range does not allow', () => {
    const missed = { ...input.criteria, status: 'missed' as const };
    expect(isRelativeScheduleAllowed({ ...input, criteria: missed })).toBe(false);
    expect(
      isRelativeScheduleAllowed({
        ...input,
        criteria: missed,
        relativeSchedule: { ...input.relativeSchedule, anchor: 'beginning' },
      })
    ).toBe(true);
  });

  it('allows any N since the beginning without a known window length', () => {
    const single = task({ type: 'single', start: '2021-01-01T10:00:00.000Z' });
    expect(
      isRelativeScheduleAllowed({
        ...input,
        task: single,
        relativeSchedule: { amount: 999, unit: 'days', anchor: 'beginning' },
      })
    ).toBe(true);
    expect(isRelativeScheduleAllowed({ ...input, task: single })).toBe(false);
  });

  it('rejects an unknown unit or anchor', () => {
    const unknown = (schedule: object) =>
      isRelativeScheduleAllowed({
        ...input,
        relativeSchedule: { ...input.relativeSchedule, ...schedule } as never,
      });
    expect(unknown({ unit: 'weeks' })).toBe(false);
    expect(unknown({ anchor: 'end' })).toBe(false);
    expect(unknown({ anchor: 'constructor' })).toBe(false);
  });

  it('rejects a Task without a step', () => {
    expect(isRelativeScheduleAllowed({ ...input, steps: [] })).toBe(false);
  });
});

describe('criteriaStatuses', () => {
  const daily: TaskFrequency = { type: 'daily', start: '2021-01-01T10:00:00.000Z' };

  it('offers every status for scheduled Tasks', () => {
    expect(criteriaStatuses(daily)).toEqual(['completed', 'skipped', 'pending', 'missed']);
  });

  it('offers nothing for on-demand Tasks', () => {
    expect(criteriaStatuses({ ...daily, type: 'onDemand' })).toEqual([]);
  });
});

describe('findTaskStep', () => {
  const steps: ProgramStep[] = [{ type: 'routine', routineName: 'q1', required: false }, step];

  it('finds the step that assigns the Task of the type', () => {
    expect(findTaskStep(steps, 'questionnaire', 'q1')).toBe(step);
    expect(findTaskStep(steps, 'routine', 'q1')).toBe(steps[0]);
    expect(findTaskStep(steps, 'questionnaire', 'q2')).toBeUndefined();
  });
});

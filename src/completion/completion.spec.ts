import { CompletionTask, ProgramStep, SubjectCompletion, TaskFrequency } from '../types';
import { calculateCompletion, compileTaskMap } from './completion';

const daily: TaskFrequency = { type: 'daily', start: '2021-01-01T10:00:00.000Z' };

const tasks: { [name: string]: CompletionTask } = {
  q1: { name: 'q1', frequency: daily, publishedAt: '2021-01-01T00:00:00.000Z' },
  q2: { name: 'q2', frequency: daily },
  r1: { name: 'r1', frequency: daily, publishedAt: '2021-01-01T00:00:00.000Z' },
  rec1: { name: 'rec1', frequency: daily, publishedAt: '2021-01-01T00:00:00.000Z' },
  rep1: { name: 'rep1', frequency: daily, publishedAt: '2021-01-01T00:00:00.000Z' },
};

const steps: ProgramStep[] = [
  { type: 'consent', consentKey: 'main', required: true },
  { type: 'survey', surveyName: 'q1', required: false },
  { type: 'survey', surveyName: 'q2', required: false },
  { type: 'routine', routineName: 'r1', required: false },
  { type: 'display', displayName: 'rec1', required: false },
  { type: 'display', displayName: 'rep1', required: false },
];

const subject = (subjectID: string, extra: Partial<SubjectCompletion> = {}): SubjectCompletion => ({
  subjectID,
  participantCode: `code-${subjectID}`,
  startDate: '2021-03-10T15:00:00.000Z',
  questionnaires: {},
  routines: {},
  recommendations: {},
  reports: {},
  ...extra,
});

const now = new Date('2021-03-12T18:00:00.000Z');

describe('compileTaskMap', () => {
  it('maps published Tasks of the type to their index among its steps', () => {
    expect(compileTaskMap(tasks, steps, 'questionnaire', false)).toEqual({ q1: { index: 0, type: 'daily' } });
    expect(compileTaskMap(tasks, steps, 'routine', false)).toEqual({ r1: { index: 0, type: 'daily' } });
  });

  it('counts the index only among the steps of the given Tasks', () => {
    expect(compileTaskMap({ rep1: tasks.rep1 }, steps, 'display', false)).toEqual({
      rep1: { index: 0, type: 'daily' },
    });
  });

  it('includes unpublished Tasks in preview', () => {
    expect(compileTaskMap(tasks, steps, 'questionnaire', true)).toEqual({
      q1: { index: 0, type: 'daily' },
      q2: { index: 1, type: 'daily' },
    });
  });
});

describe('calculateCompletion', () => {
  it('calculates questionnaires from questionnaire results', () => {
    const statistics = {
      s1: subject('s1', {
        timeZone: 'UTC',
        questionnaires: { q1: [{ id: 'a', time: '2021-03-11T11:00:00.000Z', skipped: false }] },
        routines: { q1: [{ id: 'wrong', time: '2021-03-10T11:00:00.000Z', skipped: false }] },
      }),
    };
    const result = calculateCompletion({
      statistics,
      taskType: 'questionnaire',
      tasks: { q1: tasks.q1 },
      steps,
      now,
    });

    const expected = {
      data: [
        { id: '', window: '2021-03-10T15:00:00.000+00:00', time: '', status: 'missed' },
        {
          id: 'a',
          window: '2021-03-11T10:00:00.000+00:00',
          time: '2021-03-11T11:00:00.000Z',
          status: 'completed',
        },
        { id: '', window: '2021-03-12T10:00:00.000+00:00', time: '', status: 'pending' },
      ],
      startDate: new Date('2021-03-10T10:00:00.000Z'),
    };
    expect(result.taskData).toEqual({ q1: { s1: expected } });
    expect(result.participantData).toEqual({ s1: { q1: expected } });
    expect(result.participantCodes).toEqual({ s1: 'code-s1' });
  });

  it('calculates routines from routine results, including skipped', () => {
    const statistics = {
      s1: subject('s1', {
        timeZone: 'UTC',
        routines: { r1: [{ id: 'a', time: '2021-03-11T11:00:00.000Z', skipped: true }] },
      }),
    };
    const result = calculateCompletion({
      statistics,
      taskType: 'routine',
      tasks: { r1: tasks.r1 },
      steps,
      now,
    });

    expect(result.taskData.r1.s1.data.map((w) => w.status)).toEqual(['missed', 'skipped', 'pending']);
  });

  it('calculates displays from recommendation and report results', () => {
    const shown = [{ id: 'a', time: '2021-03-11T11:00:00.000Z', skipped: false }];
    const statistics = {
      s1: subject('s1', { timeZone: 'UTC', recommendations: { rec1: shown }, reports: { rep1: shown } }),
    };
    const { taskData } = calculateCompletion({
      statistics,
      taskType: 'display',
      tasks: { rec1: tasks.rec1, rep1: tasks.rep1 },
      steps,
      now,
    });

    expect(taskData.rec1.s1.data.map((w) => w.status)).toEqual(['missed', 'completed', 'pending']);
    expect(taskData.rep1.s1.data.map((w) => w.status)).toEqual(['missed', 'completed', 'pending']);
  });

  it("calculates each participant's windows in their own time zone", () => {
    const statistics = {
      tokyo: subject('tokyo', { timeZone: 'Asia/Tokyo' }),
      offset: subject('offset', { utcOffsetMinutes: -300 }),
      none: subject('none'),
    };
    const { taskData } = calculateCompletion({
      statistics,
      taskType: 'questionnaire',
      tasks: { q1: tasks.q1 },
      steps,
      now,
    });

    // Enrolled 2021-03-10T15:00Z: Mar 11 00:00 in Tokyo, Mar 10 10:00 at -05:00
    expect(taskData.q1.tokyo.data[0].window).toEqual('2021-03-11T10:00:00.000+09:00');
    expect(taskData.q1.offset.data[0].window).toEqual('2021-03-10T10:00:00.000-05:00');
    // Enrolled at 15:00 UTC, after the 10:00 start of the first window
    expect(taskData.q1.none.data[0].window).toEqual('2021-03-10T15:00:00.000Z');
  });

  it('leaves out participants whose step has not started', () => {
    const notStarted: ProgramStep[] = [
      { type: 'survey', surveyName: 'q1', required: false, start: { type: 'response', responseName: 'n1' } },
    ];
    const { taskData, participantCodes } = calculateCompletion({
      statistics: { s1: subject('s1') },
      taskType: 'questionnaire',
      tasks: { q1: tasks.q1 },
      steps: notStarted,
      now,
    });

    expect(taskData).toEqual({});
    expect(participantCodes).toEqual({ s1: 'code-s1' });
  });
});

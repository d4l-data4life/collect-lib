import { ProgramSurveyStep, TaskFrequency } from '../types';
import { getConditionalDates } from './conditional-dates';
import { SubjectCompletion } from './types';

const frequency: TaskFrequency = { type: 'daily', start: '2021-01-01T10:00:00.000Z' };

const subject: SubjectCompletion = {
  subjectID: 's1',
  participantCode: 'P1',
  startDate: '2021-03-01T08:00:00.000Z',
  questionnaires: {},
  routines: {},
  recommendations: {},
  reports: {},
};

const stepAfterNotification: ProgramSurveyStep = {
  type: 'survey',
  surveyName: 'q1',
  required: false,
  start: { type: 'response', responseName: 'n1' },
};

describe('getConditionalDates', () => {
  it('starts when the notification was sent to the participant', () => {
    const sent = { ...subject, notificationTimes: { n1: '2021-03-07T12:00:00.000Z' } };
    const { startDate } = getConditionalDates(stepAfterNotification, frequency, sent, 'UTC');
    expect(startDate).toEqual(new Date('2021-03-07T12:00:00.000Z'));
  });

  it('has no start for a participant the notification was not sent to', () => {
    const notSent = { ...subject, notificationTimes: { other: '2021-03-07T12:00:00.000Z' } };
    expect(getConditionalDates(stepAfterNotification, frequency, notSent, 'UTC').startDate).toBeUndefined();
    expect(getConditionalDates(stepAfterNotification, frequency, subject, 'UTC').startDate).toBeUndefined();
  });

  it('applies the frequency time and step offsets in the given zone', () => {
    const step: ProgramSurveyStep = {
      ...stepAfterNotification,
      start: undefined,
      end: { type: 'consent', consentKey: 'main', offset: 'P14D' },
    };
    // Enrolled before New York's DST change on 2021-03-14
    const { startDate, endDate } = getConditionalDates(step, frequency, subject, 'America/New_York');
    expect(startDate).toEqual(new Date('2021-03-01T10:00:00.000-05:00'));
    expect(endDate).toEqual(new Date('2021-03-15T03:00:00.000-04:00'));
  });
});

import { generateStepGuard, GuardContext, GuardParameters } from '../helper/guard';
import { getTimeFuncs, overwriteTime, TimeZone } from '../timefuncs';
import {
  ConditionSorting,
  MultiAnswers,
  ProgramStep,
  ResponseTimes,
  RoutineTimes,
  TaskFrequency,
} from '../types';
import { SubjectCompletion } from './types';

/**
 * A participant's start and end of a Task's step, from the step's start and end conditions.
 * The start is undefined while the step has not started for the participant.
 * Notification conditions use when the notification was sent to the participant (`notificationTimes`).
 * Dates are calculated in `zone`, the participant's time zone (luxon's default zone if undefined).
 */
export const getConditionalDates = (
  step: ProgramStep,
  frequency: TaskFrequency,
  subject: SubjectCompletion,
  zone?: TimeZone
): {
  startDate: Date | undefined;
  endDate: Date | undefined;
} => {
  const result: {
    startDate: Date | undefined;
    endDate: Date | undefined;
  } = {
    startDate: overwriteTime(new Date(subject.startDate), frequency.start, zone),
    endDate: undefined,
  };
  if (step.start) {
    const startContext = generateStepGuard(step.start);
    const startDate = startContext.guard.getFulfillmentDate(getGuardParams(subject, startContext, zone));
    if (startDate === null) {
      result.startDate = undefined;
    }
    if (startDate && result.startDate && startDate.getTime() > result.startDate.getTime()) {
      result.startDate = startDate;
    }
  }
  if (step.end) {
    const endContext = generateStepGuard(step.end);
    const endDate = endContext.guard.getFulfillmentDate(getGuardParams(subject, endContext, zone));
    if (endDate?.getTime()) {
      result.endDate = endDate;
    }
  }
  if (frequency.skipFirst) {
    const timeFuncs = getTimeFuncs(frequency, result.startDate, zone);
    if (result.startDate) {
      result.startDate = timeFuncs.add(timeFuncs.window(result.startDate).start, 1);
    }
  }

  return result;
};

function getGuardParams(subject: SubjectCompletion, context: GuardContext, zone?: TimeZone): GuardParameters {
  const multiAnswers: MultiAnswers = {};
  const routineTimes: RoutineTimes = {};
  const responseTimes: ResponseTimes = {};
  for (const surveyName of context.surveyNames || []) {
    const questionnaireEntries = subject.questionnaires?.[surveyName];
    multiAnswers[surveyName] = {
      date: questionnaireEntries ? sortDates(questionnaireEntries.map((el) => new Date(el.time)))[0] : null,
      answers: {},
    };
  }
  for (const routineName of context.routineNames || []) {
    const routineEntries = subject.routines?.[routineName];
    routineTimes[routineName] = routineEntries
      ? sortDates(routineEntries.map((el) => new Date(el.time)))[0]
      : null;
  }
  for (const responseName of context.responseNames || []) {
    const sentAt = subject.notificationTimes?.[responseName];
    responseTimes[responseName] = sentAt ? new Date(sentAt) : null;
  }

  return {
    multiAnswers,
    routineTimes,
    consentTimes: { main: new Date(subject.startDate) },
    responseTimes,
    zone,
  };
}

function sortDates(dates: Date[], sorting: ConditionSorting = 'earliest') {
  return dates.sort((a, b) => {
    switch (sorting) {
      case 'earliest':
        return a.getTime() - b.getTime();
      case 'latest':
        return b.getTime() - a.getTime();
    }
  });
}

import { ProgramStep, Survey } from '../types';
import { getConditionalDates } from './conditional-dates';
import { TaskEngine } from './task-engine';
import { CompletionMap, CompletionStatistics, TaskMap, TaskType } from './types';
import { participantZone } from './zone';

/** The fields of a questionnaire or routine the completion calculation needs. */
export type CompletionTask = Pick<Survey, 'name' | 'frequency' | 'publishedAt'>;

export type CompletionInput = {
  statistics: CompletionStatistics;
  taskType: TaskType;
  tasks: { [name: string]: CompletionTask };
  steps: ProgramStep[];
  taskMap: TaskMap;
  now?: Date;
};

export type CompletionResult = {
  taskData: CompletionMap;
  participantData: CompletionMap;
  participantCodes: { [subjectID: string]: string };
};

// Name of the Task a step assigns, if the step is of the given Task type
const stepTaskName = (step: ProgramStep, taskType: TaskType): string | undefined => {
  if (taskType === 'questionnaire' && step.type === 'survey') {
    return step.surveyName;
  }
  if (taskType === 'routine' && step.type === 'routine') {
    return step.routineName;
  }
  return undefined;
};

/**
 * Maps each Task of the type to its index among the steps of that type.
 * Leaves out unpublished Tasks unless `includePreview` is set.
 */
export const compileTaskMap = (
  tasks: { [name: string]: CompletionTask },
  steps: ProgramStep[],
  taskType: TaskType,
  includePreview: boolean
): TaskMap => {
  const taskMap: TaskMap = {};
  const names = steps
    .map((step) => stepTaskName(step, taskType))
    .filter((name): name is string => name !== undefined);
  names.forEach((name, index) => {
    const task = tasks[name];
    if (task && (task.publishedAt !== undefined || includePreview)) {
      taskMap[name] = { index, type: task.frequency.type };
    }
  });
  return taskMap;
};

/**
 * Calculates the Task Windows and their Completion Status for every participant and every Task in `taskMap`,
 * each participant in their own time zone.
 * Participants whose step has not started are left out of `taskData` and `participantData`.
 */
export const calculateCompletion = ({
  statistics,
  taskType,
  tasks,
  steps,
  taskMap,
  now,
}: CompletionInput): CompletionResult => {
  const taskData: CompletionMap = {};
  const participantData: CompletionMap = {};
  const participantCodes: { [subjectID: string]: string } = {};
  for (const subject of Object.values(statistics)) {
    participantCodes[subject.subjectID] = subject.participantCode;
    const zone = participantZone(subject);
    const results = taskType === 'questionnaire' ? subject.questionnaires : subject.routines;
    for (const name of Object.keys(taskMap)) {
      const task = tasks[name];
      const step = steps.find((el) => stepTaskName(el, taskType) === name);
      if (!task || !step) {
        continue;
      }
      const { startDate, endDate } = getConditionalDates(step, task.frequency, subject, zone);
      if (!startDate) {
        continue;
      }
      const engine = new TaskEngine(
        task.frequency,
        results?.[name] ?? [],
        new Date(subject.startDate),
        startDate,
        endDate,
        now,
        zone
      );
      const data = engine.process();
      taskData[name] = { ...taskData[name], [subject.subjectID]: { data, startDate } };
      participantData[subject.subjectID] = {
        ...participantData[subject.subjectID],
        [name]: { data, startDate },
      };
    }
  }

  return { taskData, participantData, participantCodes };
};

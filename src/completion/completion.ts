import { ProgramStep, Survey } from '../types';
import { getConditionalDates } from './conditional-dates';
import { TaskEngine } from './task-engine';
import { CompletionMap, CompletionStatistics, SubjectCompletion, TaskMap, TaskType } from './types';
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

/** The step that assigns the Task of the type with the name. */
export const findTaskStep = (
  steps: ProgramStep[],
  taskType: TaskType,
  name: string
): ProgramStep | undefined => steps.find((step) => stepTaskName(step, taskType) === name);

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
 * The Task engine of one participant for one Task, in the participant's time zone,
 * with the participant's start of the Task's step.
 * Undefined while the step has not started for the participant.
 */
export const createTaskEngine = (
  subject: SubjectCompletion,
  taskType: TaskType,
  task: CompletionTask,
  step: ProgramStep,
  now?: Date
): { engine: TaskEngine; startDate: Date } | undefined => {
  const zone = participantZone(subject);
  const results =
    (taskType === 'questionnaire' ? subject.questionnaires : subject.routines)?.[task.name] ?? [];
  const { startDate, endDate } = getConditionalDates(step, task.frequency, subject, zone);
  if (!startDate) {
    return undefined;
  }
  const enrollmentDate = new Date(subject.startDate);
  const engine = new TaskEngine(task.frequency, results, enrollmentDate, startDate, endDate, now, zone);
  return { engine, startDate };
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
    for (const name of Object.keys(taskMap)) {
      const task = tasks[name];
      const step = findTaskStep(steps, taskType, name);
      if (!task || !step) {
        continue;
      }
      const { engine, startDate } = createTaskEngine(subject, taskType, task, step, now) ?? {};
      if (!engine || !startDate) {
        continue;
      }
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

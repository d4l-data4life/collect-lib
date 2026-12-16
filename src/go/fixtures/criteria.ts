// The fixture shared by pkg/completion/completion_test.go, completion.test.ts and completion.luxon.test.ts.
// Participants carry their own zone, so the results don't depend on the machine's time zone.
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  CompletionStatistics,
  CompletionTask,
  ProgramStep,
  RecipientCriteria,
  RelativeSchedule,
} from '../../types';

type CriteriaCase = {
  name: string;
  criteria: RecipientCriteria;
  relativeSchedule?: RelativeSchedule;
  now: string;
  expected: unknown;
};

type RelativeScheduleCase = {
  name: string;
  criteria: RecipientCriteria;
  relativeSchedule: RelativeSchedule;
  expected: boolean;
};

export const fixture: {
  tasks: { [taskType: string]: { [name: string]: CompletionTask } };
  steps: ProgramStep[];
  statistics: CompletionStatistics;
  cases: CriteriaCase[];
  relativeScheduleCases: RelativeScheduleCase[];
} = JSON.parse(readFileSync(join(__dirname, 'criteria.json'), 'utf8'));

/** The input of a case, with `now` as ISO string as Go sends it. */
export const caseInput = ({ criteria, relativeSchedule, now }: CriteriaCase) => ({
  statistics: fixture.statistics,
  criteria,
  relativeSchedule,
  task: fixture.tasks[criteria.taskType][criteria.taskName],
  steps: fixture.steps,
  now,
});

/** What crosses the boundary to Go: dates become ISO strings. */
export const asJSON = (value: unknown) => JSON.parse(JSON.stringify(value));

/** The input of a Relative Schedule case. */
export const relativeScheduleInput = ({ criteria, relativeSchedule }: RelativeScheduleCase) => ({
  criteria,
  relativeSchedule,
  task: fixture.tasks[criteria.taskType][criteria.taskName],
  steps: fixture.steps,
});

import { IANAZone } from 'luxon';
import { RecipientCriteria } from '../types';
import { evaluateCriteria, isRelativeScheduleAllowed } from './completion';
import { asJSON, caseInput, fixture, relativeScheduleInput } from './fixtures/criteria';

// completion.luxon.test.ts runs the same fixture with luxon's own IANA zones instead of Go's.
describe('evaluateCriteria (Go entry for pkg/completion)', () => {
  // Stands in for the Go function pkg/completion defines in every runtime
  const goZoneOffset = (name: string, ts: number): number | null =>
    IANAZone.isValidZone(name) ? IANAZone.create(name).offset(ts) : null;

  beforeAll(() => {
    (globalThis as { goZoneOffset?: typeof goZoneOffset }).goZoneOffset = goZoneOffset;
  });

  afterAll(() => {
    delete (globalThis as { goZoneOffset?: typeof goZoneOffset }).goZoneOffset;
  });

  it.each(fixture.cases)('$name', (testCase) => {
    expect(asJSON(evaluateCriteria(caseInput(testCase)))).toEqual(testCase.expected);
  });

  it('falls back to the UTC offset when Go cannot load the zone', () => {
    const [testCase] = fixture.cases;
    const berlin = { ...fixture.statistics.berlin, timeZone: 'Unknown/Zone' };
    const result = evaluateCriteria({ ...caseInput(testCase), statistics: { berlin } });
    expect(result.berlin.latestWindow?.beginning).toEqual(new Date('2026-03-30T08:00:00.000Z'));
  });

  it('throws on criteria without a Task type', () => {
    const [testCase] = fixture.cases;
    expect(() =>
      evaluateCriteria({ ...caseInput(testCase), criteria: undefined as unknown as RecipientCriteria })
    ).toThrow();
  });
});

describe('isRelativeScheduleAllowed (Go entry for pkg/completion)', () => {
  it.each(fixture.relativeScheduleCases)('$name', (testCase) => {
    expect(isRelativeScheduleAllowed(relativeScheduleInput(testCase))).toBe(testCase.expected);
  });
});

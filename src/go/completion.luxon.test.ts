import { evaluateCriteria } from '../completion';
import { asJSON, caseInput, fixture } from './fixtures/criteria';

// The fixture of pkg/completion run without the Go entry, with luxon's own IANA zones.
// Its own file, because importing the Go entry replaces how IANA zones are resolved.
describe('evaluateCriteria fixture with luxon IANA zones', () => {
  it.each(fixture.cases)('$name', (testCase) => {
    const result = evaluateCriteria({ ...caseInput(testCase), now: new Date(testCase.now) });
    expect(asJSON(result)).toEqual(testCase.expected);
  });
});

// Entry for the Go package pkg/completion (see README_GO.md).
import { FixedOffsetZone, Settings, Zone, ZoneOffsetFormat } from 'luxon';
import { evaluateCriteria as evaluateCriteriaTS, isRelativeScheduleAllowed } from '../completion';
import { setIANAZoneResolver } from '../completion/iana-zone';
import { CriteriaInput, CriteriaResult } from '../types';

// goja has no Intl. luxon only needs it to look up the system locale, so set one.
Settings.defaultLocale = 'en-US';

// Defined by pkg/completion in every runtime: the zone's UTC offset in minutes at the epoch
// milliseconds `ts`, or null if Go cannot load the zone.
declare const goZoneOffset: (name: string, ts: number) => number | null;

// luxon needs Intl for IANA zones, so their offsets come from Go's time.LoadLocation instead.
class GoZone extends Zone {
  constructor(private readonly zoneName: string) {
    super();
  }

  get type(): string {
    return 'go';
  }

  get name(): string {
    return this.zoneName;
  }

  get isUniversal(): boolean {
    return false;
  }

  get isValid(): true {
    return true;
  }

  offsetName(): string {
    return this.zoneName;
  }

  formatOffset(ts: number, format: ZoneOffsetFormat): string {
    return FixedOffsetZone.instance(this.offset(ts)).formatOffset(ts, format);
  }

  offset(ts: number): number {
    return goZoneOffset(this.zoneName, ts) ?? NaN;
  }

  equals(other: Zone): boolean {
    return other.type === this.type && other.name === this.name;
  }
}

// A zone Go cannot load resolves to nothing, so the participant's UTC offset is used.
setIANAZoneResolver((name) => (goZoneOffset(name, Date.now()) === null ? undefined : new GoZone(name)));

// CriteriaInput with `now` as ISO 8601 string; results carry Dates, which cross to Go as ISO strings.
export const evaluateCriteria = (
  input: Omit<CriteriaInput, 'now'> & { now: string }
): { [subjectID: string]: CriteriaResult } => evaluateCriteriaTS({ ...input, now: new Date(input.now) });

// Takes and returns plain JSON as it is, so it needs no wrapper.
export { isRelativeScheduleAllowed };

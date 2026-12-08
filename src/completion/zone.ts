import { FixedOffsetZone, Zone } from 'luxon';
import { resolveIANAZone } from './iana-zone';
import { SubjectCompletion } from './types';

/**
 * The zone a participant's Task Windows are calculated in: their IANA time zone if valid,
 * else their fixed UTC offset, else UTC.
 * Without `Intl` no IANA zone is valid, so the offset is used; the Go export resolves IANA zones in Go instead.
 */
export const participantZone = (subject: Pick<SubjectCompletion, 'timeZone' | 'utcOffset'>): Zone => {
  const ianaZone = subject.timeZone ? resolveIANAZone(subject.timeZone) : undefined;
  if (ianaZone) {
    return ianaZone;
  }
  const offsetMinutes = parseUTCOffset(subject.utcOffset);
  if (offsetMinutes !== undefined) {
    return FixedOffsetZone.instance(offsetMinutes);
  }
  return FixedOffsetZone.utcInstance;
};

// Parses an ISO 8601 UTC offset like `+01:00`, `-0530` or `Z` into minutes
const parseUTCOffset = (offset: string | undefined): number | undefined => {
  if (offset === 'Z') {
    return 0;
  }
  const match = offset?.match(/^([+-])(\d{2}):?(\d{2})$/);
  if (!match) {
    return undefined;
  }
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === '-' ? -minutes : minutes;
};

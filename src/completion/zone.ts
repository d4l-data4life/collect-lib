import { FixedOffsetZone, IANAZone, Zone } from 'luxon';
import { SubjectCompletion } from './types';

/**
 * The zone a participant's Task Windows are calculated in: their IANA time zone if valid,
 * else their fixed UTC offset, else UTC.
 * Without `Intl` (e.g. in goja) no IANA zone is valid, so the offset is used.
 */
export const participantZone = (subject: Pick<SubjectCompletion, 'timeZone' | 'utcOffset'>): Zone => {
  if (subject.timeZone && IANAZone.isValidZone(subject.timeZone)) {
    return IANAZone.create(subject.timeZone);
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

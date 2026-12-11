import { FixedOffsetZone, Zone } from 'luxon';
import { SubjectCompletion } from '../types';
import { resolveIANAZone } from './iana-zone';

/**
 * The zone a participant's Task Windows are calculated in: their IANA time zone if valid,
 * else their fixed UTC offset, else UTC.
 * Without `Intl` no IANA zone is valid, so the offset is used; the Go export resolves IANA zones in Go instead.
 */
export const participantZone = (subject: Pick<SubjectCompletion, 'timeZone' | 'utcOffsetMinutes'>): Zone => {
  const ianaZone = subject.timeZone ? resolveIANAZone(subject.timeZone) : undefined;
  if (ianaZone) {
    return ianaZone;
  }
  if (subject.utcOffsetMinutes !== undefined && subject.utcOffsetMinutes !== null) {
    return FixedOffsetZone.instance(subject.utcOffsetMinutes);
  }
  return FixedOffsetZone.utcInstance;
};

import { DateTime, Settings } from 'luxon';
import { TimeZone } from './types';

export const dayFormat = (date: Date, zone?: TimeZone): string =>
  DateTime.fromJSDate(date, { zone }).toFormat('yyyy-MM-dd');

/**
 * Checks if the given date is not after the effective end date
 * @param effectiveEndDate
 * @param date
 * @returns true if there is no endDate or if the date is not after the endDate
 */
export const isNotAfterEndDate = (effectiveEndDate: Date | undefined, date: Date) => {
  return !(effectiveEndDate && date.getTime() >= effectiveEndDate.getTime());
};

/**
 *  Checks if the given date is not before the start date
 * @param startDate
 * @param date
 * @returns true if there is no startDate or if the date is not before the startDate
 */
export const isNotBeforeStartDate = (startDate: Date | undefined, date: Date) => {
  return !isBeforeStartDate(startDate, date);
};

/**
 * Checks if the given date is before the start date
 * @param start
 * @param date
 * @returns true if there is a start and the date is before the start date
 */
export const isBeforeStartDate = (start: string | Date | undefined, date: Date) =>
  start && new Date(start).getTime() > date.getTime();

/**
 * Overwrite the time of a date with a given timestamp (ignoring timezone information)
 * @param date the date the time should be applied to
 * @param timeComponent ISO 8601 timestamp string to take the time from
 * @param zone zone of the local date and time, luxon's default zone if undefined
 * @returns
 */
export const overwriteTime = (
  date: Date | null | undefined,
  timeComponent: string | undefined,
  zone?: TimeZone
): Date | undefined => {
  if (!date || !timeComponent) {
    return undefined;
  }
  return timeOverwriter(timeComponent, zone)(date);
};

/**
 * `overwriteTime` with a fixed time component, parsed once for many dates
 * @param timeComponent ISO 8601 timestamp string to take the time from
 * @param zone zone of the local date and time, luxon's default zone if undefined
 * @returns a function that sets the time of a date to the time of `timeComponent`
 */
export const timeOverwriter = (timeComponent: string, zone?: TimeZone): ((date: Date) => Date) =>
  overwriters(`${timeComponent}|${zoneKey(zone)}`, () => createTimeOverwriter(timeComponent, zone));

const createTimeOverwriter = (timeComponent: string, zone?: TimeZone): ((date: Date) => Date) => {
  const baseLuxon = DateTime.fromJSDate(timezonelessDate(timeComponent, zone), { zone });
  return (date) => {
    const startLuxon = DateTime.fromJSDate(date, { zone });
    return baseLuxon
      .set({ year: startLuxon.get('year'), month: startLuxon.get('month'), day: startLuxon.get('day') })
      .toJSDate();
  };
};

/**
 * Converts a ISO 8601 timestamp string to a Date ignoring the timezone
 * Uses luxon for date parsing (allows setting default timezone in tests)
 * @param input
 * @param zone zone to read the local time in, luxon's default zone if undefined
 * @returns timestamp without timezone information
 */
export const timezonelessDate = (input: string, zone?: TimeZone): Date =>
  // A copy, as callers may change the Date
  new Date(timezonelessTimes(`${input}|${zoneKey(zone)}`, () => parseTimezoneless(input, zone)));

const parseTimezoneless = (input: string, zone?: TimeZone): number => {
  const timezoneIndex = input.search(/[+-]\d{2}:\d{2}|Z$/);
  const withoutTimezone = timezoneIndex > 0 ? input.substring(0, timezoneIndex) : input;
  return DateTime.fromISO(withoutTimezone, { zone }).toMillis();
};

/**
 * Identifies a zone for the caches below: luxon's default zone if undefined, as tests change it.
 * Zones of the same type and name have the same offsets, also when they are different objects.
 * The system zone's name needs `Intl`, which goja lacks, so it goes by its type alone.
 */
const zoneKey = (zone?: TimeZone): string => {
  const z = zone ?? Settings.defaultZone;
  if (typeof z === 'string') {
    return z;
  }
  return z.type === 'system' ? z.type : `${z.type}:${z.name}`;
};

/**
 * Remembers values by key, to parse a Task's times once per zone instead of once per participant.
 * Empties itself when full, so long-lived runtimes like the Go services' do not grow without bound.
 */
const memoize = <T>(limit: number): ((key: string, create: () => T) => T) => {
  const values = new Map<string, T>();
  return (key, create) => {
    const cached = values.get(key);
    if (cached !== undefined) {
      return cached;
    }
    if (values.size >= limit) {
      values.clear();
    }
    const value = create();
    values.set(key, value);
    return value;
  };
};

const CACHE_LIMIT = 1000;
const timezonelessTimes = memoize<number>(CACHE_LIMIT);
const overwriters = memoize<(date: Date) => Date>(CACHE_LIMIT);

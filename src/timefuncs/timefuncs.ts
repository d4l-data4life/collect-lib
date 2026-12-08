import { DateTime, DateTimeUnit } from 'luxon';
import { FrequencySubset, TimeWindow, TimeZone } from './types';
import { dayFormat, overwriteTime, timeOverwriter } from './utils';

/**
 * Returns the timeFuncs for the given parameters.
 * Can be used with task.frequency and an optional overwrite for the startDate
 * @param parameters subset of task frequency
 * @param startDate startDate as a means to overwrite date part of the frequency start
 * @param zone zone the windows are calculated in, luxon's default zone if undefined
 * @returns
 */
export const getTimeFuncs = (parameters: FrequencySubset, startDate?: Date, zone?: TimeZone): TimeFuncs => {
  const { type } = parameters;
  const overrideStart = overwriteTime(startDate, parameters.start, zone);
  const params = overrideStart
    ? {
        ...parameters,
        // Use DateTime ISO string to retain proper time when converting to ISO (JS date automatically converts to UTC)
        start: DateTime.fromJSDate(overrideStart, { zone }).toISO() ?? parameters.start,
      }
    : parameters;
  switch (type) {
    case 'daily':
      return new DayFuncs(params, zone);
    case 'weekly':
      return new WeekFuncs(params, zone);
    case 'monthly':
      return new MonthFuncs(params, zone);
    default:
      return new DayFuncs(params, zone);
  }
};

/**
 * Abstract class for functions to manipulate time based on a given window size
 */
export abstract class TimeFuncs {
  abstract unit: DateTimeUnit;
  public factor: number = 1;
  public start?: string;
  public zone?: TimeZone;
  // Sets the time of day of `start`; undefined without a start
  private readonly setStartTime: (date: Date) => Date | undefined;

  constructor(parameters?: { factor?: number; start?: string }, zone?: TimeZone) {
    this.zone = zone;
    if (parameters) {
      if (parameters.factor !== undefined && parameters.factor > 1) {
        this.factor = parameters.factor;
      }
      if (parameters?.start && DateTime.fromISO(parameters.start).isValid) {
        this.start = parameters.start;
      }
    }
    const { start } = this;
    // With a zone the start time is parsed once, as windows are calculated many times.
    // Without one it is applied per call, in luxon's default zone at that time like everything else here.
    this.setStartTime = !start
      ? () => undefined
      : zone !== undefined
        ? timeOverwriter(start, zone)
        : (date) => overwriteTime(date, start);
  }

  protected toLuxon(date: Date): DateTime {
    return DateTime.fromJSDate(date, { zone: this.zone });
  }

  abstract addFunc(base: Date, x: number): Date;
  public add(base: Date, x: number): Date {
    return this.addFunc(base, x * this.factor);
  }

  abstract diffFunc(later: Date, earlier: Date): number;
  public diff(later: Date, earlier: Date): number {
    return Math.floor(this.diffFunc(later, earlier) / this.factor);
  }

  abstract formatFunc(date: Date): string;
  public group(date: Date): string {
    if (this.factor > 1) {
      const window = this.window(date);
      return `${this.formatFunc(window.start)}|${this.formatFunc(window.end)}`;
    }
    return this.formatFunc(date);
  }

  private startOfUnit(date: Date): Date {
    let luxonDate = this.toLuxon(date);
    return this.setStartTime(luxonDate.startOf(this.unit).toJSDate()) ?? luxonDate.toJSDate();
  }

  private endOfUnit(date: Date): Date {
    let luxonDate = this.toLuxon(date);
    return luxonDate.endOf(this.unit).toJSDate();
  }

  public window(date: Date): TimeWindow {
    if (this.factor > 1 && this.start !== undefined) {
      const start = this.startOfUnit(new Date(this.start));
      const current = this.startOfUnit(date);
      const offset = this.diffFunc(current, start) % this.factor;
      return {
        start: this.addFunc(current, -offset),
        end: this.endOfUnit(this.addFunc(current, this.factor - offset - 1)),
      };
    }
    return {
      start: this.startOfUnit(date),
      end: this.endOfUnit(date),
    };
  }
}

class DayFuncs extends TimeFuncs {
  unit = 'day' as DateTimeUnit;
  addFunc = (base: Date, x: number): Date => this.toLuxon(base).plus({ days: x }).toJSDate();
  diffFunc = (later: Date, earlier: Date): number =>
    this.toLuxon(later).diff(this.toLuxon(earlier), 'days').days;
  formatFunc = (date: Date) => dayFormat(date, this.zone);
}

class WeekFuncs extends TimeFuncs {
  unit = 'week' as DateTimeUnit;
  addFunc = (base: Date, x: number): Date => this.toLuxon(base).plus({ weeks: x }).toJSDate();
  diffFunc = (later: Date, earlier: Date): number =>
    this.toLuxon(later).diff(this.toLuxon(earlier), 'weeks').weeks;
  formatFunc = (date: Date) => dayFormat(date, this.zone);
  public group(date: Date): string {
    const week = this.window(date);
    return `${dayFormat(week.start, this.zone)}|${dayFormat(week.end, this.zone)}`;
  }
}

class MonthFuncs extends TimeFuncs {
  unit = 'month' as DateTimeUnit;
  addFunc = (base: Date, x: number): Date => this.toLuxon(base).plus({ months: x }).toJSDate();
  diffFunc = (later: Date, earlier: Date): number =>
    this.toLuxon(later).diff(this.toLuxon(earlier), 'months').months;
  formatFunc = (date: Date) => this.toLuxon(date).toFormat('yyyy-MM');
}

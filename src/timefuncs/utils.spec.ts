import { DateTime, FixedOffsetZone, IANAZone, Settings } from 'luxon';
import {
  dayFormat,
  isBeforeStartDate,
  isNotAfterEndDate,
  isNotBeforeStartDate,
  overwriteTime,
  timezonelessDate,
  withTimeOf,
} from './utils';

const NY = 'America/New_York';
const BLN = 'Europe/Berlin';

describe('overwriteTime', () => {
  beforeEach(() => {
    Settings.defaultZone = BLN;
  });

  it('changes the time of the date', () => {
    const frequencyStart1 = '2021-03-01T10:00:00.000+01:00';
    const subStartDate = new Date('2021-03-26T12:10:00.000Z');
    const adjustedStartDate = overwriteTime(subStartDate, frequencyStart1);
    expect(adjustedStartDate).toEqual(new Date('2021-03-26T10:00:00.000+01:00'));
  });

  it('works in a different timezone', () => {
    Settings.defaultZone = NY;
    const frequencyStart2 = '2021-03-01T10:00:00.000+01:00';
    const subStartDate = new Date('2021-03-26T12:10:00.000Z');
    const adjustedStartDate = overwriteTime(subStartDate, frequencyStart2);
    expect(adjustedStartDate).toEqual(new Date('2021-03-26T10:00:00.000-04:00'));
  });
});

describe('isNotAfterEndDate', () => {
  it('works', () => {
    const endDate = new Date('2021-02-03T00:00:00.000Z');
    expect(isNotAfterEndDate(endDate, new Date('2021-02-02T15:12:16.123Z'))).toBeTruthy();
    expect(isNotAfterEndDate(undefined, new Date('2021-02-03T00:00:00.000Z'))).toBeTruthy();
    expect(isNotAfterEndDate(endDate, new Date('2021-02-03T09:15:16.123Z'))).toBeFalsy();
    expect(isNotAfterEndDate(endDate, new Date('2021-02-03T00:00:00.000Z'))).toBeFalsy();
  });
});

describe('isNotBeforeStartDate', () => {
  it('works', () => {
    const startDate = new Date('2021-02-03T00:00:00.000Z');
    expect(isNotBeforeStartDate(startDate, new Date('2021-02-02T15:12:16.123Z'))).toBeFalsy();
    expect(isNotBeforeStartDate(startDate, new Date('2021-02-03T09:15:16.123Z'))).toBeTruthy();
    expect(isNotBeforeStartDate(undefined, new Date('2021-02-03T09:15:16.123Z'))).toBeTruthy();
  });
});

describe('isBeforeStartDate', () => {
  it('works', () => {
    const effectiveStartDate = new Date('2021-02-03T00:00:00.000Z');
    expect(isBeforeStartDate(effectiveStartDate, new Date('2021-02-02T15:12:16.123Z'))).toBeTruthy();
    expect(isBeforeStartDate(effectiveStartDate, new Date('2021-02-03T09:15:16.123Z'))).toBeFalsy();
    expect(isBeforeStartDate(undefined, new Date('2021-02-03T09:15:16.123Z'))).toBeFalsy();
  });
});

describe('timezonelessDate', () => {
  beforeEach(() => {
    Settings.defaultZone = BLN;
  });

  it('works with UTC timestamp', () => {
    const input = '2021-03-01T10:00:00.000Z';
    const result = timezonelessDate(input);
    expect(result).toEqual(new Date('2021-03-01T10:00:00.000+01:00'));
  });

  it('works with UTC timestamp in NY timezone', () => {
    Settings.defaultZone = NY;
    const input = '2021-03-01T10:00:00.000Z';
    const result = timezonelessDate(input);
    expect(result).toEqual(new Date('2021-03-01T10:00:00.000-05:00'));
  });

  it('works with BLN timestamp in NY timezone', () => {
    Settings.defaultZone = NY;
    const input = '2021-03-01T10:00:00.000+01:00';
    const result = timezonelessDate(input);
    expect(result).toEqual(new Date('2021-03-01T10:00:00.000-05:00'));
  });

  it('works with NY timestamp in BLN timezone', () => {
    Settings.defaultZone = BLN;
    const input = '2021-03-01T10:00:00.000-05:00';
    const result = timezonelessDate(input);
    expect(result).toEqual(new Date('2021-03-01T10:00:00.000+01:00'));
  });
});

describe('explicit zone', () => {
  beforeEach(() => {
    Settings.defaultZone = BLN;
  });

  it('overwriteTime applies the time in the given zone', () => {
    const subStartDate = new Date('2021-03-26T12:10:00.000Z');
    const adjusted = overwriteTime(subStartDate, '2021-03-01T10:00:00.000+01:00', NY);
    expect(adjusted).toEqual(new Date('2021-03-26T10:00:00.000-04:00'));
  });

  it('overwriteTime takes the date in the given zone', () => {
    // 02:00 UTC on the 27th is still the 26th in New York
    const subStartDate = new Date('2021-03-27T02:00:00.000Z');
    const adjusted = overwriteTime(subStartDate, '2021-03-01T10:00:00.000+01:00', NY);
    expect(adjusted).toEqual(new Date('2021-03-26T10:00:00.000-04:00'));
  });

  it('timezonelessDate reads the local time in the given zone', () => {
    expect(timezonelessDate('2021-03-01T10:00:00.000Z', NY)).toEqual(
      new Date('2021-03-01T10:00:00.000-05:00')
    );
    expect(timezonelessDate('2021-03-01T10:00:00', 'UTC+2')).toEqual(new Date('2021-03-01T08:00:00.000Z'));
  });

  it('dayFormat formats the day in the given zone', () => {
    expect(dayFormat(new Date('2021-03-27T02:00:00.000Z'), NY)).toEqual('2021-03-26');
  });
});

describe('parsed time cache', () => {
  beforeEach(() => {
    Settings.defaultZone = BLN;
  });

  it('timezonelessDate returns a new Date each time', () => {
    const first = timezonelessDate('2021-03-01T10:00:00.000Z', NY);
    first.setFullYear(2000);
    expect(timezonelessDate('2021-03-01T10:00:00.000Z', NY)).toEqual(
      new Date('2021-03-01T10:00:00.000-05:00')
    );
  });

  it('caches each zone separately', () => {
    expect(timezonelessDate('2021-03-01T10:00:00', FixedOffsetZone.instance(120))).toEqual(
      new Date('2021-03-01T08:00:00.000Z')
    );
    expect(timezonelessDate('2021-03-01T10:00:00', FixedOffsetZone.instance(-120))).toEqual(
      new Date('2021-03-01T12:00:00.000Z')
    );
    expect(timezonelessDate('2021-03-01T10:00:00', IANAZone.create(NY))).toEqual(
      new Date('2021-03-01T10:00:00.000-05:00')
    );
  });
});

describe('withTimeOf', () => {
  it('sets the time like overwriteTime, in the zone of the DateTime', () => {
    // 02:00 UTC on the 27th is still the 26th in New York
    const date = DateTime.fromJSDate(new Date('2021-03-27T02:00:00.000Z'), { zone: NY });
    const result = withTimeOf(date, '2021-03-01T10:00:00.000+01:00');
    expect(result.toJSDate()).toEqual(new Date('2021-03-26T10:00:00.000-04:00'));
    expect(result.toJSDate()).toEqual(overwriteTime(date.toJSDate(), '2021-03-01T10:00:00.000+01:00', NY));
    expect(result.zone.name).toEqual(NY);
  });

  it('keeps the time of day across a DST change', () => {
    const date = DateTime.fromISO('2021-03-28T12:00:00', { zone: BLN });
    expect(withTimeOf(date, '2021-03-01T10:00:00.000+01:00').toJSDate()).toEqual(
      new Date('2021-03-28T10:00:00.000+02:00')
    );
  });
});

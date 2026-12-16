import { DateTime, Zone } from 'luxon';
import { participantZone } from './zone';

const offsetAt = (zone: Zone, iso: string) => DateTime.fromISO(iso, { zone }).offset;

describe('participantZone', () => {
  it('uses a valid IANA time zone', () => {
    const zone = participantZone({ timeZone: 'America/New_York', utcOffsetMinutes: 60 });
    expect(zone.name).toEqual('America/New_York');
  });

  it('falls back to the UTC offset without a valid time zone', () => {
    expect(offsetAt(participantZone({ timeZone: 'Not/AZone', utcOffsetMinutes: 60 }), '2021-07-01')).toEqual(
      60
    );
    expect(offsetAt(participantZone({ utcOffsetMinutes: -330 }), '2021-07-01')).toEqual(-330);
    expect(offsetAt(participantZone({ utcOffsetMinutes: 0 }), '2021-07-01')).toEqual(0);
  });

  it('falls back to UTC without preferences', () => {
    expect(participantZone({}).name).toEqual('UTC');
  });
});

import { DateTime, Zone } from 'luxon';
import { participantZone } from './zone';

const offsetAt = (zone: Zone, iso: string) => DateTime.fromISO(iso, { zone }).offset;

describe('participantZone', () => {
  it('uses a valid IANA time zone', () => {
    const zone = participantZone({ timeZone: 'America/New_York', utcOffset: '+01:00' });
    expect(zone.name).toEqual('America/New_York');
  });

  it('falls back to the UTC offset without a valid time zone', () => {
    expect(offsetAt(participantZone({ timeZone: 'Not/AZone', utcOffset: '+01:00' }), '2021-07-01')).toEqual(
      60
    );
    expect(offsetAt(participantZone({ utcOffset: '-05:30' }), '2021-07-01')).toEqual(-330);
    expect(offsetAt(participantZone({ utcOffset: 'Z' }), '2021-07-01')).toEqual(0);
  });

  it('falls back to UTC without preferences', () => {
    expect(participantZone({}).name).toEqual('UTC');
    expect(participantZone({ utcOffset: 'garbage' }).name).toEqual('UTC');
  });
});

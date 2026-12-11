import { getByodDevicesEnabling, getOfferedByodDevices, isByodDevice } from './byod';

describe('getOfferedByodDevices', () => {
  it('offers a BYOD device when one of its device types is configured', () => {
    expect(getOfferedByodDevices(['HealthConnect'])).toEqual(['GALAXY_WATCH']);
  });

  it('offers every BYOD device that shares a configured device type', () => {
    expect(getOfferedByodDevices(['GOOGLE_HEALTH'])).toEqual(['PIXEL_WATCH', 'FITBIT_DEVICE']);
  });

  it('offers a BYOD device once even if several of its device types are configured', () => {
    expect(getOfferedByodDevices(['GalaxyWatch6', 'HealthConnect'])).toEqual(['GALAXY_WATCH']);
  });

  it('ignores configured types no BYOD device enables', () => {
    expect(getOfferedByodDevices(['INTERNAL', 'OURA'])).toEqual(['OURA_RING']);
  });

  it('offers Dexcom but not Line Systems as a BYOD device', () => {
    expect(getOfferedByodDevices(['DEXCOM', 'LINE_SYSTEMS'])).toEqual(['DEXCOM_DEVICE']);
  });
});

describe('isByodDevice', () => {
  it('accepts BYOD device codes', () => {
    expect(isByodDevice('GALAXY_WATCH')).toBe(true);
  });

  it('rejects "none" and old answers that were device-type codes', () => {
    expect(isByodDevice('none')).toBe(false);
    expect(isByodDevice('OURA')).toBe(false);
  });
});

describe('getByodDevicesEnabling', () => {
  it('lists the one BYOD device that enables the type', () => {
    expect(getByodDevicesEnabling('HealthConnect')).toEqual(['GALAXY_WATCH']);
  });

  it('lists every BYOD device that enables the type', () => {
    expect(getByodDevicesEnabling('GOOGLE_HEALTH')).toEqual(['PIXEL_WATCH', 'FITBIT_DEVICE']);
  });

  it('lists nothing for active-recording devices', () => {
    expect(getByodDevicesEnabling('DOT')).toEqual([]);
  });

  it('lists nothing for Line Systems', () => {
    expect(getByodDevicesEnabling('LINE_SYSTEMS')).toEqual([]);
  });
});

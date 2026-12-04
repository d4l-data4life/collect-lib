import { getEnabledDeviceTypes, getGatingByodDevices, getOfferedByodDevices } from './byod';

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

  it('never offers device types no answer covers', () => {
    expect(getOfferedByodDevices(['INTERNAL', 'OURA'])).toEqual(['OURA_RING']);
  });

  it('offers Dexcom and Line Systems as BYOD devices', () => {
    expect(getOfferedByodDevices(['DEXCOM', 'LINE_SYSTEMS'])).toEqual([
      'DEXCOM_DEVICE',
      'LINE_SYSTEMS_DEVICE',
    ]);
  });
});

describe('getEnabledDeviceTypes', () => {
  it('enables every device type behind a selected BYOD device', () => {
    expect(getEnabledDeviceTypes(['GALAXY_WATCH'])).toEqual(['GalaxyWatch6', 'HealthConnect']);
  });

  it('lists a device type once when several answers enable it', () => {
    expect(getEnabledDeviceTypes(['PIXEL_WATCH', 'FITBIT_DEVICE'])).toEqual([
      'PixelWatch',
      'GOOGLE_HEALTH',
      'FITBIT',
    ]);
  });

  it('ignores answers that are not BYOD devices', () => {
    expect(getEnabledDeviceTypes(['none', 'OURA'])).toEqual([]);
  });
});

describe('getGatingByodDevices', () => {
  it('lists the one BYOD device that enables the type', () => {
    expect(getGatingByodDevices('HealthConnect')).toEqual(['GALAXY_WATCH']);
  });

  it('lists every BYOD device that enables the type', () => {
    expect(getGatingByodDevices('GOOGLE_HEALTH')).toEqual(['PIXEL_WATCH', 'FITBIT_DEVICE']);
  });

  it('lists nothing for active-recording devices', () => {
    expect(getGatingByodDevices('DOT')).toEqual([]);
  });
});

import { ProgramDeviceType } from '../types';

export type ByodDevice =
  | 'APPLE_WATCH'
  | 'GALAXY_WATCH'
  | 'PIXEL_WATCH'
  | 'FITBIT_DEVICE'
  | 'GARMIN_WATCH'
  | 'OURA_RING'
  | 'DEXCOM_DEVICE'
  | 'LINE_SYSTEMS_DEVICE';

export const DEVICE_TYPES_BY_BYOD_DEVICE: Record<ByodDevice, ProgramDeviceType[]> = {
  APPLE_WATCH: ['AppleHealth'],
  GALAXY_WATCH: ['GalaxyWatch6', 'HealthConnect'],
  PIXEL_WATCH: ['PixelWatch', 'GOOGLE_HEALTH'],
  FITBIT_DEVICE: ['FITBIT', 'GOOGLE_HEALTH'],
  GARMIN_WATCH: ['GARMIN'],
  OURA_RING: ['OURA'],
  DEXCOM_DEVICE: ['DEXCOM'],
  LINE_SYSTEMS_DEVICE: ['LINE_SYSTEMS'],
};

const BYOD_DEVICES = Object.keys(DEVICE_TYPES_BY_BYOD_DEVICE) as ByodDevice[];

export const isByodDevice = (value: string): value is ByodDevice =>
  (BYOD_DEVICES as string[]).includes(value);

export const getOfferedByodDevices = (configured: ProgramDeviceType[]): ByodDevice[] =>
  BYOD_DEVICES.filter((device) =>
    DEVICE_TYPES_BY_BYOD_DEVICE[device].some((type) => configured.includes(type))
  );

export const getByodDevicesEnabling = (type: string): ByodDevice[] =>
  BYOD_DEVICES.filter((device) => (DEVICE_TYPES_BY_BYOD_DEVICE[device] as string[]).includes(type));

export const getDeviceTypesEnabledBy = (answers: string[]): ProgramDeviceType[] => [
  ...new Set(answers.filter(isByodDevice).flatMap((device) => DEVICE_TYPES_BY_BYOD_DEVICE[device])),
];

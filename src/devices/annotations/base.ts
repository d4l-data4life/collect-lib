import { DEVICE_ANNOTATION, DEVICE_ANNOTATION_ITEM } from './types';

export const DEVICE_ANNOTATION_TIMESTAMP_SIZE = 6;
export const DEVICE_ANNOTATION_TIMESTAMP_UNIT = 'ms';
export const DEVICE_ANNOTATION_TIMESTAMP_NOTE = 'UNIX epoch';

export const DEVICE_ANNOTATION_ITEM_UNIX_TIMESTAMP: DEVICE_ANNOTATION_ITEM = {
  type: 'timestamp',
  size: DEVICE_ANNOTATION_TIMESTAMP_SIZE,
  format: 'unsignedInt',
  littleEndian: true,
  unit: DEVICE_ANNOTATION_TIMESTAMP_UNIT,
  note: DEVICE_ANNOTATION_TIMESTAMP_NOTE,
};

export const DEVICE_ANNOTATION_ITEM_UNIX_TIMESTAMP_INT64: DEVICE_ANNOTATION_ITEM = {
  type: 'timestamp',
  size: 8,
  format: 'signedInt',
  littleEndian: true,
  unit: 'ms',
};

export const DEVICE_ANNOTATION_ITEM_DATA_SOURCE: DEVICE_ANNOTATION_ITEM = {
  type: 'dataSource',
  size: 16,
  format: 'byte',
  littleEndian: true,
};

// Energy burned through activity only, without the resting (basal) burn.
export const DEVICE_ANNOTATION_ITEM_ACTIVE_CALORIES: DEVICE_ANNOTATION_ITEM = {
  type: 'activeCalories',
  size: 4,
  format: 'float32',
  littleEndian: true,
  unit: 'kcal',
};

// Energy burned (activity plus resting burn) as one value per completed day.
export const DEVICE_ANNOTATION_ITEM_DAILY_CALORIES_TOTAL: DEVICE_ANNOTATION_ITEM = {
  type: 'dailyCaloriesTotal',
  size: 4,
  format: 'float32',
  littleEndian: true,
  unit: 'kcal',
};

// Steps as one value per completed day.
export const DEVICE_ANNOTATION_ITEM_DAILY_STEPS_TOTAL: DEVICE_ANNOTATION_ITEM = {
  type: 'dailyStepsTotal',
  size: 4,
  format: 'unsignedInt',
  littleEndian: true,
};

// Resting heart rate in bpm. Provider-neutral: Apple Health and Google Health pair it with a
// data source (both merge several devices), Garmin stores it alone.
export const DEVICE_ANNOTATION_ITEM_RESTING_HEART_RATE: DEVICE_ANNOTATION_ITEM = {
  type: 'restingHeartRate',
  size: 1,
  format: 'unsignedInt',
  littleEndian: true,
  unit: 'bpm',
};

export const DEVICE_ANNOTATION_ITEM_ACCELERATION: DEVICE_ANNOTATION_ITEM = {
  type: 'acceleration',
  size: 12,
  format: 'float32',
  channels: 3,
  channelLabels: ['x', 'y', 'z'],
  littleEndian: true,
  unit: 'm/s²',
};

export const DEVICE_ANNOTATION_ITEM_ANGULAR_SPEED: DEVICE_ANNOTATION_ITEM = {
  type: 'angularSpeed',
  size: 12,
  format: 'float32',
  channels: 3,
  channelLabels: ['x', 'y', 'z'],
  littleEndian: true,
  unit: 'rad/s',
};

export const DEVICE_ANNOTATION_ITEM_MAGNETIC_FIELD: DEVICE_ANNOTATION_ITEM = {
  type: 'magneticField',
  size: 12,
  format: 'float32',
  channels: 3,
  channelLabels: ['x', 'y', 'z'],
  littleEndian: true,
  unit: 'µT',
};

export const DEVICE_ANNOTATION_ITEM_RSSI: DEVICE_ANNOTATION_ITEM = {
  type: 'rssi',
  size: 2,
  format: 'signedInt',
  channels: 1,
  littleEndian: true,
  unit: 'dBm',
};

export const DEVICE_ANNOTATION_ITEM_BEACON_ID: DEVICE_ANNOTATION_ITEM = {
  type: 'beaconId',
  size: 16,
  format: 'byte',
  channels: 1,
  littleEndian: true,
};

export const DEVICE_ANNOTATION_ITEM_DISTANCE: DEVICE_ANNOTATION_ITEM = {
  type: 'distance',
  size: 4,
  format: 'float32',
  channels: 1,
  littleEndian: true,
  unit: 'm',
};

export const DEVICE_ANNOTATION_ITEM_REMOTE_DISTANCE: DEVICE_ANNOTATION_ITEM = {
  type: 'remoteDistance',
  size: 4,
  format: 'float32',
  channels: 1,
  littleEndian: true,
  unit: 'm',
};

export const DEVICE_ANNOTATION_ITEM_EGVS: DEVICE_ANNOTATION_ITEM = {
  type: 'egvs',
  size: 2,
  format: 'signedInt',
  channels: 1,
  littleEndian: true,
  unit: 'mg/dL',
};

export const DEVICE_ANNOTATION_ITEM_HEART_RATE: DEVICE_ANNOTATION_ITEM = {
  type: 'heartRate',
  size: 1,
  format: 'unsignedInt',
  littleEndian: true,
  unit: 'bpm',
};

export const DEVICE_ANNOTATION_HEART_RATE: DEVICE_ANNOTATION = [DEVICE_ANNOTATION_ITEM_HEART_RATE];

// Skin temperature expressed as a deviation from the wearer's baseline (°C), not an
// absolute temperature. Generic on purpose: any source that reports a relative skin
// temperature can point at this (currently Oura's daily_readiness.temperature_deviation).
export const DEVICE_ANNOTATION_ITEM_SKIN_TEMPERATURE_DEVIATION: DEVICE_ANNOTATION_ITEM = {
  type: 'skinTemperatureDeviation',
  size: 4,
  format: 'float32',
  littleEndian: true,
  unit: '˚C',
  note: 'delta to baseline',
};

export const DEVICE_ANNOTATION_SKIN_TEMPERATURE_DEVIATION: DEVICE_ANNOTATION = [
  DEVICE_ANNOTATION_ITEM_SKIN_TEMPERATURE_DEVIATION,
];

// HRV as RMSSD (single channel). Its own type, so it is never mixed up with SDNN (Apple)
// or the legacy 4-channel Fitbit `hrv`.
export const DEVICE_ANNOTATION_ITEM_HRV_RMSSD: DEVICE_ANNOTATION_ITEM = {
  type: 'hrvRmssd',
  size: 4,
  format: 'float32',
  littleEndian: true,
  note: 'rmssd',
};

export const DEVICE_ANNOTATION_HRV_RMSSD: DEVICE_ANNOTATION = [DEVICE_ANNOTATION_ITEM_HRV_RMSSD];

// #region Interval signals
// Length of the observed interval in seconds, for interval signals whose intervals are not
// fixed-width (e.g. Google Health, Garmin epochs); the item's timestamp is the interval start.
export const DEVICE_ANNOTATION_ITEM_INTERVAL_DURATION: DEVICE_ANNOTATION_ITEM = {
  type: 'duration',
  size: 4,
  format: 'unsignedInt',
  littleEndian: true,
  unit: 's',
  note: 'length of the observed interval',
};

export const DEVICE_ANNOTATION_ITEM_INTERVAL_DISTANCE: DEVICE_ANNOTATION_ITEM = {
  type: 'distance',
  size: 4,
  format: 'float32',
  littleEndian: true,
  unit: 'm',
  note: 'distance covered in the interval',
};
// #endregion

// #region Steps
export const DEVICE_ANNOTATION_ITEM_STEPS: DEVICE_ANNOTATION_ITEM = {
  type: 'steps',
  size: 4,
  format: 'unsignedInt',
  littleEndian: true,
};
// #endregion

// #region Respiratory rate
export const DEVICE_ANNOTATION_ITEM_RESPIRATORY_RATE: DEVICE_ANNOTATION_ITEM = {
  type: 'respiratoryRate',
  size: 16,
  channels: 4,
  channelLabels: ['full', 'rem', 'light', 'deep'],
  format: 'float32',
  littleEndian: true,
  unit: 'bpm',
  note: '-1 means not enough data',
};

export const DEVICE_ANNOTATION_RESPIRATORY_RATE: DEVICE_ANNOTATION = [
  DEVICE_ANNOTATION_ITEM_RESPIRATORY_RATE,
];
// #endregion

// #region Sleep
/** Sleep levels as reported by the providers: `classic` levels or sleep `stages`. */
export type SleepLevelTypes =
  //classic
  | 'restless'
  | 'asleep'
  | 'awake'
  //stages
  | 'deep'
  | 'light'
  | 'rem'
  | 'wake';

/**
 * Encodes sleep level types to unsigned integers for buffer encoding. The codes originate from the
 * Fitbit API and are shared by every provider that reports sleep levels.
 * Stages use 0–3, classic levels use 10–12, so both can share the `sleepLevel` channel.
 */
export const SLEEP_LEVEL_MAP: { [key in SleepLevelTypes]: number } = {
  //stages
  wake: 0,
  rem: 1,
  light: 2,
  deep: 3,
  //classic
  awake: 10,
  restless: 11,
  asleep: 12,
};

export const DEVICE_ANNOTATION_ITEM_SLEEP_LEVEL: DEVICE_ANNOTATION_ITEM = {
  type: 'sleepLevel',
  size: 1,
  format: 'unsignedInt',
  littleEndian: true,
};

export const DEVICE_ANNOTATION_ITEM_SLEEP_LEVEL_DURATION: DEVICE_ANNOTATION_ITEM = {
  type: 'duration',
  size: 2,
  format: 'unsignedInt',
  littleEndian: true,
  unit: 's',
};

export const DEVICE_ANNOTATION_SLEEP: DEVICE_ANNOTATION = [
  DEVICE_ANNOTATION_ITEM_SLEEP_LEVEL,
  DEVICE_ANNOTATION_ITEM_SLEEP_LEVEL_DURATION,
];
// #endregion

// #region SpO2 (Oxygen Saturation)
export const DEVICE_ANNOTATION_ITEM_SPO2: DEVICE_ANNOTATION_ITEM = {
  type: 'spo2',
  size: 4,
  format: 'float32',
  littleEndian: true,
  unit: '%',
};

export const DEVICE_ANNOTATION_SPO2: DEVICE_ANNOTATION = [DEVICE_ANNOTATION_ITEM_SPO2];
// #endregion

// #region Stress
export const DEVICE_ANNOTATION_ITEM_STRESS: DEVICE_ANNOTATION_ITEM = {
  type: 'stress',
  size: 4,
  format: 'float32',
  littleEndian: true,
  unit: 'level',
};

export const DEVICE_ANNOTATION_STRESS: DEVICE_ANNOTATION = [DEVICE_ANNOTATION_ITEM_STRESS];
// #endregion

// #region Daily totals
export const DEVICE_ANNOTATION_ITEM_DAILY_STEPS: DEVICE_ANNOTATION_ITEM = {
  type: 'dailySteps',
  size: 4,
  format: 'signedInt',
  littleEndian: true,
};

export const DEVICE_ANNOTATION_ITEM_DAILY_DISTANCE: DEVICE_ANNOTATION_ITEM = {
  type: 'dailyDistance',
  size: 4,
  format: 'float32',
  littleEndian: true,
};

export const DEVICE_ANNOTATION_ITEM_DAILY_CALORIES: DEVICE_ANNOTATION_ITEM = {
  type: 'dailyCalories',
  size: 4,
  format: 'float32',
  littleEndian: true,
};

export const DEVICE_ANNOTATION_ITEM_DAILY_FLOORS: DEVICE_ANNOTATION_ITEM = {
  type: 'dailyFloors',
  size: 4,
  format: 'float32',
  littleEndian: true,
};
// #endregion

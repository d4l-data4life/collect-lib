import { DEVICE_SIGNAL_TYPE } from '../types';
import {
  DEVICE_ANNOTATION_HEART_RATE,
  DEVICE_ANNOTATION_HRV_RMSSD,
  DEVICE_ANNOTATION_ITEM_ACTIVE_CALORIES,
  DEVICE_ANNOTATION_ITEM_DAILY_CALORIES,
  DEVICE_ANNOTATION_ITEM_DAILY_DISTANCE,
  DEVICE_ANNOTATION_ITEM_DAILY_FLOORS,
  DEVICE_ANNOTATION_ITEM_DAILY_STEPS,
  DEVICE_ANNOTATION_ITEM_INTERVAL_DISTANCE,
  DEVICE_ANNOTATION_ITEM_INTERVAL_DURATION,
  DEVICE_ANNOTATION_ITEM_RESTING_HEART_RATE,
  DEVICE_ANNOTATION_ITEM_STEPS,
  DEVICE_ANNOTATION_RESPIRATORY_RATE,
  DEVICE_ANNOTATION_SKIN_TEMPERATURE_DEVIATION,
  DEVICE_ANNOTATION_SLEEP,
  DEVICE_ANNOTATION_SPO2,
  DEVICE_ANNOTATION_STRESS,
} from './base';
import { MENSTRUAL_CYCLE_ANNOTATION } from './menstrual';
import { DEVICE_ANNOTATION, DEVICE_ANNOTATION_ITEM } from './types';

export type GarminActivityTypeTypes =
  | 'sedentary'
  | 'walking'
  | 'running'
  | 'wheelchair_push'
  | 'generic'
  | 'sleep'
  | 'unknown';

export const GARMIN_ACTIVITY_TYPE_MAP: { [key in GarminActivityTypeTypes]: number } = {
  sedentary: 0,
  walking: 1,
  running: 2,
  wheelchair_push: 3,
  generic: 4,
  sleep: 5,
  unknown: 255,
};

export type GarminActivityLevelTypes = 'sedentary' | 'active' | 'highly_active';

export const GARMIN_ACTIVITY_LEVEL_MAP: { [key in GarminActivityLevelTypes]: number } = {
  sedentary: 0,
  active: 1,
  highly_active: 2,
};

// Body Battery: Garmin's 0-100 energy level, sampled alongside stress
// (stressDetails.timeOffsetBodyBatteryValues).
export const GARMIN_ANNOTATION_ITEM_BODY_BATTERY: DEVICE_ANNOTATION_ITEM = {
  type: 'bodyBattery',
  size: 1,
  format: 'unsignedInt',
  note: 'charge level 0-100',
};
export const GARMIN_BODY_BATTERY_ANNOTATION: DEVICE_ANNOTATION = [GARMIN_ANNOTATION_ITEM_BODY_BATTERY];

// Overall sleep score (0-100), one per sleep summary, anchored at wake.
export const GARMIN_ANNOTATION_ITEM_SLEEP_SCORE: DEVICE_ANNOTATION_ITEM = {
  type: 'sleepScore',
  size: 1,
  format: 'unsignedInt',
  note: 'overall sleep score 0-100',
};
export const GARMIN_SLEEP_SCORE_ANNOTATION: DEVICE_ANNOTATION = [GARMIN_ANNOTATION_ITEM_SLEEP_SCORE];

// VO2 max + fitness age from userMetrics summaries (per calendar day).
export const GARMIN_ANNOTATION_ITEM_VO2MAX: DEVICE_ANNOTATION_ITEM = {
  type: 'vo2max',
  size: 8,
  channels: 2,
  channelLabels: ['vo2max', 'fitnessAge'],
  format: 'float32',
  littleEndian: true,
  note: '-1 means not provided',
};
export const GARMIN_VO2MAX_ANNOTATION: DEVICE_ANNOTATION = [GARMIN_ANNOTATION_ITEM_VO2MAX];

// Body composition from bodyComps summaries (smart scale measurements).
export const GARMIN_ANNOTATION_ITEM_BODY_COMPOSITION: DEVICE_ANNOTATION_ITEM = {
  type: 'bodyComposition',
  size: 24,
  channels: 6,
  channelLabels: [
    'weightInGrams',
    'bodyMassIndex',
    'bodyFatInPercent',
    'muscleMassInGrams',
    'boneMassInGrams',
    'bodyWaterInPercent',
  ],
  format: 'float32',
  littleEndian: true,
  note: '-1 means not provided',
};
export const GARMIN_BODY_COMPOSITION_ANNOTATION: DEVICE_ANNOTATION = [
  GARMIN_ANNOTATION_ITEM_BODY_COMPOSITION,
];

// Blood pressure readings (manual or linked cuff).
export const GARMIN_ANNOTATION_ITEM_BLOOD_PRESSURE: DEVICE_ANNOTATION_ITEM = {
  type: 'bloodPressure',
  size: 6,
  channels: 3,
  channelLabels: ['systolic', 'diastolic', 'pulse'],
  format: 'signedInt',
  littleEndian: true,
  unit: 'mmHg / bpm',
  note: '-1 means not provided',
};
export const GARMIN_BLOOD_PRESSURE_ANNOTATION: DEVICE_ANNOTATION = [GARMIN_ANNOTATION_ITEM_BLOOD_PRESSURE];

// Activity epochs (/epochs): 15-minute windows. Garmin sends one record per activity type
// in a window (same start time), so the activity signal has one item per record, while
// steps, distance and active calories hold the sum over all records of a window.
export const GARMIN_ANNOTATION_ITEM_ACTIVITY_TYPE: DEVICE_ANNOTATION_ITEM = {
  type: 'activityType',
  size: 1,
  format: 'unsignedInt',
  note: '0=sedentary, 1=walking, 2=running, 3=wheelchair push, 4=generic, 5=sleep, 255=unknown (Garmin epoch activity type)',
};
export const GARMIN_ANNOTATION_ITEM_ACTIVITY_LEVEL: DEVICE_ANNOTATION_ITEM = {
  type: 'activityLevel',
  size: 1,
  format: 'unsignedInt',
  note: '0=sedentary, 1=active, 2=highly active (Garmin epoch intensity)',
};
export const GARMIN_ANNOTATION_ITEM_ACTIVITY_METS: DEVICE_ANNOTATION_ITEM = {
  type: 'averageMetabolicEquivalent',
  size: 4,
  format: 'float32',
  littleEndian: true,
  unit: 'MET',
  note: 'average METs over the active time of this activity type; 0 when Garmin sent none',
};
export const GARMIN_ANNOTATION_ITEM_ACTIVITY_ACTIVE_TIME: DEVICE_ANNOTATION_ITEM = {
  type: 'activeTime',
  size: 2,
  format: 'unsignedInt',
  littleEndian: true,
  unit: 's',
  note: 'seconds of the window spent in this activity type',
};
export const GARMIN_ACTIVITY_ANNOTATION: DEVICE_ANNOTATION = [
  GARMIN_ANNOTATION_ITEM_ACTIVITY_TYPE,
  GARMIN_ANNOTATION_ITEM_ACTIVITY_LEVEL,
  GARMIN_ANNOTATION_ITEM_ACTIVITY_METS,
  GARMIN_ANNOTATION_ITEM_ACTIVITY_ACTIVE_TIME,
  DEVICE_ANNOTATION_ITEM_INTERVAL_DURATION,
];
export const GARMIN_STEPS_ANNOTATION: DEVICE_ANNOTATION = [
  DEVICE_ANNOTATION_ITEM_STEPS,
  DEVICE_ANNOTATION_ITEM_INTERVAL_DURATION,
];
export const GARMIN_DISTANCE_ANNOTATION: DEVICE_ANNOTATION = [
  DEVICE_ANNOTATION_ITEM_INTERVAL_DISTANCE,
  DEVICE_ANNOTATION_ITEM_INTERVAL_DURATION,
];
// Epoch active kilocalories exclude the resting (BMR) burn.
export const GARMIN_ACTIVE_CALORIES_ANNOTATION: DEVICE_ANNOTATION = [
  DEVICE_ANNOTATION_ITEM_ACTIVE_CALORIES,
  DEVICE_ANNOTATION_ITEM_INTERVAL_DURATION,
];

// Garmin Health API metrics re-use the shared buffer encodings (base.ts) so a study can
// ingest Fitbit, Google Health, Oura and Garmin through the same FHIR pipeline.
// TODO: add body battery / VO2 max once dedicated DEVICE_SIGNAL_TYPEs exist for them.
export const GARMIN_SIGNAL_TYPE_ANNOTATIONS: {
  [key in DEVICE_SIGNAL_TYPE]?: DEVICE_ANNOTATION;
} = {
  heartRate: DEVICE_ANNOTATION_HEART_RATE,
  hrvRmssd: DEVICE_ANNOTATION_HRV_RMSSD,
  spo2: DEVICE_ANNOTATION_SPO2,
  sleep: DEVICE_ANNOTATION_SLEEP,
  // Running day total from /dailies, re-sent with every sync.
  dailySteps: [DEVICE_ANNOTATION_ITEM_DAILY_STEPS],
  // Running day total of activeKilocalories + bmrKilocalories, i.e. total burn.
  dailyCalories: [DEVICE_ANNOTATION_ITEM_DAILY_CALORIES],
  // Per 15-minute epoch from /epochs: the sum over all activity records of the window.
  steps: GARMIN_STEPS_ANNOTATION,
  distance: GARMIN_DISTANCE_ANNOTATION,
  activeCalories: GARMIN_ACTIVE_CALORIES_ANNOTATION,
  respiratoryRate: DEVICE_ANNOTATION_RESPIRATORY_RATE,
  skinTemperatureDeviation: DEVICE_ANNOTATION_SKIN_TEMPERATURE_DEVIATION,
  stress: DEVICE_ANNOTATION_STRESS,
  menstrualCycle: MENSTRUAL_CYCLE_ANNOTATION,
  // Daily floors climbed: cumulative day total from /dailies (same float32 encoding
  // as the Wear OS daily counter).
  dailyFloors: [DEVICE_ANNOTATION_ITEM_DAILY_FLOORS],
  dailyDistance: [DEVICE_ANNOTATION_ITEM_DAILY_DISTANCE],
  restingHeartRate: [DEVICE_ANNOTATION_ITEM_RESTING_HEART_RATE],
  bodyBattery: GARMIN_BODY_BATTERY_ANNOTATION,
  sleepScore: GARMIN_SLEEP_SCORE_ANNOTATION,
  vo2max: GARMIN_VO2MAX_ANNOTATION,
  bodyComposition: GARMIN_BODY_COMPOSITION_ANNOTATION,
  bloodPressure: GARMIN_BLOOD_PRESSURE_ANNOTATION,
  activity: GARMIN_ACTIVITY_ANNOTATION,
};

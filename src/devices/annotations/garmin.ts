import { DEVICE_SIGNAL_TYPE } from '../types';
import {
  DEVICE_ANNOTATION_HEART_RATE,
  DEVICE_ANNOTATION_HRV_RMSSD,
  DEVICE_ANNOTATION_ITEM_ACTIVE_CALORIES,
  DEVICE_ANNOTATION_ITEM_RESTING_HEART_RATE,
  DEVICE_ANNOTATION_SKIN_TEMPERATURE_DEVIATION,
} from './base';
import {
  FITBIT_ANNOTATION_ITEM_STEPS,
  FITBIT_BREATHING_RATE_ANNOTATION,
  FITBIT_SLEEP_ANNOTATION,
  FITBIT_SPO2_ANNOTATION,
} from './fitbit';
import {
  GOOGLE_HEALTH_ANNOTATION_ITEM_DISTANCE,
  GOOGLE_HEALTH_ANNOTATION_ITEM_DURATION,
} from './google-health';
import { MENSTRUAL_CYCLE_ANNOTATION } from './menstrual';
import { OURA_STRESS_ANNOTATION } from './oura';
import { DEVICE_ANNOTATION, DEVICE_ANNOTATION_ITEM } from './types';
import {
  BLE_CPMS_ANNOTATION_ITEM_DAILY_CALORIES,
  BLE_CPMS_ANNOTATION_ITEM_DAILY_DISTANCE,
  BLE_CPMS_ANNOTATION_ITEM_DAILY_FLOORS,
  BLE_CPMS_ANNOTATION_ITEM_DAILY_STEPS,
} from './wearOS3';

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
  GOOGLE_HEALTH_ANNOTATION_ITEM_DURATION,
];
export const GARMIN_STEPS_ANNOTATION: DEVICE_ANNOTATION = [
  FITBIT_ANNOTATION_ITEM_STEPS,
  GOOGLE_HEALTH_ANNOTATION_ITEM_DURATION,
];
export const GARMIN_DISTANCE_ANNOTATION: DEVICE_ANNOTATION = [
  GOOGLE_HEALTH_ANNOTATION_ITEM_DISTANCE,
  GOOGLE_HEALTH_ANNOTATION_ITEM_DURATION,
];
// Epoch active kilocalories exclude the resting (BMR) burn.
export const GARMIN_ACTIVE_CALORIES_ANNOTATION: DEVICE_ANNOTATION = [
  DEVICE_ANNOTATION_ITEM_ACTIVE_CALORIES,
  GOOGLE_HEALTH_ANNOTATION_ITEM_DURATION,
];

// Garmin Health API metrics re-use the shared Fitbit buffer encodings so a study can
// ingest Fitbit, Google Health, Oura and Garmin through the same FHIR pipeline.
// TODO: add body battery / VO2 max once dedicated DEVICE_SIGNAL_TYPEs exist for them.
export const GARMIN_SIGNAL_TYPE_ANNOTATIONS: {
  [key in DEVICE_SIGNAL_TYPE]?: DEVICE_ANNOTATION;
} = {
  heartRate: DEVICE_ANNOTATION_HEART_RATE,
  hrvRmssd: DEVICE_ANNOTATION_HRV_RMSSD,
  spo2: FITBIT_SPO2_ANNOTATION,
  sleep: FITBIT_SLEEP_ANNOTATION,
  // Running day total from /dailies, re-sent with every sync.
  dailySteps: [BLE_CPMS_ANNOTATION_ITEM_DAILY_STEPS],
  // Running day total of activeKilocalories + bmrKilocalories, i.e. total burn.
  dailyCalories: [BLE_CPMS_ANNOTATION_ITEM_DAILY_CALORIES],
  // Per 15-minute epoch from /epochs: the sum over all activity records of the window.
  steps: GARMIN_STEPS_ANNOTATION,
  distance: GARMIN_DISTANCE_ANNOTATION,
  activeCalories: GARMIN_ACTIVE_CALORIES_ANNOTATION,
  respiratoryRate: FITBIT_BREATHING_RATE_ANNOTATION,
  skinTemperatureDeviation: DEVICE_ANNOTATION_SKIN_TEMPERATURE_DEVIATION,
  stress: OURA_STRESS_ANNOTATION,
  menstrualCycle: MENSTRUAL_CYCLE_ANNOTATION,
  // Daily floors climbed: cumulative day total from /dailies (same float32 encoding
  // as the Wear OS daily counter).
  dailyFloors: [BLE_CPMS_ANNOTATION_ITEM_DAILY_FLOORS],
  dailyDistance: [BLE_CPMS_ANNOTATION_ITEM_DAILY_DISTANCE],
  restingHeartRate: [DEVICE_ANNOTATION_ITEM_RESTING_HEART_RATE],
  bodyBattery: GARMIN_BODY_BATTERY_ANNOTATION,
  sleepScore: GARMIN_SLEEP_SCORE_ANNOTATION,
  vo2max: GARMIN_VO2MAX_ANNOTATION,
  bodyComposition: GARMIN_BODY_COMPOSITION_ANNOTATION,
  bloodPressure: GARMIN_BLOOD_PRESSURE_ANNOTATION,
  activity: GARMIN_ACTIVITY_ANNOTATION,
};

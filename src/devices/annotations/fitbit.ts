import { DEVICE_SIGNAL_TYPE } from '../types';
import {
  DEVICE_ANNOTATION_HEART_RATE,
  DEVICE_ANNOTATION_ITEM_STEPS,
  DEVICE_ANNOTATION_RESPIRATORY_RATE,
  DEVICE_ANNOTATION_SLEEP,
  DEVICE_ANNOTATION_SPO2,
} from './base';
import { DEVICE_ANNOTATION, DEVICE_ANNOTATION_ITEM } from './types';

// #region Calories
export const FITBIT_ANNOTATION_ITEM_CALORIES: DEVICE_ANNOTATION_ITEM = {
  type: 'calories',
  size: 4,
  format: 'float32',
  littleEndian: true,
};

export const FITBIT_CALORIES_ANNOTATION: DEVICE_ANNOTATION = [FITBIT_ANNOTATION_ITEM_CALORIES];
// #endregion

// #region Steps
export const FITBIT_STEPS_ANNOTATION: DEVICE_ANNOTATION = [DEVICE_ANNOTATION_ITEM_STEPS];
// #endregion

// #region Heart Rate Variability
export const FITBIT_ANNOTATION_ITEM_HEART_RATE_VARIABILITY: DEVICE_ANNOTATION_ITEM = {
  type: 'hrv',
  size: 16,
  channels: 4,
  channelLabels: ['rmssd', 'coverage', 'hf', 'lf'],
  format: 'float32',
  littleEndian: true,
};

export const FITBIT_HEART_RATE_VARIABILITY_ANNOTATION: DEVICE_ANNOTATION = [
  FITBIT_ANNOTATION_ITEM_HEART_RATE_VARIABILITY,
];
// #endregion

// #region Skin Temperature
export const FITBIT_ANNOTATION_ITEM_SKIN_TEMPERATURE: DEVICE_ANNOTATION_ITEM = {
  type: 'skinTemperature',
  size: 4,
  format: 'float32',
  littleEndian: true,
  unit: '˚C',
  note: 'delta to baseline',
};

export const FITBIT_SKIN_TEMPERATURE_ANNOTATION: DEVICE_ANNOTATION = [
  FITBIT_ANNOTATION_ITEM_SKIN_TEMPERATURE,
];
// #endregion

export const FITBIT_SIGNAL_TYPE_ANNOTATIONS: { [key in DEVICE_SIGNAL_TYPE]?: DEVICE_ANNOTATION } = {
  calories: FITBIT_CALORIES_ANNOTATION,
  steps: FITBIT_STEPS_ANNOTATION,
  heartRate: DEVICE_ANNOTATION_HEART_RATE,
  hrv: FITBIT_HEART_RATE_VARIABILITY_ANNOTATION,
  respiratoryRate: DEVICE_ANNOTATION_RESPIRATORY_RATE,
  skinTemperature: FITBIT_SKIN_TEMPERATURE_ANNOTATION,
  sleep: DEVICE_ANNOTATION_SLEEP,
  spo2: DEVICE_ANNOTATION_SPO2,
};

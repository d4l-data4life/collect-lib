import { DEVICE_SIGNAL_TYPE } from '../types';
import { DEVICE_ANNOTATION_HEART_RATE } from './base';
import { DEVICE_ANNOTATION, DEVICE_ANNOTATION_ITEM } from './types';
import { DEVICE_D4L_COMPANION_ANNOTATION_ITEM_TIMESTAMP } from './wearOS3';

// #region ECG
// The H10 streams ECG over the Polar Measurement Data (PMD) service at 130 Hz, 14 bit.
// The strap cannot store ECG, so it only exists while the phone is connected and streaming.
// Spec: https://github.com/polarofficial/polar-ble-sdk/tree/master/technical_documentation
export const POLAR_H10_ANNOTATION_ITEM_ECG: DEVICE_ANNOTATION_ITEM = {
  type: 'ecg',
  size: 4,
  format: 'signedInt',
  littleEndian: true,
  unit: 'µV',
};

// One row per ECG sample. The timestamp is the sample's own time in unix ms: the strap clock spaces the
// samples and the phone clock anchors the stream, since the strap clock resets with its battery.
// Same timestamp item as the Wear OS companion ECG, but the value is the strap's integer µV, not float32.
export const POLAR_H10_ECG_ANNOTATION: DEVICE_ANNOTATION = [
  DEVICE_D4L_COMPANION_ANNOTATION_ITEM_TIMESTAMP,
  POLAR_H10_ANNOTATION_ITEM_ECG,
];
// #endregion

export const POLAR_H10_SIGNAL_TYPE_ANNOTATIONS: { [key in DEVICE_SIGNAL_TYPE]?: DEVICE_ANNOTATION } = {
  heartRate: DEVICE_ANNOTATION_HEART_RATE,
  ecg: POLAR_H10_ECG_ANNOTATION,
};

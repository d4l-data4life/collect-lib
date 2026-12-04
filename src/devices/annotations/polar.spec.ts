import { DEVICE_ANNOTATION_HEARTRATE } from './base';
import { POLAR_H10_ECG_ANNOTATION, POLAR_H10_SIGNAL_TYPE_ANNOTATIONS } from './polar';

describe('POLAR_H10_ECG_ANNOTATION', () => {
  it('encodes each ECG sample as an int64 unix ms timestamp and an int32 µV value', () => {
    // Arrange
    const annotation = POLAR_H10_ECG_ANNOTATION;

    // Act
    const items = annotation.map(({ type, size, format, littleEndian, unit }) => ({
      type,
      size,
      format,
      littleEndian,
      unit,
    }));

    // Assert
    expect(items).toEqual([
      { type: 'timestamp', size: 8, format: 'signedInt', littleEndian: true, unit: 'ms' },
      { type: 'ecg', size: 4, format: 'signedInt', littleEndian: true, unit: 'µV' },
    ]);
  });
});

describe('POLAR_H10_SIGNAL_TYPE_ANNOTATIONS', () => {
  it('maps the H10 signal types to their annotations', () => {
    // Arrange
    const annotations = POLAR_H10_SIGNAL_TYPE_ANNOTATIONS;

    // Act
    const signalTypes = Object.keys(annotations);

    // Assert
    expect(signalTypes).toEqual(['heartRate', 'ecg']);
    expect(annotations.heartRate).toBe(DEVICE_ANNOTATION_HEARTRATE);
    expect(annotations.ecg).toBe(POLAR_H10_ECG_ANNOTATION);
  });
});

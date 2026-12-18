import { PSMSIBIAnnotation } from './wearOS3';

describe('PSMSIBIAnnotation', () => {
  it('encodes rows as int64 timestamp, int16 IBI and int16 status in 12 bytes', () => {
    // Arrange
    const annotation = PSMSIBIAnnotation;

    // Act
    const layout = annotation.map(({ type, size, format, littleEndian }) => ({
      type,
      size,
      format,
      littleEndian,
    }));

    // Assert
    expect(layout).toEqual([
      { type: 'timestamp', size: 8, format: 'signedInt', littleEndian: true },
      { type: 'samsungSdkInterbeatInterval', size: 2, format: 'signedInt', littleEndian: true },
      { type: 'samsungSdkIbiStatus', size: 2, format: 'signedInt', littleEndian: true },
    ]);
  });
});

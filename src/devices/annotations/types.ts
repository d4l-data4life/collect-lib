export type DEVICE_ANNOTATION_DATA_TYPE =
  | 'header'
  | 'flag'
  | 'any'
  | 'timestamp'
  | 'heartRate'
  | 'eulerAngles'
  | 'acceleration'
  | 'freeAcceleration'
  | 'angularSpeed'
  | 'angularVelocity'
  | 'magneticField'
  | 'distance'
  | 'remoteDistance'
  | 'rssi'
  | 'beaconId'
  | 'caloriesTotal'
  | 'distanceTotal'
  | 'speed'
  | 'motionCadence'
  | 'floorsTotal'
  | 'absoluteElevation'
  | 'positiveElevationTotal'
  | 'negativeElevationTotal'
  | 'minSpeed'
  | 'maxSpeed'
  | 'averageSpeed'
  | 'minMotionCadence'
  | 'maxMotionCadence'
  | 'averageMotionCadence'
  | 'vo2max'
  | 'stepsTotal'
  | 'runningStepsTotal'
  | 'dailySteps'
  | 'dailyDistance'
  | 'dailyCalories'
  | 'dailyFloors'
  | 'dailyElevationGain'
  | 'activityDetection'
  | 'egvs'
  | 'ecg'
  | 'spo2'
  | 'samsungSdkHeartRate'
  | 'interbeatInterval'
  | 'ppgGreen'
  | 'ppgRed'
  | 'ppgInfrared'
  | 'samsungSdkAcceleration'
  | 'samsungSdkInterbeatInterval'
  | 'samsungSdkIbiStatus'
  // Fitbit types
  | DEVICE_ANNOTATION_DATA_TYPE_FITBIT
  // Google Health types
  | DEVICE_ANNOTATION_DATA_TYPE_GOOGLE_HEALTH
  // Apple Health types
  | DEVICE_ANNOTATION_DATA_TYPE_APPLE
  // Oura types
  | DEVICE_ANNOTATION_DATA_TYPE_OURA
  // Garmin types
  | DEVICE_ANNOTATION_DATA_TYPE_GARMIN
  // Health Connect types
  | DEVICE_ANNOTATION_DATA_TYPE_HEALTH_CONNECT
  // Line Systems (Line Portal) types
  | DEVICE_ANNOTATION_DATA_TYPE_LINE_SYSTEMS
  // Platform-neutral, not yet used by a provider (see menstrual.ts)
  | 'menstrualFlow'
  // Common types for SDK sources
  | 'dataSource'

  // // Special case for Fitbit, Apple health & Health Connect -> we configure sleep but it then actually uses (sleepLevel for fitbit, sleepState for Apple health, sleepStage for Health Connect) and duration
  // | 'sleep'

  // unused for now but essential not to break the PAMS service compatibility
  | 'normalWalkingEnergyExpenditure'
  | 'normalWalkingEnergyExpenditurePerHour'
  | 'intensityEnergyExpenditure'
  | 'intensityEnergyExpenditurePerHour'
  | 'totalEnergyExpenditurePerHour'
  | 'fatBurned'
  | 'fatBurnedPerHour'
  | 'metabolicEquivalent'
  | 'minimumMetabolicEquivalent'
  | 'maximumMetabolicEquivalent'
  | 'averageMetabolicEquivalent'
  | 'durationOfNormalWalkingEpisodes'
  | 'durationOfIntensityWalkingEpisodes';

// // Special cases for Internal -> we configure which devices
// | 'internal_gyroscope'
// | 'internal_accelerometer'
// | 'internal_magnetometer'
// | 'internal_beacon_sensing';

export type DEVICE_ANNOTATION_DATA_TYPE_FITBIT =
  | 'heartRate'
  | 'hrv'
  | 'respiratoryRate'
  | 'skinTemperature'
  | 'spo2'
  | 'steps'
  | 'calories'
  // Sleep (sleepLevel + shared duration channel)
  | 'sleepLevel'
  | 'duration';

export type DEVICE_ANNOTATION_DATA_TYPE_APPLE =
  // Quantity & activity
  | 'steps'
  | 'activeCalories'
  | 'distance'
  | 'heartRate'
  | 'restingHeartRate'
  | 'hrvSdnn'
  | 'respiratoryRate'
  | 'spo2'
  | 'skinTemperature'
  | 'workout'
  | 'stoodDuringHour'
  | 'activitySummary'
  // Sleep (sleepState + shared duration channel)
  | 'sleepState'
  | 'duration'
  // Reproductive health
  | 'menstrualCycle'
  | 'contraceptiveType'
  | 'pregnancyState'
  | 'lactationState';

export type DEVICE_ANNOTATION_DATA_TYPE_GOOGLE_HEALTH =
  // Fitbit-era signals
  | 'activeCalories'
  | 'steps'
  | 'heartRate'
  | 'hrvRmssd'
  | 'respiratoryRate'
  | 'skinTemperatureDeviation'
  | 'sleepLevel'
  | 'duration'
  | 'spo2'
  // Daily / interval signals
  | 'restingHeartRate'
  | 'distance'
  | 'floors'
  | 'elevationGain'
  | 'heartRateZone'
  | 'activeZoneMinutes'
  | 'activityLevel'
  | 'vo2max';

export type DEVICE_ANNOTATION_DATA_TYPE_OURA =
  // Vitals
  | 'heartRate'
  | 'hrvRmssd'
  | 'spo2'
  | 'respiratoryRate'
  | 'skinTemperatureDeviation'
  | 'stress'
  | 'cardiovascularAge'
  // Sleep (sleepLevel + shared duration channel)
  | 'sleepLevel'
  | 'duration'
  // Activity
  | 'activityLevel'
  | 'workout'
  | 'dailyStepsTotal'
  | 'dailyCaloriesTotal'
  // Other
  | 'tag'
  | 'batteryLevel';

export type DEVICE_ANNOTATION_DATA_TYPE_GARMIN =
  // Vitals
  | 'heartRate'
  | 'restingHeartRate'
  | 'hrvRmssd'
  | 'spo2'
  | 'respiratoryRate'
  | 'skinTemperatureDeviation'
  | 'stress'
  | 'bodyBattery'
  | 'vo2max'
  // Sleep (sleepLevel + shared duration channel)
  | 'sleepLevel'
  | 'duration'
  | 'sleepScore'
  // Daily totals (/dailies)
  | 'dailySteps'
  | 'dailyDistance'
  | 'dailyCalories'
  | 'dailyFloors'
  // 15-minute epochs (/epochs)
  | 'steps'
  | 'distance'
  | 'activeCalories'
  | 'activityType'
  | 'activityLevel'
  | 'averageMetabolicEquivalent'
  | 'activeTime'
  // Measurements and cycle
  | 'bodyComposition'
  | 'bloodPressure'
  | 'menstrualCycle';

export type DEVICE_ANNOTATION_DATA_TYPE_HEALTH_CONNECT =
  | 'steps'
  | 'speed'
  | 'power'
  | 'spo2'
  | 'vo2max'
  | 'vo2maxMeasurementMethod'
  | 'exerciseType'
  // Sleep (sleepStage + shared duration channel)
  | 'sleepStage'
  | 'duration';

export type DEVICE_ANNOTATION_DATA_TYPE_LINE_SYSTEMS =
  | 'cgm'
  | 'bgm'
  | 'bgmSubType'
  | 'bolus'
  | 'basal'
  | 'basalState'
  | 'insulinOrigin'
  | 'deviceEventType'
  | 'deviceEventSource';

export type DEVICE_ANNOTATION_DATA_FORMAT =
  | 'bitmask'
  | 'boolean'
  | 'unsignedInt'
  | 'signedInt'
  | 'signedBigInt'
  | 'float32'
  | 'float64'
  | 'byte';

export type DEVICE_ANNOTATION = DEVICE_ANNOTATION_ITEM[];

export interface DEVICE_ANNOTATION_ITEM {
  type: DEVICE_ANNOTATION_DATA_TYPE;
  size: number;
  format: DEVICE_ANNOTATION_DATA_FORMAT;
  channels?: number;
  channelLabels?: string[];
  littleEndian?: boolean;
  unit?: string;
  note?: string;
}

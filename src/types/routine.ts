import { RecursiveKeyOf, TranslatedString } from '.';
import { DEVICE_MOVELLA_PAYLOAD_MODES } from '../devices';
import { TaskFrequency } from './survey';

export type RoutineTimes = { [key: string]: Date | null };

// ### Routine
// Properties | Required | Type | Description
export type Routine = {
  // name | true | string | Primary identifier. Assumption: survey and routine names are collectively unique
  name: string;
  // programName | true | string | The name of the program the routine belongs to
  programName: string;
  // frequency | true | [TaskFrequency](#TaskFrequency) | Defines in which frequency the questionnaire occurs
  frequency: TaskFrequency;
  // content | true | [RoutineContent](#RoutineContent) | Defines the texts, images and icons that need to be displayed for the routine
  content: RoutineContent;
  // devices | true | string[] | Lists the devices used in the routine
  devices: ProgramDevice[];
  // duration | ISO 8601 duration String | Defines the duration of the routine
  duration?: string;
  // publishedAt | false | ISO 8601 date with timezone | Date the routine was published.
  publishedAt?: string; // go:time
  // withheld | true | boolean | If true, the routine will not be published yet
  withheld: boolean;
};

// #### ProgramDevice
// Properties | Required | Type | Description
export type ProgramDevice = {
  // type | true | [ProgramDeviceType](#ProgramDeviceType) | Device identifier
  type: ProgramDeviceType;
  // dataTypes | true | [ProgramDevicesDataType](#ProgramDevicesDataType)[] | List of data types to collect
  dataTypes: ProgramDevicesDataType[];
  // labels | false | {name, [language]: text}[] | Names the devices when several of this Bluetooth device type are used, e.g. several DOT sensors
  labels?: ProgramDevicesLabel[];
  // outputRate | false | number | Sampling rate in hz
  outputRate?: number;
  // sensorDelay | false | number | Sensor delay as per Android constants https://developer.android.com/reference/android/hardware/SensorManager#SENSOR_DELAY_FASTEST
  sensorDelay?: number; // go:int
  // streamingMode | false | string | Device specific streaming mode to use for data types
  streamingMode?: DEVICE_MOVELLA_PAYLOAD_MODES;
  // clientID | false | string | ClientID required to request data via API
  clientID?: string;
  // clientTarget | false | `prod`/`sandbox` | Identifier which URL set to use for API communication. Defaults to prod if unset
  clientTarget?: ProgramClientTarget;
};

// #### ProgramDeviceType
// Type | Description
export type ProgramDeviceType =
  // EstimoteUWB | Estimote UWB beacon (Bluetooth)
  | 'EstimoteUWB'
  // DEXCOM | Dexcom continuous glucose monitor (API)
  | 'DEXCOM'
  // DOT | Movella DOT motion sensor (Bluetooth)
  | 'DOT'
  // H10 | Polar H10 chest strap (Bluetooth)
  | 'H10'
  // OH1 | Polar OH1 optical heart rate sensor (Bluetooth)
  | 'OH1'
  // INTERNAL | Sensors of the phone
  | 'INTERNAL'
  // FITBIT | Fitbit (API)
  | 'FITBIT'
  // GOOGLE_HEALTH | Google Health (API)
  | 'GOOGLE_HEALTH'
  // OURA | Oura ring (API)
  | 'OURA'
  // GARMIN | Garmin (API)
  | 'GARMIN'
  // LINE_SYSTEMS | Line Systems glucose and insulin data (API)
  | 'LINE_SYSTEMS'
  // GalaxyWatch6 | Samsung Galaxy Watch (Wear OS companion app)
  | 'GalaxyWatch6'
  // PixelWatch | Google Pixel Watch (Wear OS companion app)
  | 'PixelWatch'
  // AppleHealth | Apple Health on the phone (SDK)
  | 'AppleHealth'
  // HealthConnect | Health Connect on the phone (SDK)
  | 'HealthConnect';

// #### ProgramDevicesDataType
// Data types and the [ProgramDeviceType](#ProgramDeviceType)s that collect them.
// Type | Devices
export type ProgramDevicesDataType =
  // distance | EstimoteUWB, GOOGLE_HEALTH, AppleHealth
  | 'distance'
  // rssi | EstimoteUWB
  | 'rssi'
  // eulerAngles | DOT
  | 'eulerAngles'
  // freeAcceleration | DOT
  | 'freeAcceleration'
  // angularVelocity | DOT
  | 'angularVelocity'
  // heartRate | H10, OH1, GalaxyWatch6, PixelWatch, FITBIT, GOOGLE_HEALTH, OURA, GARMIN, AppleHealth
  | 'heartRate'
  // restingHeartRate | GOOGLE_HEALTH, GARMIN, AppleHealth
  | 'restingHeartRate'
  // hrv | FITBIT
  | 'hrv'
  // hrvRmssd | GOOGLE_HEALTH, OURA, GARMIN
  | 'hrvRmssd'
  // hrvSdnn | AppleHealth
  | 'hrvSdnn'
  // internal_gyroscope | INTERNAL
  | 'internal_gyroscope'
  // internal_accelerometer | INTERNAL
  | 'internal_accelerometer'
  // internal_magnetometer | INTERNAL
  | 'internal_magnetometer'
  // internal_beacon_sensing | INTERNAL
  | 'internal_beacon_sensing'
  // acceleration | DOT, GalaxyWatch6, PixelWatch
  | 'acceleration'
  // angularSpeed | GalaxyWatch6, PixelWatch
  | 'angularSpeed'
  // magneticField | GalaxyWatch6, PixelWatch
  | 'magneticField'
  // stepsTotal | GalaxyWatch6, PixelWatch
  | 'stepsTotal'
  // caloriesTotal | GalaxyWatch6, PixelWatch
  | 'caloriesTotal'
  // distanceTotal | GalaxyWatch6, PixelWatch
  | 'distanceTotal'
  // floorsTotal | GalaxyWatch6, PixelWatch
  | 'floorsTotal'
  // absoluteElevation | GalaxyWatch6, PixelWatch
  | 'absoluteElevation'
  // positiveElevationTotal | GalaxyWatch6, PixelWatch
  | 'positiveElevationTotal'
  // negativeElevationTotal | GalaxyWatch6, PixelWatch
  | 'negativeElevationTotal'
  // minSpeed | GalaxyWatch6, PixelWatch
  | 'minSpeed'
  // maxSpeed | GalaxyWatch6, PixelWatch
  | 'maxSpeed'
  // averageSpeed | GalaxyWatch6, PixelWatch
  | 'averageSpeed'
  // speed | GalaxyWatch6, PixelWatch, HealthConnect
  | 'speed'
  // power | HealthConnect
  | 'power'
  // vo2max | GalaxyWatch6, PixelWatch, GOOGLE_HEALTH, GARMIN, HealthConnect
  | 'vo2max'
  // motionCadence | GalaxyWatch6, PixelWatch
  | 'motionCadence'
  // minMotionCadence | GalaxyWatch6, PixelWatch
  | 'minMotionCadence'
  // maxMotionCadence | GalaxyWatch6, PixelWatch
  | 'maxMotionCadence'
  // averageMotionCadence | GalaxyWatch6, PixelWatch
  | 'averageMotionCadence'
  // dailySteps | GARMIN, GalaxyWatch6, PixelWatch
  | 'dailySteps'
  // dailyStepsTotal | OURA
  | 'dailyStepsTotal'
  // dailyDistance | GARMIN, GalaxyWatch6, PixelWatch
  | 'dailyDistance'
  // dailyCalories | GARMIN, GalaxyWatch6, PixelWatch
  | 'dailyCalories'
  // dailyFloors | GARMIN, GalaxyWatch6, PixelWatch
  | 'dailyFloors'
  // activityDetection | GalaxyWatch6, PixelWatch
  | 'activityDetection'
  // egvs | DEXCOM
  | 'egvs'
  // samsungSdkHeartRate | GalaxyWatch6
  | 'samsungSdkHeartRate'
  // interbeatInterval | GalaxyWatch6
  | 'interbeatInterval'
  // skinTemperature | FITBIT, GalaxyWatch6, AppleHealth
  | 'skinTemperature'
  // skinTemperatureDeviation | GOOGLE_HEALTH, OURA, GARMIN
  | 'skinTemperatureDeviation'
  // ppgGreen | GalaxyWatch6
  | 'ppgGreen'
  // ppgRed | GalaxyWatch6
  | 'ppgRed'
  // ppgInfrared | GalaxyWatch6
  | 'ppgInfrared'
  // samsungSdkAcceleration | GalaxyWatch6
  | 'samsungSdkAcceleration'
  // samsungSdkInterbeatInterval | GalaxyWatch6
  | 'samsungSdkInterbeatInterval'
  // ecg | GalaxyWatch6
  | 'ecg'
  // spo2 | GalaxyWatch6, FITBIT, GOOGLE_HEALTH, OURA, GARMIN, AppleHealth, HealthConnect
  | 'spo2'
  // steps | FITBIT, GOOGLE_HEALTH, AppleHealth, HealthConnect
  | 'steps'
  // calories | FITBIT
  | 'calories'
  // sleep | FITBIT, GOOGLE_HEALTH, OURA, GARMIN, HealthConnect
  | 'sleep'
  // respiratoryRate | FITBIT, GOOGLE_HEALTH, OURA, GARMIN, AppleHealth
  | 'respiratoryRate'
  // activeCalories | GOOGLE_HEALTH, AppleHealth
  | 'activeCalories'
  // dailyCaloriesTotal | OURA
  | 'dailyCaloriesTotal'
  // sleepAnalysis | AppleHealth
  | 'sleepAnalysis'
  // stress | OURA, GARMIN
  | 'stress'
  // workout | OURA, AppleHealth
  | 'workout'
  // standHours | AppleHealth
  | 'standHours'
  // activitySummary | AppleHealth
  | 'activitySummary'
  // contraceptive | AppleHealth
  | 'contraceptive'
  // pregnancy | AppleHealth
  | 'pregnancy'
  // lactation | AppleHealth
  | 'lactation'
  // tag | OURA
  | 'tag'
  // cardiovascularAge | OURA
  | 'cardiovascularAge'
  // activity | GOOGLE_HEALTH, OURA, GARMIN
  | 'activity'
  // activeZoneMinutes | GOOGLE_HEALTH
  | 'activeZoneMinutes'
  // floors | GOOGLE_HEALTH
  | 'floors'
  // elevationGain | GOOGLE_HEALTH
  | 'elevationGain'
  // menstrualCycle | GARMIN, AppleHealth
  | 'menstrualCycle'
  // bodyBattery | GARMIN
  | 'bodyBattery'
  // sleepScore | GARMIN
  | 'sleepScore'
  // bodyComposition | GARMIN
  | 'bodyComposition'
  // bloodPressure | GARMIN
  | 'bloodPressure'
  // exercise | HealthConnect
  | 'exercise'
  // batteryLevel | OURA
  | 'batteryLevel'
  // cgm | LINE_SYSTEMS
  | 'cgm'
  // bolus | LINE_SYSTEMS
  | 'bolus'
  // basal | LINE_SYSTEMS
  | 'basal'
  // bgm | LINE_SYSTEMS
  | 'bgm'
  // deviceEvents | LINE_SYSTEMS
  | 'deviceEvents';

export type ProgramDevicesLabel = { name: string } & TranslatedString;

export type ExtendedProgramDevicesDataType = ProgramDevicesDataType | `${ProgramDevicesDataType}@${string}`;

export type ProgramClientTarget = 'prod' | 'sandbox';

// #### RoutineContent
// Properties | Required | Type | Description
export type RoutineContent = {
  // default | true | object | Default values for routine texts and images
  default: {
    // default.title | true | {[language]: text} | Routine title in available languages
    title: TranslatedString;
  };
  // steps | true | [RoutineContentStep[]](#RoutineContentStep) | Routine steps
  steps?: RoutineContentStep[];
};

// #### RoutineContentStep
// Properties | Required | Type | Description
export type RoutineContentStep = {
  // title | true | {[language]: text} | Step title in available languages
  title: TranslatedString;
  // blocks | true | {image?: text, instructions: {[language]: text}} | Step blocks including image and instructions
  blocks: {
    image?: string;
    instructions: TranslatedString;
  }[];
};

export type RoutineContentPath = RecursiveKeyOf<RoutineContent>;

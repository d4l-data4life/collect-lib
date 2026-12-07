import { DEVICE_ANNOTATION, DEVICE_ANNOTATION_ITEM } from './types';

// Shared encoding for computed per-day cycle-state snapshots (`menstrualCycle`). Garmin MCT
// delivers this today; Oura's announced cycle-phase data fits the same shape (fill absent
// channels with -1). Mappers translate vendor codes to MENSTRUAL_CYCLE_PHASE (same pattern
// as the shared sleep-level codes); never store vendor enums verbatim.
//
// `menstrualCycle` is provider-dependent: Apple Health uses the same type for user-logged
// flow with its own layout (APPLE_HEALTH_ANNOTATION_ITEM_MENSTRUAL_CYCLE in appleHealth.ts).
// Decode it per provider, never by type alone.

/** Canonical cycle phase. Garmin `currentPhaseType` / Oura phases map onto this. */
export const MENSTRUAL_CYCLE_PHASE = {
  unknown: -1,
  menstrual: 1,
  follicular: 2,
  ovulation: 3,
  luteal: 4,
  pregnancy: 5,
} as const;

// One snapshot per calendar day describing the cycle state on that day. All
// channels are signed 16-bit; -1 means the field was not provided. `phase` uses
// MENSTRUAL_CYCLE_PHASE; day/window channels are day-in-cycle indices; lengths are
// in days. Pregnancy details beyond the phase are not encoded (no fixed-width
// representation).
export const MENSTRUAL_CYCLE_ANNOTATION_ITEM: DEVICE_ANNOTATION_ITEM = {
  type: 'menstrualCycle',
  size: 14,
  channels: 7,
  channelLabels: [
    'dayInCycle',
    'phase',
    'cycleLength',
    'periodLength',
    'daysUntilNextPhase',
    'fertileWindowStart',
    'isPredictedCycle',
  ],
  format: 'signedInt',
  littleEndian: true,
  note: '-1 means not provided; phase per MENSTRUAL_CYCLE_PHASE',
};

export const MENSTRUAL_CYCLE_ANNOTATION: DEVICE_ANNOTATION = [MENSTRUAL_CYCLE_ANNOTATION_ITEM];

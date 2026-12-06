import type { HitchType, LimitingFactor, SafetyStatus, TowingAnalysisResult, TowingInput } from './types.js';

/** Default coupling weight ratio by hitch geometry (SAE J2807 / RVIA baselines). */
export function getTongueRatio(hitchType: HitchType): number {
  if (hitchType === 'fifth-wheel') {
    return 0.18;
  }
  if (hitchType === 'gooseneck') {
    return 0.2;
  }
  return 0.13;
}

/** Converts pounds (lbs) to rounded kilograms (kg). */
export function lbsToKg(lbs: number): number {
  return Math.round(lbs * 0.45359237);
}

/** Resolves effective tongue or pin weight ratio, clamped between 5% and 30%. */
export function resolveTongueRatio(hitchType: HitchType, override?: number): number {
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return Math.min(0.3, Math.max(0.05, override));
  }
  return getTongueRatio(hitchType);
}

function getHitchLeverFactor(hitchType: HitchType, useWdh: boolean): number {
  if (hitchType !== 'bumper') {
    return 0.98;
  }
  return useWdh ? 1.08 : 1.32;
}

function evaluateSafetyVerdict(
  margins: number[],
  payloadLoadPct: number,
  gcwrMarginLbs: number,
  rearGawrMarginLbs: number
): { safetyStatus: SafetyStatus; safetyLabel: string } {
  if (margins.some((m) => m < 0)) {
    return {
      safetyStatus: 'OVERLOAD',
      safetyLabel: 'Critical Overload Warning (Exceeds OEM Certified Rating)'
    };
  }
  if (payloadLoadPct >= 85 || gcwrMarginLbs < 1000 || rearGawrMarginLbs < 250) {
    return {
      safetyStatus: 'NEAR_LIMIT',
      safetyLabel: 'High Load Utilization (85% to 99% of Door-Jamb Payload)'
    };
  }
  return {
    safetyStatus: 'OPTIMAL',
    safetyLabel: 'Optimal Scale Reserve (Under 85% Payload & GCWR)'
  };
}

function resolveLimitingConstraint(
  maxByPayload: number,
  maxByGvwr: number,
  maxByRearGawr: number,
  maxByGcwr: number,
  maxByTow: number
): { limitingFactor: LimitingFactor; maxSafeLoadedTrailerLbs: number } {
  const candidates: Array<[LimitingFactor, number]> = [
    ['DOOR_PAYLOAD', maxByPayload],
    ['REAR_GAWR', maxByRearGawr],
    ['GCWR', maxByGcwr],
    ['MAX_TOW_RATING', maxByTow],
    ['GVWR', maxByGvwr]
  ];
  return candidates.reduce(
    (best, [factor, limit]) =>
      limit < best.maxSafeLoadedTrailerLbs ? { limitingFactor: factor, maxSafeLoadedTrailerLbs: limit } : best,
    { limitingFactor: 'DOOR_PAYLOAD' as LimitingFactor, maxSafeLoadedTrailerLbs: maxByPayload }
  );
}

/**
 * Evaluates FMVSS 110 door-sticker payload margin, tongue/pin coupling load,
 * WDH trailer transfer, rear axle load, GVWR/GCWR margins, and limiting rating.
 */
export function calculateTowingAnalysis(input: TowingInput): TowingAnalysisResult {
  const safeDoorPayload = Math.max(1, input.doorPayloadLbs);
  const tongueRatio = resolveTongueRatio(input.hitchType, input.tongueRatioOverride);
  const rawTongueWeightLbs = Math.round(input.loadedTrailerLbs * tongueRatio);

  const wdhTransferFactor = input.hitchType === 'bumper' && input.useWdh ? 0.91 : 1.0;
  const effectiveTongueOnTruckLbs = Math.round(rawTongueWeightLbs * wdhTransferFactor);
  const wdhTransferredToTrailerLbs = rawTongueWeightLbs - effectiveTongueOnTruckLbs;

  const nonTrailerPayload = input.cabCargoLbs + input.bedCargoLbs + input.hitchHardwareLbs;
  const totalPayloadUsedLbs = nonTrailerPayload + effectiveTongueOnTruckLbs;
  const remainingPayloadLbs = safeDoorPayload - totalPayloadUsedLbs;
  const payloadLoadPct = Math.round((totalPayloadUsedLbs / safeDoorPayload) * 100);
  const payloadKg = lbsToKg(safeDoorPayload);

  const actualTruckGvwLbs = input.curbWeightLbs + totalPayloadUsedLbs;
  const gvwrMarginLbs = input.gvwrLbs - actualTruckGvwLbs;

  const actualGcwrLbs = actualTruckGvwLbs + input.loadedTrailerLbs - effectiveTongueOnTruckLbs;
  const gcwrMarginLbs = input.gcwrLbs - actualGcwrLbs;
  const towRatingMarginLbs = input.maxTowRatingLbs - input.loadedTrailerLbs;

  const baseRearCurbShare = Math.round(input.curbWeightLbs * 0.43);
  const cabRearShare = Math.round(input.cabCargoLbs * 0.45);
  const bedRearShare = Math.round((input.bedCargoLbs + input.hitchHardwareLbs) * 0.95);
  const hitchLeverFactor = getHitchLeverFactor(input.hitchType, input.useWdh);
  const tongueRearShare = Math.round(rawTongueWeightLbs * hitchLeverFactor);
  const estimatedRearAxleLoadLbs = baseRearCurbShare + cabRearShare + bedRearShare + tongueRearShare;
  const rearGawrMarginLbs = input.rearGawrLbs - estimatedRearAxleLoadLbs;

  const wdhRequired = input.hitchType === 'bumper' && (rawTongueWeightLbs > 500 || input.loadedTrailerLbs > 5000);
  const brakeControllerRequired = input.loadedTrailerLbs >= 3000;

  const { safetyStatus, safetyLabel } = evaluateSafetyVerdict(
    [remainingPayloadLbs, gvwrMarginLbs, gcwrMarginLbs, towRatingMarginLbs, rearGawrMarginLbs],
    payloadLoadPct,
    gcwrMarginLbs,
    rearGawrMarginLbs
  );

  const effectiveTongueRatio = tongueRatio * wdhTransferFactor;
  const maxByPayload = Math.floor(Math.max(0, safeDoorPayload - nonTrailerPayload) / effectiveTongueRatio);
  const maxByGvwr = Math.floor(
    Math.max(0, input.gvwrLbs - input.curbWeightLbs - nonTrailerPayload) / effectiveTongueRatio
  );
  const maxByRearGawr = Math.floor(
    Math.max(0, input.rearGawrLbs - baseRearCurbShare - cabRearShare - bedRearShare) /
      (tongueRatio * hitchLeverFactor)
  );
  const maxByGcwr = Math.max(0, input.gcwrLbs - input.curbWeightLbs - nonTrailerPayload);
  const { limitingFactor, maxSafeLoadedTrailerLbs } = resolveLimitingConstraint(
    maxByPayload,
    maxByGvwr,
    maxByRearGawr,
    maxByGcwr,
    input.maxTowRatingLbs
  );

  const segCabPct = Math.min(100, Math.round((input.cabCargoLbs / safeDoorPayload) * 100));
  const segBedPct = Math.min(
    100 - segCabPct,
    Math.round(((input.bedCargoLbs + input.hitchHardwareLbs) / safeDoorPayload) * 100)
  );
  const segTonguePct = Math.min(
    100 - segCabPct - segBedPct,
    Math.round((effectiveTongueOnTruckLbs / safeDoorPayload) * 100)
  );
  const segFreePct = Math.max(0, 100 - segCabPct - segBedPct - segTonguePct);

  return {
    tongueRatio,
    rawTongueWeightLbs,
    effectiveTongueOnTruckLbs,
    wdhTransferredToTrailerLbs,
    totalPayloadUsedLbs,
    remainingPayloadLbs,
    payloadLoadPct,
    payloadKg,
    actualTruckGvwLbs,
    gvwrMarginLbs,
    actualGcwrLbs,
    gcwrMarginLbs,
    towRatingMarginLbs,
    estimatedRearAxleLoadLbs,
    rearGawrMarginLbs,
    wdhRequired,
    brakeControllerRequired,
    safetyStatus,
    safetyLabel,
    limitingFactor,
    maxSafeLoadedTrailerLbs,
    segCabPct,
    segBedPct,
    segTonguePct,
    segFreePct
  };
}

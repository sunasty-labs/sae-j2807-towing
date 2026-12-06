export type HitchType = 'bumper' | 'fifth-wheel' | 'gooseneck';

export type SafetyStatus = 'OPTIMAL' | 'NEAR_LIMIT' | 'OVERLOAD';

export type LimitingFactor = 'DOOR_PAYLOAD' | 'GVWR' | 'REAR_GAWR' | 'GCWR' | 'MAX_TOW_RATING';

export interface TowingInput {
  gvwrLbs: number;
  curbWeightLbs: number;
  doorPayloadLbs: number;
  gcwrLbs: number;
  maxTowRatingLbs: number;
  rearGawrLbs: number;
  cabCargoLbs: number;
  bedCargoLbs: number;
  hitchHardwareLbs: number;
  loadedTrailerLbs: number;
  hitchType: HitchType;
  useWdh: boolean;
  tongueRatioOverride?: number;
}

export interface TowingAnalysisResult {
  tongueRatio: number;
  rawTongueWeightLbs: number;
  effectiveTongueOnTruckLbs: number;
  wdhTransferredToTrailerLbs: number;
  totalPayloadUsedLbs: number;
  remainingPayloadLbs: number;
  payloadLoadPct: number;
  payloadKg: number;
  actualTruckGvwLbs: number;
  gvwrMarginLbs: number;
  actualGcwrLbs: number;
  gcwrMarginLbs: number;
  towRatingMarginLbs: number;
  estimatedRearAxleLoadLbs: number;
  rearGawrMarginLbs: number;
  wdhRequired: boolean;
  brakeControllerRequired: boolean;
  safetyStatus: SafetyStatus;
  safetyLabel: string;
  limitingFactor: LimitingFactor;
  maxSafeLoadedTrailerLbs: number;
  segCabPct: number;
  segBedPct: number;
  segTonguePct: number;
  segFreePct: number;
}

export interface CatScaleTicketInput {
  mode: '3pass-wdh' | '2pass-no-wdh';
  pass1SteerLbs: number;
  pass1DriveLbs: number;
  pass1TrailerLbs: number;
  pass2SteerLbs: number;
  pass2DriveLbs: number;
  pass2TrailerLbs: number;
  pass3SteerLbs: number;
  pass3DriveLbs: number;
  frontGawrLbs: number;
  rearGawrLbs: number;
  truckGvwrLbs: number;
  trailerGvwrLbs: number;
  gcwrLbs: number;
}

export interface CatScaleTicketResult {
  soloTruckGvwLbs: number;
  hitchedTruckGvwLbs: number;
  combinedGcwLbs: number;
  rawCouplingLbs: number;
  netTruckCouplingLbs: number;
  wdhTransferredToTrailerLbs: number;
  loadedTrailerGvwLbs: number;
  couplingPct: number;
  falrPct: number | null;
  falrVerdict: string;
  falrOk: boolean;
  frontGawrMarginLbs: number;
  rearGawrMarginLbs: number;
  truckGvwrMarginLbs: number;
  trailerGvwrMarginLbs: number;
  gcwrMarginLbs: number;
  validSlips: boolean;
  masterVerdict: string;
  allCompliant: boolean;
}

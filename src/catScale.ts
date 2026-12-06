import type { CatScaleTicketInput, CatScaleTicketResult } from './types.js';

/** Evaluates SAE J2807 Front Axle Load Restoration (FALR) percentage across 3 weigh passes. */
export function evaluateFalr(
  mode: CatScaleTicketInput['mode'],
  pass1SteerLbs: number,
  pass2SteerLbs: number,
  pass3SteerLbs: number
): { falrPct: number | null; falrVerdict: string; falrOk: boolean } {
  if (mode === '2pass-no-wdh') {
    return { falrPct: null, falrVerdict: 'N/A (2-Pass Direct Load)', falrOk: true };
  }
  const steerDrop = pass3SteerLbs - pass2SteerLbs;
  if (steerDrop <= 0) {
    return {
      falrPct: null,
      falrVerdict: 'Invalid 3-Pass Steer Data (Pass 3 Solo Steer must exceed Pass 2 Unhooked Steer)',
      falrOk: false
    };
  }
  const falrPct = Math.round(((pass1SteerLbs - pass2SteerLbs) / steerDrop) * 100);
  if (falrPct < 50) {
    return { falrPct, falrVerdict: `${falrPct}% FALR (Add Bar Tension - Below 50% SAE Target)`, falrOk: false };
  }
  if (falrPct > 100) {
    return { falrPct, falrVerdict: `${falrPct}% FALR (Reduce Tension - Over 100% Unhitched Steer)`, falrOk: false };
  }
  return { falrPct, falrVerdict: `${falrPct}% FALR (Compliant 50%-100% SAE J2807)`, falrOk: true };
}

function validateCatScaleSlips(
  mode: CatScaleTicketInput['mode'],
  soloTruckGvwLbs: number,
  hitchedTruckGvwLbs: number,
  pass2TruckGvw: number,
  combinedGcwLbs: number
): string | null {
  if (hitchedTruckGvwLbs <= soloTruckGvwLbs || combinedGcwLbs <= hitchedTruckGvwLbs) {
    return 'INVALID WEIGH SLIP: HITCHED & COMBINED WEIGHT MUST EXCEED SOLO TRUCK';
  }
  if (mode === '3pass-wdh' && pass2TruckGvw <= soloTruckGvwLbs) {
    return 'INVALID WEIGH SLIP: PASS 2 TRUCK GVW MUST EXCEED SOLO TRUCK';
  }
  return null;
}

function resolveCatScaleMasterVerdict(slipError: string | null, allCompliant: boolean): string {
  if (slipError !== null) {
    return slipError;
  }
  return allCompliant ? 'ALL 5 AXLE & MASS RATINGS PASS' : 'RATING OR FALR ACTION REQUIRED';
}

/**
 * Computes 3-pass or 2-pass CAT Scale axle weight distribution, raw vs. net coupling load,
 * WDH transfer to trailer axles, SAE J2807 FALR percentage, and all 5 axle/mass margins.
 */
export function calculateCatScaleTicket(input: CatScaleTicketInput): CatScaleTicketResult {
  const soloTruckGvwLbs = input.pass3SteerLbs + input.pass3DriveLbs;
  const hitchedTruckGvwLbs = input.pass1SteerLbs + input.pass1DriveLbs;
  const combinedGcwLbs = hitchedTruckGvwLbs + input.pass1TrailerLbs;
  const pass2TruckGvw = input.pass2SteerLbs + input.pass2DriveLbs;

  const netTruckCouplingLbs = Math.max(0, hitchedTruckGvwLbs - soloTruckGvwLbs);
  const rawCouplingLbs =
    input.mode === '3pass-wdh' ? Math.max(0, pass2TruckGvw - soloTruckGvwLbs) : netTruckCouplingLbs;
  const wdhTransferredToTrailerLbs = Math.max(0, rawCouplingLbs - netTruckCouplingLbs);
  const loadedTrailerGvwLbs = Math.max(0, combinedGcwLbs - soloTruckGvwLbs);
  const couplingPct =
    loadedTrailerGvwLbs > 0 ? Math.round((rawCouplingLbs / loadedTrailerGvwLbs) * 1000) / 10 : 0;

  const { falrPct, falrVerdict, falrOk } = evaluateFalr(
    input.mode,
    input.pass1SteerLbs,
    input.pass2SteerLbs,
    input.pass3SteerLbs
  );

  const frontGawrMarginLbs = input.frontGawrLbs - input.pass1SteerLbs;
  const rearGawrMarginLbs = input.rearGawrLbs - input.pass1DriveLbs;
  const truckGvwrMarginLbs = input.truckGvwrLbs - hitchedTruckGvwLbs;
  const trailerGvwrMarginLbs = input.trailerGvwrLbs - loadedTrailerGvwLbs;
  const gcwrMarginLbs = input.gcwrLbs - combinedGcwLbs;

  const slipError = validateCatScaleSlips(
    input.mode,
    soloTruckGvwLbs,
    hitchedTruckGvwLbs,
    pass2TruckGvw,
    combinedGcwLbs
  );
  const validSlips = slipError === null;
  const margins = [frontGawrMarginLbs, rearGawrMarginLbs, truckGvwrMarginLbs, trailerGvwrMarginLbs, gcwrMarginLbs];
  const allCompliant = validSlips && margins.every((m) => m >= 0) && falrOk;
  const masterVerdict = resolveCatScaleMasterVerdict(slipError, allCompliant);

  return {
    soloTruckGvwLbs,
    hitchedTruckGvwLbs,
    combinedGcwLbs,
    rawCouplingLbs,
    netTruckCouplingLbs,
    wdhTransferredToTrailerLbs,
    loadedTrailerGvwLbs,
    couplingPct,
    falrPct,
    falrVerdict,
    falrOk,
    frontGawrMarginLbs,
    rearGawrMarginLbs,
    truckGvwrMarginLbs,
    trailerGvwrMarginLbs,
    gcwrMarginLbs,
    validSlips,
    masterVerdict,
    allCompliant
  };
}

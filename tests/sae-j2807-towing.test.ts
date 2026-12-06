import { describe, expect, it } from 'vitest';
import {
  calculateCatScaleTicket,
  calculateTowingAnalysis,
  evaluateFalr,
  getTongueRatio,
  lbsToKg,
  resolveTongueRatio
} from '../src/index.js';

describe('towing helpers & ratio resolution', () => {
  it('returns SAE/RVIA baseline ratios and converts lbs to kg', () => {
    expect(getTongueRatio('bumper')).toBe(0.13);
    expect(getTongueRatio('fifth-wheel')).toBe(0.18);
    expect(getTongueRatio('gooseneck')).toBe(0.2);
    expect(lbsToKg(1840)).toBe(835);
  });

  it('clamps tongue ratio overrides between 5% and 30%', () => {
    expect(resolveTongueRatio('bumper', undefined)).toBe(0.13);
    expect(resolveTongueRatio('bumper', Number.NaN)).toBe(0.13);
    expect(resolveTongueRatio('bumper', 0)).toBe(0.13);
    expect(resolveTongueRatio('bumper', 0.02)).toBe(0.05);
    expect(resolveTongueRatio('bumper', 0.45)).toBe(0.3);
    expect(resolveTongueRatio('fifth-wheel', 0.21)).toBe(0.21);
  });
});

describe('calculateTowingAnalysis (FMVSS 110 & SAE J2807)', () => {
  it('evaluates compliant half-ton bumper pull with WDH as OPTIMAL', () => {
    const res = calculateTowingAnalysis({
      gvwrLbs: 7100,
      curbWeightLbs: 5260,
      doorPayloadLbs: 1840,
      gcwrLbs: 17100,
      maxTowRatingLbs: 11200,
      rearGawrLbs: 4150,
      cabCargoLbs: 320,
      bedCargoLbs: 60,
      hitchHardwareLbs: 85,
      loadedTrailerLbs: 7000,
      hitchType: 'bumper',
      useWdh: true
    });

    expect(res.rawTongueWeightLbs).toBe(910);
    expect(res.effectiveTongueOnTruckLbs).toBe(828);
    expect(res.wdhTransferredToTrailerLbs).toBe(82);
    expect(res.totalPayloadUsedLbs).toBe(1293);
    expect(res.remainingPayloadLbs).toBe(547);
    expect(res.wdhRequired).toBe(true);
    expect(res.brakeControllerRequired).toBe(true);
    expect(res.safetyStatus).toBe('OPTIMAL');
    expect(res.segCabPct + res.segBedPct + res.segTonguePct + res.segFreePct).toBe(100);
  });

  it('flags NEAR_LIMIT when payload load reaches 85%-99%', () => {
    const res = calculateTowingAnalysis({
      gvwrLbs: 7100,
      curbWeightLbs: 5260,
      doorPayloadLbs: 1840,
      gcwrLbs: 17100,
      maxTowRatingLbs: 11200,
      rearGawrLbs: 4150,
      cabCargoLbs: 450,
      bedCargoLbs: 180,
      hitchHardwareLbs: 85,
      loadedTrailerLbs: 8000,
      hitchType: 'bumper',
      useWdh: true
    });

    expect(res.payloadLoadPct).toBe(90);
    expect(res.safetyStatus).toBe('NEAR_LIMIT');
  });

  it('flags OVERLOAD and dead-weight lever factor for heavy unassisted bumper pull', () => {
    const res = calculateTowingAnalysis({
      gvwrLbs: 6750,
      curbWeightLbs: 5180,
      doorPayloadLbs: 1570,
      gcwrLbs: 13500,
      maxTowRatingLbs: 8000,
      rearGawrLbs: 3850,
      cabCargoLbs: 500,
      bedCargoLbs: 200,
      hitchHardwareLbs: 0,
      loadedTrailerLbs: 8500,
      hitchType: 'bumper',
      useWdh: false
    });

    expect(res.effectiveTongueOnTruckLbs).toBe(res.rawTongueWeightLbs);
    expect(res.wdhTransferredToTrailerLbs).toBe(0);
    expect(res.remainingPayloadLbs).toBeLessThan(0);
    expect(res.safetyStatus).toBe('OVERLOAD');
    expect(res.limitingFactor).toBe('DOOR_PAYLOAD');
  });

  it('evaluates fifth-wheel pin load and identifies non-payload limiting constraint', () => {
    const res = calculateTowingAnalysis({
      gvwrLbs: 10000,
      curbWeightLbs: 6800,
      doorPayloadLbs: 3200,
      gcwrLbs: 21000,
      maxTowRatingLbs: 14500,
      rearGawrLbs: 6340,
      cabCargoLbs: 350,
      bedCargoLbs: 0,
      hitchHardwareLbs: 165,
      loadedTrailerLbs: 12000,
      hitchType: 'fifth-wheel',
      useWdh: false
    });

    expect(res.tongueRatio).toBe(0.18);
    expect(res.wdhRequired).toBe(false);
    expect(res.limitingFactor).toBe('GCWR');
    expect(res.maxSafeLoadedTrailerLbs).toBe(13685);

    const lightUtility = calculateTowingAnalysis({
      gvwrLbs: 7100,
      curbWeightLbs: 5260,
      doorPayloadLbs: 1840,
      gcwrLbs: 17100,
      maxTowRatingLbs: 11200,
      rearGawrLbs: 4150,
      cabCargoLbs: 300,
      bedCargoLbs: 50,
      hitchHardwareLbs: 25,
      loadedTrailerLbs: 2500,
      hitchType: 'bumper',
      useWdh: false
    });
    expect(lightUtility.wdhRequired).toBe(false);
    expect(lightUtility.brakeControllerRequired).toBe(false);
  });
});

describe('calculateCatScaleTicket & evaluateFalr (3-pass CAT Scale)', () => {
  it('validates compliant 3-pass WDH weigh ticket within 50%-100% FALR', () => {
    const res = calculateCatScaleTicket({
      mode: '3pass-wdh',
      pass1SteerLbs: 3240,
      pass1DriveLbs: 3820,
      pass1TrailerLbs: 6960,
      pass2SteerLbs: 3000,
      pass2DriveLbs: 4160,
      pass2TrailerLbs: 6860,
      pass3SteerLbs: 3320,
      pass3DriveLbs: 2800,
      frontGawrLbs: 3750,
      rearGawrLbs: 4150,
      truckGvwrLbs: 7150,
      trailerGvwrLbs: 8500,
      gcwrLbs: 17100
    });

    expect(res.soloTruckGvwLbs).toBe(6120);
    expect(res.hitchedTruckGvwLbs).toBe(7060);
    expect(res.rawCouplingLbs).toBe(1040);
    expect(res.netTruckCouplingLbs).toBe(940);
    expect(res.wdhTransferredToTrailerLbs).toBe(100);
    expect(res.falrPct).toBe(75);
    expect(res.falrOk).toBe(true);
    expect(res.validSlips).toBe(true);
    expect(res.allCompliant).toBe(true);
    expect(res.masterVerdict).toBe('ALL 5 AXLE & MASS RATINGS PASS');
  });

  it('handles 2-pass direct load mode cleanly', () => {
    const res = calculateCatScaleTicket({
      mode: '2pass-no-wdh',
      pass1SteerLbs: 4250,
      pass1DriveLbs: 5900,
      pass1TrailerLbs: 11200,
      pass2SteerLbs: 4250,
      pass2DriveLbs: 5900,
      pass2TrailerLbs: 11200,
      pass3SteerLbs: 4300,
      pass3DriveLbs: 3400,
      frontGawrLbs: 5200,
      rearGawrLbs: 6340,
      truckGvwrLbs: 10800,
      trailerGvwrLbs: 15000,
      gcwrLbs: 27500
    });

    expect(res.falrPct).toBeNull();
    expect(res.falrOk).toBe(true);
    expect(res.rawCouplingLbs).toBe(res.netTruckCouplingLbs);
    expect(res.allCompliant).toBe(true);
  });

  it('flags FALR under-tension (<50%), over-tension (>100%), and invalid steer or slip readings', () => {
    expect(evaluateFalr('3pass-wdh', 3080, 3000, 3320)).toMatchObject({ falrPct: 25, falrOk: false });
    expect(evaluateFalr('3pass-wdh', 3360, 3000, 3320)).toMatchObject({ falrPct: 113, falrOk: false });
    expect(evaluateFalr('3pass-wdh', 3200, 3300, 3200)).toMatchObject({ falrPct: null, falrOk: false });

    const invalidCombined = calculateCatScaleTicket({
      mode: '3pass-wdh',
      pass1SteerLbs: 3200,
      pass1DriveLbs: 2800,
      pass1TrailerLbs: 0,
      pass2SteerLbs: 3100,
      pass2DriveLbs: 3100,
      pass2TrailerLbs: 1000,
      pass3SteerLbs: 3300,
      pass3DriveLbs: 2900,
      frontGawrLbs: 3750,
      rearGawrLbs: 4150,
      truckGvwrLbs: 7150,
      trailerGvwrLbs: 8500,
      gcwrLbs: 17100
    });
    expect(invalidCombined.validSlips).toBe(false);
    expect(invalidCombined.allCompliant).toBe(false);

    const invalidPass2 = calculateCatScaleTicket({
      mode: '3pass-wdh',
      pass1SteerLbs: 3240,
      pass1DriveLbs: 3820,
      pass1TrailerLbs: 6960,
      pass2SteerLbs: 3000,
      pass2DriveLbs: 2900,
      pass2TrailerLbs: 6860,
      pass3SteerLbs: 3320,
      pass3DriveLbs: 2800,
      frontGawrLbs: 3750,
      rearGawrLbs: 4150,
      truckGvwrLbs: 7150,
      trailerGvwrLbs: 8500,
      gcwrLbs: 17100
    });
    expect(invalidPass2.validSlips).toBe(false);
    expect(invalidPass2.masterVerdict).toContain('PASS 2 TRUCK GVW');

    const zeroTrailer = calculateCatScaleTicket({
      mode: '3pass-wdh',
      pass1SteerLbs: 3240,
      pass1DriveLbs: 3820,
      pass1TrailerLbs: 10,
      pass2SteerLbs: 3000,
      pass2DriveLbs: 4160,
      pass2TrailerLbs: 10,
      pass3SteerLbs: 3320,
      pass3DriveLbs: 3800,
      frontGawrLbs: 3750,
      rearGawrLbs: 4150,
      truckGvwrLbs: 7150,
      trailerGvwrLbs: 8500,
      gcwrLbs: 17100
    });
    expect(zeroTrailer.validSlips).toBe(false);
    expect(zeroTrailer.couplingPct).toBe(0);

    const validSlipLowFalr = calculateCatScaleTicket({
      mode: '3pass-wdh',
      pass1SteerLbs: 3080,
      pass1DriveLbs: 3980,
      pass1TrailerLbs: 6960,
      pass2SteerLbs: 3000,
      pass2DriveLbs: 4160,
      pass2TrailerLbs: 6860,
      pass3SteerLbs: 3320,
      pass3DriveLbs: 2800,
      frontGawrLbs: 3750,
      rearGawrLbs: 4150,
      truckGvwrLbs: 7150,
      trailerGvwrLbs: 8500,
      gcwrLbs: 17100
    });
    expect(validSlipLowFalr.validSlips).toBe(true);
    expect(validSlipLowFalr.allCompliant).toBe(false);
    expect(validSlipLowFalr.masterVerdict).toBe('RATING OR FALR ACTION REQUIRED');
  });
});

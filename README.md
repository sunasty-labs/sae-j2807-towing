# sae-j2807-towing

Zero-dependency TypeScript calculations for FMVSS 110 truck door-sticker payload margins, tongue and pin weight percentages, 3-pass CAT Scale axle weight distribution, and SAE J2807 Front Axle Load Restoration (FALR).

Interactive calculators and OEM pickup/SUV presets powered by this engineering model are available at [PayloadScale.com](https://payloadscale.com/) and via the [free embeddable towing calculator widget](https://payloadscale.com/embed/).

## Features

- Zero runtime dependencies, strict TypeScript types, ESM native
- **FMVSS 110 Payload Margin**: computes used and remaining truck payload from door-jamb capacity, cab passengers, bed cargo, hitch hardware, and net coupling weight
- **Tongue & Pin Weight Ratios**: defaults to 13% (`bumper`), 18% (`fifth-wheel`), and 20% (`gooseneck`), with bounded custom overrides (`0.05` to `0.30`)
- **WDH Transfer & Rear GAWR Audit**: models 9% Weight Distribution Hitch transfer back to trailer axles (`0.91` net truck coupling factor) and rear-axle lever multipliers (`1.08` bumper WDH, `1.32` bumper dead-weight, `0.98` bed-mounted fifth-wheel/gooseneck)
- **3-Pass CAT Scale & SAE J2807 FALR %**: calculates solo truck GVW, raw vs. net coupling load, trailer axle transfer, coupling percentage, 5 axle/mass margins (Front GAWR, Rear GAWR, Truck GVWR, Trailer GVWR, GCWR), and FALR compliance (`50%` to `100%`)

## Installation

```bash
npm install sae-j2807-towing
```

## Core Formulas

### FMVSS 110 Payload & Coupling Weight

```text
rawTongueWeightLbs = round(loadedTrailerLbs * tongueRatio)
effectiveTongueOnTruckLbs = round(rawTongueWeightLbs * wdhTransferFactor)
totalPayloadUsedLbs = cabCargoLbs + bedCargoLbs + hitchHardwareLbs + effectiveTongueOnTruckLbs
remainingPayloadLbs = doorPayloadLbs - totalPayloadUsedLbs
```

Where `wdhTransferFactor` is `0.91` for `bumper` hitches with a Weight Distribution Hitch (`useWdh: true`) and `1.0` otherwise.

### 3-Pass CAT Scale & SAE J2807 FALR %

Pass definitions:
1. **Pass 1 (Hitched + WDH Engaged)**: `pass1SteerLbs`, `pass1DriveLbs`, `pass1TrailerLbs`
2. **Pass 2 (Hitched, Spring Bars Unhooked)**: `pass2SteerLbs`, `pass2DriveLbs`, `pass2TrailerLbs`
3. **Pass 3 (Solo Tow Vehicle Only)**: `pass3SteerLbs`, `pass3DriveLbs`

```text
soloTruckGvwLbs = pass3SteerLbs + pass3DriveLbs
hitchedTruckGvwLbs = pass1SteerLbs + pass1DriveLbs
rawCouplingLbs = (pass2SteerLbs + pass2DriveLbs) - soloTruckGvwLbs
netTruckCouplingLbs = hitchedTruckGvwLbs - soloTruckGvwLbs
falrPct = round(((pass1SteerLbs - pass2SteerLbs) / (pass3SteerLbs - pass2SteerLbs)) * 100)
```

SAE J2807 targets `50% <= falrPct <= 100%` for properly tensioned bumper-pull WDH setups.

## Usage

### FMVSS 110 Payload & Towing Margin Analysis

```ts
import { calculateTowingAnalysis } from 'sae-j2807-towing';

const result = calculateTowingAnalysis({
  gvwrLbs: 7100,
  curbWeightLbs: 5260,
  doorPayloadLbs: 1840,
  gcwrLbs: 17100,
  maxTowRatingLbs: 11200,
  rearGawrLbs: 4150,
  cabCargoLbs: 360,
  bedCargoLbs: 120,
  hitchHardwareLbs: 85,
  loadedTrailerLbs: 8000,
  hitchType: 'bumper',
  useWdh: true
});

console.log({
  remainingPayloadLbs: result.remainingPayloadLbs,
  limitingFactor: result.limitingFactor,
  safetyStatus: result.safetyStatus
});
```

### 3-Pass CAT Scale Audit

```ts
import { calculateCatScaleTicket } from 'sae-j2807-towing';

const audit = calculateCatScaleTicket({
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

console.log({
  falrPct: audit.falrPct,
  falrVerdict: audit.falrVerdict,
  allCompliant: audit.allCompliant
});
```

## API

- `calculateTowingAnalysis(input: TowingInput): TowingAnalysisResult`
- `calculateCatScaleTicket(input: CatScaleTicketInput): CatScaleTicketResult`
- `evaluateFalr(mode, pass1SteerLbs, pass2SteerLbs, pass3SteerLbs)`
- `getTongueRatio(hitchType: HitchType): number`
- `resolveTongueRatio(hitchType: HitchType, override?: number): number`
- `lbsToKg(lbs: number): number`

## Related Tools

- Live Towing Capacity & Door-Sticker Payload Calculator: [https://payloadscale.com/](https://payloadscale.com/)
- Free Iframe Embed Calculator for RV & Truck Dealerships: [https://payloadscale.com/embed/](https://payloadscale.com/embed/)

## License

MIT License. Maintained by Ulysan (`contact@payloadscale.com`).

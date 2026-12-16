import test from 'node:test';
import assert from 'node:assert/strict';

import { calcGasNetworkRenouard, calcVentilationOpening } from '../public/js/calc/gas_network.js';
import { calcSanitaryLoadUni9182, calcAvailablePressure, calcDhwBoilerAndVessel } from '../public/js/calc/sanitary.js';
import { calcDrainUni12056, calcRainwaterDownpipes, calcRadiantFloor } from '../public/js/calc/drains_radiant.js';

test('Reti Gas multi-tratta UNI 7129 (Renouard) e Ventilazione locali', () => {
  const net = calcGasNetworkRenouard({
    gasType: 'metano',
    eqFactor: '1,2',
    segments: [
      { name: 'Montante', powerKw: '32', lengthM: '10', innerMm: '22' },
      { name: 'Caldaia', powerKw: '24', lengthM: '6', innerMm: '18' },
    ],
  });
  assert.equal(net.valid, true);
  assert.equal(net.segments.length, 2);
  assert.ok(net.totalDeltaPMbar > 0);
  assert.equal(net.compliant, net.totalDeltaPMbar <= 1.0);

  const ventMin = calcVentilationOpening({ totalPowerKw: '10' });
  assert.equal(ventMin.valid, true);
  assert.equal(ventMin.requiredNetCm2, 100);
  assert.equal(ventMin.minimumApplied, true);

  const ventHigh = calcVentilationOpening({ totalPowerKw: '28' });
  assert.equal(ventHigh.requiredNetCm2, 168);
  assert.equal(ventHigh.minimumApplied, false);
});

test('Impianto Sanitario UNI 9182, Pressione disponibile e Bollitore/Vaso ACS', () => {
  const uc = calcSanitaryLoadUni9182(
    { wc_cassetta: 2, lavabo: 2, doccia: 1, lavello: 1, lavatrice: 1 },
    'multistrato'
  );
  assert.equal(uc.valid, true);
  assert.equal(uc.totalUc, 11);
  assert.ok(uc.peakFlowLs > 0.4);
  assert.ok(uc.commercial.int >= uc.dMinMm);

  const pOk = calcAvailablePressure({
    networkBar: '4,0',
    heightDiffM: '9',
    pipeLengthM: '25',
    unitLossMbarPerM: '15',
    localLossPct: '30',
  });
  assert.equal(pOk.valid, true);
  assert.equal(pOk.geodeticBar, 0.9);
  assert.equal(pOk.status, 'OK');

  const pLow = calcAvailablePressure({
    networkBar: '2,2',
    heightDiffM: '12',
    pipeLengthM: '20',
    unitLossMbarPerM: '15',
    localLossPct: '30',
  });
  assert.equal(pLow.status, 'INSUFFICIENTE');

  const dhw = calcDhwBoilerAndVessel({
    occupants: '4',
    bathrooms: '2',
    usageProfile: 'medio',
    prechargeBar: '3,0',
    safetyValveBar: '6,0',
  });
  assert.equal(dhw.valid, true);
  assert.equal(dhw.suggestedBoilerL, 300);
  assert.ok(dhw.suggestedVesselL >= 12);
});

test('Scarichi UNI EN 12056, Pluviali e Pavimento Radiante', () => {
  const drain = calcDrainUni12056({
    counts: { wc: 1, lavabo: 1, doccia: 1, lavello: 1 },
    freqFactorK: '0,5',
  });
  assert.equal(drain.valid, true);
  assert.equal(drain.totalDu, 3.9);
  assert.equal(drain.suggestedDnMm, 110);

  const rain = calcRainwaterDownpipes({ roofAreaM2: '120', rainIntensityLsM2: '0,03', downpipeDnMm: 100 });
  assert.equal(rain.valid, true);
  assert.equal(rain.flowLs, 3.6);
  assert.equal(rain.minDownpipes, 2);

  const rad = calcRadiantFloor({ areaM2: '28', pitchCm: '15', adductionLengthM: '6', maxLoopLengthM: '110' });
  assert.equal(rad.valid, true);
  assert.equal(rad.circuits, 2);
  assert.ok(rad.lengthPerCircuitM <= 110);
});

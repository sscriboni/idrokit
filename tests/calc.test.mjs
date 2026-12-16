import test from 'node:test';
import assert from 'node:assert/strict';

import { parseDecimal } from '../public/js/calc/utils.js';
import { convertPower, convertPressure, convertFlow, findCommercialPipe } from '../public/js/calc/converter.js';
import { calcDrainSlope, calcOffset45 } from '../public/js/calc/geometry.js';
import { calcThermalLoad, calcRadiatorSizing, calcCoolingBtu } from '../public/js/calc/heating.js';
import { calcCircuitFlow, calcPipeDiameter, calcExpansionVessel } from '../public/js/calc/hydraulics.js';
import { calcPipeVolume, calcChemicalDosing, calcGasTightnessUni11137 } from '../public/js/calc/gas_test.js';

test('parseDecimal accetta virgola, punto e spazi', () => {
  assert.equal(parseDecimal('1,5'), 1.5);
  assert.equal(parseDecimal(' 24.75 '), 24.75);
  assert.equal(parseDecimal('0,03'), 0.03);
  assert.ok(Number.isNaN(parseDecimal('')));
  assert.ok(Number.isNaN(parseDecimal('abc')));
});

test('Convertitore Potenza, Pressione, Portata e Tabella Diametri', () => {
  const p = convertPower('10', 'kw');
  assert.ok(Math.abs(p.kcal_h - 8598.45) < 1);
  assert.ok(Math.abs(p.btu_h - 34121.42) < 1);

  const pr = convertPressure('2,5', 'bar');
  assert.equal(pr.mbar, 2500);
  assert.equal(pr.kpa, 250);
  assert.ok(pr.mca > 25 && pr.mca < 26);

  const fl = convertFlow('12', 'l_min');
  assert.equal(fl.l_h, 720);
  assert.equal(fl.l_s, 0.2);
  assert.equal(fl.m3_h, 0.72);

  const pipe = findCommercialPipe(15.5, 'multistrato');
  assert.equal(pipe.found, true);
  assert.equal(pipe.int, 16);
  assert.equal(pipe.inches, '3/4"');
});

test('Pendenza scarichi e offset a 45°', () => {
  const drain = calcDrainSlope({ lengthM: '4', slopePct: '1,5', pipeOuterMm: '50', coverMm: '20' });
  assert.equal(drain.valid, true);
  assert.equal(drain.dropMm, 60);
  assert.equal(drain.dropCm, 6);
  assert.equal(drain.minScreedMm, 130);
  assert.equal(drain.warning, null);

  const off = calcOffset45({ offsetMm: '200', fittingDeductionMm: '25' });
  assert.equal(off.valid, true);
  assert.equal(off.obliqueMm, 282.8);
  assert.equal(off.cutLengthMm, 232.8);
});

test('Fabbisogno termico, Radiatori EN 442 e Climatizzazione BTU', () => {
  const load = calcThermalLoad({ lengthM: '5', widthM: '4', heightM: '2,7', coeffWPerM3: '35' });
  assert.equal(load.valid, true);
  assert.equal(load.volumeM3, 54);
  assert.equal(load.powerW, 1890);

  // ΔT_eff = (70+50)/2 - 20 = 40°C => (40/50)^1.3 = 0.7483
  const rad = calcRadiatorSizing({
    requiredW: '1500',
    yieldDt50W: '180',
    tFlowC: '70',
    tReturnC: '50',
    tRoomC: '20',
    exponentN: '1,3',
  });
  assert.equal(rad.valid, true);
  assert.equal(rad.dtEff, 40);
  assert.ok(Math.abs(rad.elementYieldW - 134.7) < 0.2);
  assert.equal(rad.elements, 12);

  const cool = calcCoolingBtu({ volumeM3: '54', exposure: 'est_ovest', windowAreaM2: '2', occupants: '2', extraLoadW: '0' });
  assert.equal(cool.valid, true);
  assert.equal(cool.suggestedSplitBtu, 9000);
});

test('Portata circuiti, Diametro tubazioni e Vaso di espansione', () => {
  const flow = calcCircuitFlow({ powerKw: '10', deltaTC: '10' });
  assert.equal(flow.valid, true);
  assert.equal(flow.flowLh, 860);
  assert.equal(flow.flowLmin, 14.33);

  const diam = calcPipeDiameter({ flowValue: '15', flowUnit: 'l_min', velocityMs: '1,5', material: 'multistrato' });
  assert.equal(diam.valid, true);
  // Q = 0.25 l/s => D = 35.6825 * sqrt(0.25 / 1.5) = 14.57 mm
  assert.ok(Math.abs(diam.dMinMm - 14.57) < 0.1);
  assert.equal(diam.commercial.int, 16);

  const vessel = calcExpansionVessel({
    waterVolumeL: '150',
    tMaxC: '80',
    prechargeBar: '1,0',
    maxPressureBar: '2,5',
    safetyMarginPct: '10',
  });
  assert.equal(vessel.valid, true);
  // Ve = 150 * 0.029 = 4.35 L; Vn = 4.35 * 3.5 / 1.5 = 10.15 L; +10% = 11.165 L => 12 L
  assert.equal(vessel.expansionVolumeL, 4.35);
  assert.equal(vessel.minNominalL, 10.15);
  assert.equal(vessel.suggestedVesselL, 12);
});

test('Volume multi-tratta, Dosaggio chimico e Prova di tenuta UNI 11137', () => {
  const vol = calcPipeVolume([
    { innerMm: '20', lengthM: '10' },
    { innerMm: '16', lengthM: '15' },
  ]);
  assert.equal(vol.valid, true);
  // pi*0.01^2*10*1000 = 3.1416 L + pi*0.008^2*15*1000 = 3.0159 L => 6.158 L
  assert.ok(Math.abs(vol.totalLiters - 6.158) < 0.01);

  const dose = calcChemicalDosing({ totalVolumeL: '100', percentage: '25' });
  assert.equal(dose.valid, true);
  assert.equal(dose.productL, 25);
  assert.equal(dose.waterL, 75);

  const okGas = calcGasTightnessUni11137({ volumeDm3: '10', deltaPMbar: '1', durationMin: '1', gasType: 'metano' });
  assert.equal(okGas.valid, true);
  assert.equal(okGas.status, 'IDONEO');

  const tempGas = calcGasTightnessUni11137({ volumeDm3: '10', deltaPMbar: '3', durationMin: '1', gasType: 'metano' });
  assert.equal(tempGas.status, 'IDONEITA_TEMPORANEA');

  const failGpl = calcGasTightnessUni11137({ volumeDm3: '10', deltaPMbar: '4', durationMin: '1', gasType: 'gpl' });
  assert.equal(failGpl.status, 'NON_IDONEO');
});

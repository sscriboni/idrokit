/**
 * Vista RF-01.3 (Portata circuiti) + RF-02.2 (Diametro tubazioni) + RF-01.4 (Vaso di espansione).
 */
import { calcCircuitFlow, calcPipeDiameter, calcExpansionVessel } from '../calc/hydraulics.js';
import { PIPE_MATERIALS } from '../calc/converter.js';
import { formatIT } from '../calc/utils.js';
import { mountActionBar, DISCLAIMER_DM37 } from './ui-helpers.js';

export async function renderHydraulicsView(container) {
  let activeTab = 'flow';
  let snapFlow = null;
  let snapDiam = null;
  let snapVessel = null;

  container.innerHTML = `
    <div class="tabs">
      <button class="tab-btn is-active" data-tab="flow" type="button">Portata</button>
      <button class="tab-btn" data-tab="diam" type="button">Diametro Ø</button>
      <button class="tab-btn" data-tab="vessel" type="button">Vaso Esp.</button>
    </div>

    <section id="tab-flow" class="card">
      <h2 class="card-title">Portata Circuiti e Circolatori</h2>
      <div class="grid-2">
        <div class="field">
          <label for="fl-p">Potenza termica (kW)</label>
          <input id="fl-p" class="input" type="text" inputmode="decimal" value="15" />
        </div>
        <div class="field">
          <label for="fl-dt">Salto termico ΔT (°C)</label>
          <input id="fl-dt" class="input" type="text" inputmode="decimal" value="10" />
          <div class="preset-row">
            <button type="button" class="chip" data-dt="5">5°C (PdC/Rad.)</button>
            <button type="button" class="chip" data-dt="10">10°C (Rad.)</button>
            <button type="button" class="chip" data-dt="15">15°C (Alta T)</button>
          </div>
        </div>
      </div>
      <div id="fl-out"></div>
      <div class="btn-row">
        <button id="btn-flow-to-diam" class="btn btn-secondary btn-sm" type="button">Calcola diametro da questa portata →</button>
      </div>
    </section>

    <section id="tab-diam" class="card" hidden>
      <h2 class="card-title">Diametro Interno Tubazioni</h2>
      <div class="grid-2">
        <div class="field">
          <label for="dm-q">Portata</label>
          <input id="dm-q" class="input" type="text" inputmode="decimal" value="15" />
        </div>
        <div class="field">
          <label for="dm-qunit">Unità portata</label>
          <select id="dm-qunit" class="select">
            <option value="l_min">l/min</option>
            <option value="l_h">l/h</option>
            <option value="l_s">l/s</option>
            <option value="m3_h">m³/h</option>
          </select>
        </div>
        <div class="field">
          <label for="dm-v">Velocità max (m/s)</label>
          <input id="dm-v" class="input" type="text" inputmode="decimal" value="1,5" />
          <div class="preset-row">
            <button type="button" class="chip" data-vel="0,7">0,7 (Risc.)</button>
            <button type="button" class="chip" data-vel="1,5">1,5 (Sanit.)</button>
            <button type="button" class="chip" data-vel="2">2,0 (Max)</button>
          </div>
        </div>
        <div class="field">
          <label for="dm-mat">Materiale tubo</label>
          <select id="dm-mat" class="select">
            ${PIPE_MATERIALS.map((m) => `<option value="${m.key}">${m.label}</option>`).join('')}
          </select>
        </div>
      </div>
      <div id="dm-out"></div>
    </section>

    <section id="tab-vessel" class="card" hidden>
      <h2 class="card-title">Vaso di Espansione Chiuso (Riscaldamento)</h2>
      <div class="grid-2">
        <div class="field">
          <label for="vs-vi">Contenuto d'acqua impianto Vi (L)</label>
          <input id="vs-vi" class="input" type="text" inputmode="decimal" value="150" />
        </div>
        <div class="field">
          <label for="vs-tmax">Temperatura max (°C)</label>
          <input id="vs-tmax" class="input" type="text" inputmode="decimal" value="80" />
          <div class="preset-row">
            <button type="button" class="chip" data-tmax="50">50°C</button>
            <button type="button" class="chip" data-tmax="70">70°C</button>
            <button type="button" class="chip" data-tmax="80">80°C</button>
            <button type="button" class="chip" data-tmax="90">90°C</button>
          </div>
        </div>
        <div class="field">
          <label for="vs-pi">Pressione precarica Pi (bar)</label>
          <input id="vs-pi" class="input" type="text" inputmode="decimal" value="1,0" />
        </div>
        <div class="field">
          <label for="vs-pf">Pressione max esercizio Pf (bar)</label>
          <input id="vs-pf" class="input" type="text" inputmode="decimal" value="2,5" />
        </div>
        <div class="field">
          <label for="vs-margin">Margine di sicurezza (%)</label>
          <input id="vs-margin" class="input" type="text" inputmode="decimal" value="10" />
        </div>
      </div>
      <div id="vs-out"></div>
    </section>

    <div id="hyd-action-slot"></div>
    <div class="disclaimer">${DISCLAIMER_DM37}</div>
  `;

  const switchTab = (name) => {
    activeTab = name;
    container.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === name));
    ['flow', 'diam', 'vessel'].forEach((id) => {
      container.querySelector(`#tab-${id}`).hidden = id !== name;
    });
  };
  container.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  const updateFlow = () => {
    const input = {
      powerKw: container.querySelector('#fl-p').value,
      deltaTC: container.querySelector('#fl-dt').value,
    };
    const res = calcCircuitFlow(input);
    snapFlow = { input, res };
    const out = container.querySelector('#fl-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Portata circuito</div>
        <div class="result-main">${formatIT(res.flowLh, 0)} l/h <small>(${formatIT(res.flowLmin, 2)} l/min)</small></div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">m³/h</div><div class="metric-val">${formatIT(res.flowM3h, 3)}</div></div>
          <div class="metric"><div class="metric-lbl">l/s</div><div class="metric-val">${formatIT(res.flowLs, 4)}</div></div>
        </div>
      </div>
    `;
  };

  const updateDiam = () => {
    const input = {
      flowValue: container.querySelector('#dm-q').value,
      flowUnit: container.querySelector('#dm-qunit').value,
      velocityMs: container.querySelector('#dm-v').value,
      material: container.querySelector('#dm-mat').value,
    };
    const res = calcPipeDiameter(input);
    snapDiam = { input, res };
    const out = container.querySelector('#dm-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    const comm = res.commercial;
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Diametro interno minimo</div>
        <div class="result-main">Øi ≥ ${formatIT(res.dMinMm, 1)} mm</div>
        <div class="result-grid">
          <div class="metric">
            <div class="metric-lbl">Commerciale suggerito</div>
            <div class="metric-val">${comm ? comm.label : '—'}</div>
          </div>
          <div class="metric">
            <div class="metric-lbl">Velocità reale stimata</div>
            <div class="metric-val">${res.actualVelocityMs != null ? formatIT(res.actualVelocityMs, 2) + ' m/s' : '—'}</div>
          </div>
        </div>
      </div>
      ${comm && comm.oversized ? '<div class="alert alert-warn">Portata oltre il Ø 2" in tabella: valutare diametri superiori (DN 65+).</div>' : ''}
    `;
  };

  const updateVessel = () => {
    const input = {
      waterVolumeL: container.querySelector('#vs-vi').value,
      tMaxC: container.querySelector('#vs-tmax').value,
      prechargeBar: container.querySelector('#vs-pi').value,
      maxPressureBar: container.querySelector('#vs-pf').value,
      safetyMarginPct: container.querySelector('#vs-margin').value,
    };
    const res = calcExpansionVessel(input);
    snapVessel = { input, res };
    const out = container.querySelector('#vs-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Taglia commerciale vaso consigliata</div>
        <div class="result-main">${res.suggestedVesselL} Litri</div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Volume min. (con marg.)</div><div class="metric-val">${formatIT(res.withMarginL, 2)} L</div></div>
          <div class="metric"><div class="metric-lbl">Dilatazione acqua Ve</div><div class="metric-val">${formatIT(res.expansionVolumeL, 2)} L</div></div>
          <div class="metric"><div class="metric-lbl">Coeff. e</div><div class="metric-val">${formatIT(res.coeffE, 4)}</div></div>
        </div>
      </div>
    `;
  };

  container.querySelectorAll('[data-dt]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#fl-dt').value = b.dataset.dt;
      updateFlow();
    })
  );
  container.querySelectorAll('[data-vel]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#dm-v').value = b.dataset.vel;
      updateDiam();
    })
  );
  container.querySelectorAll('[data-tmax]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#vs-tmax').value = b.dataset.tmax;
      updateVessel();
    })
  );

  container.querySelector('#btn-flow-to-diam').addEventListener('click', () => {
    if (snapFlow?.res?.valid) {
      container.querySelector('#dm-q').value = String(snapFlow.res.flowLmin).replace('.', ',');
      container.querySelector('#dm-qunit').value = 'l_min';
      container.querySelector('#dm-v').value = '0,7';
      updateDiam();
      switchTab('diam');
    }
  });

  ['#fl-p', '#fl-dt'].forEach((s) => container.querySelector(s).addEventListener('input', updateFlow));
  ['#dm-q', '#dm-qunit', '#dm-v', '#dm-mat'].forEach((s) => container.querySelector(s).addEventListener('input', updateDiam));
  ['#vs-vi', '#vs-tmax', '#vs-pi', '#vs-pf', '#vs-margin'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updateVessel)
  );

  updateFlow();
  updateDiam();
  updateVessel();

  await mountActionBar(container.querySelector('#hyd-action-slot'), {
    moduleType: 'hydraulics',
    getSnapshot: () => {
      if (activeTab === 'flow' && snapFlow?.res?.valid) {
        return {
          valid: true,
          title: `Portata ${snapFlow.input.powerKw} kW (ΔT ${snapFlow.input.deltaTC}°C) -> ${snapFlow.res.flowLh} l/h`,
          input: { sub: 'flow', ...snapFlow.input },
          output: snapFlow.res,
          aiSummary: `Portata circuito: potenza ${snapFlow.input.powerKw} kW, ΔT ${snapFlow.input.deltaTC}°C -> ${snapFlow.res.flowLh} l/h (${snapFlow.res.flowLmin} l/min).`,
        };
      }
      if (activeTab === 'diam' && snapDiam?.res?.valid) {
        return {
          valid: true,
          title: `Diametro Øi ≥ ${snapDiam.res.dMinMm} mm (${snapDiam.res.commercial?.label || ''})`,
          input: { sub: 'diameter', ...snapDiam.input },
          output: snapDiam.res,
          aiSummary: `Dimensionamento tubazione: portata ${snapDiam.input.flowValue} ${snapDiam.input.flowUnit}, v=${snapDiam.input.velocityMs} m/s, materiale ${snapDiam.input.material} -> Øi min ${snapDiam.res.dMinMm} mm, suggerito ${snapDiam.res.commercial?.label}.`,
        };
      }
      if (activeTab === 'vessel' && snapVessel?.res?.valid) {
        return {
          valid: true,
          title: `Vaso espansione Vi=${snapVessel.input.waterVolumeL}L -> ${snapVessel.res.suggestedVesselL} L`,
          input: { sub: 'vessel', ...snapVessel.input },
          output: snapVessel.res,
          aiSummary: `Vaso di espansione chiuso: Vi=${snapVessel.input.waterVolumeL} L, Tmax=${snapVessel.input.tMaxC}°C, Pi=${snapVessel.input.prechargeBar} bar, Pf=${snapVessel.input.maxPressureBar} bar -> Vn min ${snapVessel.res.withMarginL} L, taglia commerciale ${snapVessel.res.suggestedVesselL} L.`,
        };
      }
      return { valid: false };
    },
  });
}

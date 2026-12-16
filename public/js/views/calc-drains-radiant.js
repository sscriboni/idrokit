/**
 * Vista RF-03.2 (Scarichi UNI EN 12056 & Pluviali) + RF-01.5 (Pavimento Radiante).
 */
import {
  DRAIN_FIXTURES_DU,
  calcDrainUni12056,
  calcRainwaterDownpipes,
  calcRadiantFloor,
} from '../calc/drains_radiant.js';
import { formatIT } from '../calc/utils.js';
import { mountActionBar, escapeHtml, DISCLAIMER_DM37 } from './ui-helpers.js';

export async function renderDrainsRadiantView(container) {
  let activeTab = 'drain';
  const counts = { wc: 1, lavabo: 2, doccia: 1, lavello: 1 };
  let snapDrain = null;
  let snapRain = null;
  let snapRad = null;

  container.innerHTML = `
    <div class="tabs">
      <button class="tab-btn is-active" data-tab="drain" type="button">Scarichi (EN 12056)</button>
      <button class="tab-btn" data-tab="rain" type="button">Pluviali</button>
      <button class="tab-btn" data-tab="radiant" type="button">Pav. Radiante</button>
    </div>

    <section id="tab-drain" class="card">
      <h2 class="card-title">Diametri di Scarico (UNI EN 12056)</h2>
      <div class="field">
        <label for="dr-k">Coefficiente di frequenza K</label>
        <select id="dr-k" class="select">
          <option value="0,5" selected>0,5 — Residenziale / uso saltuario</option>
          <option value="0,7">0,7 — Uffici / scuole / alberghi</option>
          <option value="1,0">1,0 — Locali pubblici affollati</option>
        </select>
      </div>
      <div id="du-list"></div>
      <div id="du-out"></div>
    </section>

    <section id="tab-rain" class="card" hidden>
      <h2 class="card-title">Pluviali e Acque Meteoriche</h2>
      <div class="grid-2">
        <div class="field">
          <label for="rn-area">Superficie tetto in proiezione (m²)</label>
          <input id="rn-area" class="input" type="text" inputmode="decimal" value="120" />
        </div>
        <div class="field">
          <label for="rn-int">Intensità pioggia (l/s·m²)</label>
          <input id="rn-int" class="input" type="text" inputmode="decimal" value="0,03" />
          <div class="preset-row">
            <button type="button" class="chip" data-ri="0,02">0,02</button>
            <button type="button" class="chip" data-ri="0,03">0,03 (Std)</button>
            <button type="button" class="chip" data-ri="0,05">0,05 (Forte)</button>
          </div>
        </div>
        <div class="field">
          <label for="rn-dn">Diametro pluviale</label>
          <select id="rn-dn" class="select">
            <option value="80">Ø 80 mm (fino a 1,7 l/s)</option>
            <option value="100" selected>Ø 100 mm (fino a 3,2 l/s)</option>
            <option value="120">Ø 120 mm (fino a 5,2 l/s)</option>
          </select>
        </div>
      </div>
      <div id="rn-out"></div>
    </section>

    <section id="tab-radiant" class="card" hidden>
      <h2 class="card-title">Pavimento Radiante — Lunghezza & Circuiti</h2>
      <div class="grid-2">
        <div class="field">
          <label for="rf-area">Superficie locale (m²)</label>
          <input id="rf-area" class="input" type="text" inputmode="decimal" value="28" />
        </div>
        <div class="field">
          <label for="rf-pitch">Passo di posa (cm)</label>
          <input id="rf-pitch" class="input" type="text" inputmode="decimal" value="15" />
          <div class="preset-row">
            <button type="button" class="chip" data-pitch="10">10 cm</button>
            <button type="button" class="chip" data-pitch="15">15 cm</button>
            <button type="button" class="chip" data-pitch="20">20 cm</button>
          </div>
        </div>
        <div class="field">
          <label for="rf-add">Distanza collettore — solo andata (m)</label>
          <input id="rf-add" class="input" type="text" inputmode="decimal" value="6" />
        </div>
        <div class="field">
          <label for="rf-max">Lunghezza max circuito (m)</label>
          <input id="rf-max" class="input" type="text" inputmode="decimal" value="110" />
        </div>
      </div>
      <div id="rf-out"></div>
    </section>

    <div id="dr-action-slot"></div>
    <div class="disclaimer">${DISCLAIMER_DM37}</div>
  `;

  const switchTab = (name) => {
    activeTab = name;
    container.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === name));
    ['drain', 'rain', 'radiant'].forEach((id) => {
      container.querySelector(`#tab-${id}`).hidden = id !== name;
    });
  };
  container.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  const duList = container.querySelector('#du-list');

  const updateDrain = () => {
    const k = container.querySelector('#dr-k').value;
    const res = calcDrainUni12056({ counts, freqFactorK: k });
    snapDrain = { input: { counts: { ...counts }, freqFactorK: k }, res };
    const out = container.querySelector('#du-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${escapeHtml(res.error)}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Diametro scarico consigliato</div>
        <div class="result-main">DN ${res.suggestedDnMm} mm</div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Unità di Scarico (DU)</div><div class="metric-val">${formatIT(res.totalDu, 1)} DU</div></div>
          <div class="metric"><div class="metric-lbl">Portata Qww</div><div class="metric-val">${formatIT(res.flowLs, 2)} l/s</div></div>
        </div>
      </div>
    `;
  };

  const renderDuList = () => {
    duList.textContent = '';
    DRAIN_FIXTURES_DU.forEach((f) => {
      const qty = counts[f.key] || 0;
      const row = document.createElement('div');
      row.className = 'list-item';
      row.style.alignItems = 'center';
      row.innerHTML = `
        <div>
          <strong>${escapeHtml(f.label)}</strong>
          <div style="font-size:0.78rem;color:var(--text-muted);">${formatIT(f.du, 1)} DU cad.</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="icon-btn" data-dec="${f.key}">−</button>
          <strong style="min-width:24px;text-align:center;" data-qty="${f.key}">${qty}</strong>
          <button type="button" class="icon-btn" data-inc="${f.key}">+</button>
        </div>
      `;
      row.querySelector(`[data-dec="${f.key}"]`).addEventListener('click', () => {
        counts[f.key] = Math.max(0, (counts[f.key] || 0) - 1);
        row.querySelector(`[data-qty="${f.key}"]`).textContent = String(counts[f.key]);
        updateDrain();
      });
      row.querySelector(`[data-inc="${f.key}"]`).addEventListener('click', () => {
        counts[f.key] = (counts[f.key] || 0) + 1;
        row.querySelector(`[data-qty="${f.key}"]`).textContent = String(counts[f.key]);
        updateDrain();
      });
      duList.appendChild(row);
    });
  };

  const updateRain = () => {
    const input = {
      roofAreaM2: container.querySelector('#rn-area').value,
      rainIntensityLsM2: container.querySelector('#rn-int').value,
      downpipeDnMm: container.querySelector('#rn-dn').value,
    };
    const res = calcRainwaterDownpipes(input);
    snapRain = { input, res };
    const out = container.querySelector('#rn-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${escapeHtml(res.error)}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Pluviali minimi necessari</div>
        <div class="result-main">${res.minDownpipes} × Ø ${res.downpipeDnMm} mm</div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Portata meteorica</div><div class="metric-val">${formatIT(res.flowLs, 2)} l/s</div></div>
          <div class="metric"><div class="metric-lbl">Portata (l/min)</div><div class="metric-val">${formatIT(res.flowLmin, 0)} l/min</div></div>
        </div>
      </div>
    `;
  };

  const updateRadiant = () => {
    const input = {
      areaM2: container.querySelector('#rf-area').value,
      pitchCm: container.querySelector('#rf-pitch').value,
      adductionLengthM: container.querySelector('#rf-add').value,
      maxLoopLengthM: container.querySelector('#rf-max').value,
    };
    const res = calcRadiantFloor(input);
    snapRad = { input, res };
    const out = container.querySelector('#rf-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${escapeHtml(res.error)}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Suddivisione circuiti consigliata</div>
        <div class="result-main">${res.circuits} ${res.circuits === 1 ? 'circuito' : 'circuiti'} <small>(~${formatIT(res.lengthPerCircuitM, 0)} m cad.)</small></div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Tubo totale</div><div class="metric-val">${formatIT(res.totalPipeM, 0)} m</div></div>
          <div class="metric"><div class="metric-lbl">Sola serpentina</div><div class="metric-val">${formatIT(res.serpentineM, 0)} m</div></div>
          <div class="metric"><div class="metric-lbl">Acqua stimata (Øi 13)</div><div class="metric-val">${formatIT(res.waterVolumeL, 1)} L</div></div>
        </div>
      </div>
    `;
  };

  container.querySelector('#dr-k').addEventListener('input', updateDrain);
  ['#rn-area', '#rn-int', '#rn-dn'].forEach((s) => container.querySelector(s).addEventListener('input', updateRain));
  ['#rf-area', '#rf-pitch', '#rf-add', '#rf-max'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updateRadiant)
  );

  container.querySelectorAll('[data-ri]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#rn-int').value = b.dataset.ri;
      updateRain();
    })
  );
  container.querySelectorAll('[data-pitch]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#rf-pitch').value = b.dataset.pitch;
      updateRadiant();
    })
  );

  renderDuList();
  updateDrain();
  updateRain();
  updateRadiant();

  await mountActionBar(container.querySelector('#dr-action-slot'), {
    moduleType: 'drains_radiant',
    getSnapshot: () => {
      if (activeTab === 'drain' && snapDrain?.res?.valid) {
        return {
          valid: true,
          title: `Scarico EN 12056: ${snapDrain.res.totalDu} DU -> DN ${snapDrain.res.suggestedDnMm}`,
          input: { sub: 'drain', ...snapDrain.input },
          output: snapDrain.res,
          aiSummary: `Dimensionamento scarico UNI EN 12056: ${snapDrain.res.totalDu} DU, Qww=${snapDrain.res.flowLs} l/s, diametro suggerito DN ${snapDrain.res.suggestedDnMm} mm.`,
        };
      }
      if (activeTab === 'rain' && snapRain?.res?.valid) {
        return {
          valid: true,
          title: `Pluviali ${snapRain.input.roofAreaM2} m² -> ${snapRain.res.minDownpipes}×Ø${snapRain.res.downpipeDnMm}`,
          input: { sub: 'rain', ...snapRain.input },
          output: snapRain.res,
          aiSummary: `Dimensionamento pluviali per tetto ${snapRain.input.roofAreaM2} m² (intensità ${snapRain.input.rainIntensityLsM2} l/s·m²): portata ${snapRain.res.flowLs} l/s, consigliati ${snapRain.res.minDownpipes} pluviali Ø${snapRain.res.downpipeDnMm}.`,
        };
      }
      if (activeTab === 'radiant' && snapRad?.res?.valid) {
        return {
          valid: true,
          title: `Radiante ${snapRad.input.areaM2} m² (passo ${snapRad.input.pitchCm}) -> ${snapRad.res.circuits} circ. (${snapRad.res.totalPipeM} m)`,
          input: { sub: 'radiant', ...snapRad.input },
          output: snapRad.res,
          aiSummary: `Pavimento radiante ${snapRad.input.areaM2} m², passo ${snapRad.input.pitchCm} cm: ${snapRad.res.circuits} circuiti da ~${snapRad.res.lengthPerCircuitM} m (totale ${snapRad.res.totalPipeM} m, acqua ${snapRad.res.waterVolumeL} L).`,
        };
      }
      return { valid: false };
    },
  });
}

/**
 * Vista RF-04.1 (Reti Gas multi-tratta UNI 7129 — Renouard) + RF-04.2 (Ventilazione locali).
 */
import { calcGasNetworkRenouard, calcVentilationOpening } from '../calc/gas_network.js';
import { formatIT } from '../calc/utils.js';
import { mountActionBar, escapeHtml, DISCLAIMER_DM37 } from './ui-helpers.js';

export async function renderGasNetworkView(container) {
  let activeTab = 'renouard';
  let segments = [
    { name: 'Montante', powerKw: '32', lengthM: '10', innerMm: '22' },
    { name: 'Deriv. Caldaia', powerKw: '24', lengthM: '6', innerMm: '18' },
  ];
  let snapNet = null;
  let snapVent = null;

  container.innerHTML = `
    <div class="tabs">
      <button class="tab-btn is-active" data-tab="renouard" type="button">Rete Gas (UNI 7129)</button>
      <button class="tab-btn" data-tab="vent" type="button">Ventilazione Locali</button>
    </div>

    <section id="tab-renouard" class="card">
      <div class="card-title">
        <span>Perdita di Carico Multi-Tratta (Renouard)</span>
        <button id="btn-add-gseg" class="btn btn-secondary btn-sm" type="button">+ Tratta</button>
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="gn-gas">Tipo Gas</label>
          <select id="gn-gas" class="select">
            <option value="metano">Metano (limite 1,0 mbar)</option>
            <option value="gpl">GPL (limite 2,0 mbar)</option>
          </select>
        </div>
        <div class="field">
          <label for="gn-eq">Fattore L. virtuale (default 1,2)</label>
          <input id="gn-eq" class="input" type="text" inputmode="decimal" value="1,2" />
        </div>
      </div>
      <div id="gseg-list"></div>
      <div id="gn-out"></div>
    </section>

    <section id="tab-vent" class="card" hidden>
      <h2 class="card-title">Aperture di Ventilazione (UNI 7129)</h2>
      <div class="grid-2">
        <div class="field">
          <label for="vn-kw">Portata termica totale (kW)</label>
          <input id="vn-kw" class="input" type="text" inputmode="decimal" value="24" />
        </div>
        <div class="field">
          <label for="vn-safe">Sicurezza mancanza fiamma</label>
          <select id="vn-safe" class="select">
            <option value="yes">Presente (min 100 cm²)</option>
            <option value="no">Assente / piano cottura vecchio (min 200 cm²)</option>
          </select>
        </div>
      </div>
      <div id="vn-out"></div>
    </section>

    <div id="gn-action-slot"></div>
    <div class="disclaimer">${DISCLAIMER_DM37}</div>
  `;

  const switchTab = (name) => {
    activeTab = name;
    container.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === name));
    container.querySelector('#tab-renouard').hidden = name !== 'renouard';
    container.querySelector('#tab-vent').hidden = name !== 'vent';
  };
  container.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  const segList = container.querySelector('#gseg-list');

  const updateNetwork = () => {
    const input = {
      gasType: container.querySelector('#gn-gas').value,
      eqFactor: container.querySelector('#gn-eq').value,
      segments,
    };
    const res = calcGasNetworkRenouard(input);
    snapNet = { input, res };
    const out = container.querySelector('#gn-out');

    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${escapeHtml(res.error)}</div>`;
      return;
    }

    const badgeCls = res.compliant ? 'status-ok' : 'status-danger';
    const badgeLbl = res.compliant ? 'CONFORME' : 'FUORI LIMITE';

    out.innerHTML = `
      <div class="result-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <div class="metric-lbl">Caduta di pressione totale Δp</div>
            <div class="result-main">${formatIT(res.totalDeltaPMbar, 3)} mbar <small>/ max ${formatIT(res.maxDeltaPMbar, 1)}</small></div>
          </div>
          <span class="status-pill ${badgeCls}">${badgeLbl}</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Tratta</th><th>Q (m³/h)</th><th>Leq (m)</th><th>Øi (mm)</th><th>Δp (mbar)</th></tr>
            </thead>
            <tbody>
              ${res.segments
                .map(
                  (s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.name)}</strong></td>
                    <td>${formatIT(s.flowM3h, 2)}</td>
                    <td>${formatIT(s.eqLengthM, 1)}</td>
                    <td>${formatIT(s.innerMm, 1)}</td>
                    <td><strong>${formatIT(s.deltaPMbar, 3)}</strong></td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
      ${
        !res.compliant
          ? `<div class="alert alert-danger">Limite superato: la tratta più penalizzante è <strong>${escapeHtml(res.worstSegmentName)}</strong>. Valuta di aumentarne il diametro interno.</div>`
          : ''
      }
    `;
  };

  const renderSegments = () => {
    segList.textContent = '';
    segments.forEach((seg, idx) => {
      const box = document.createElement('div');
      box.className = 'card';
      box.style.padding = '10px';
      box.style.marginBottom = '8px';
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <input class="input s-name" type="text" value="${escapeHtml(seg.name)}" placeholder="Nome tratta" style="min-height:40px;" />
          <button type="button" class="icon-btn" aria-label="Rimuovi tratta" ${segments.length === 1 ? 'disabled' : ''}>✕</button>
        </div>
        <div class="grid-2" style="grid-template-columns:repeat(3,minmax(0,1fr));">
          <div class="field" style="margin:0;">
            <label>kW</label>
            <input class="input s-kw" type="text" inputmode="decimal" value="${escapeHtml(seg.powerKw)}" />
          </div>
          <div class="field" style="margin:0;">
            <label>L (m)</label>
            <input class="input s-len" type="text" inputmode="decimal" value="${escapeHtml(seg.lengthM)}" />
          </div>
          <div class="field" style="margin:0;">
            <label>Øi (mm)</label>
            <input class="input s-di" type="text" inputmode="decimal" value="${escapeHtml(seg.innerMm)}" />
          </div>
        </div>
      `;
      box.querySelector('.s-name').addEventListener('input', (e) => {
        segments[idx].name = e.target.value;
        updateNetwork();
      });
      box.querySelector('.s-kw').addEventListener('input', (e) => {
        segments[idx].powerKw = e.target.value;
        updateNetwork();
      });
      box.querySelector('.s-len').addEventListener('input', (e) => {
        segments[idx].lengthM = e.target.value;
        updateNetwork();
      });
      box.querySelector('.s-di').addEventListener('input', (e) => {
        segments[idx].innerMm = e.target.value;
        updateNetwork();
      });
      box.querySelector('button').addEventListener('click', () => {
        if (segments.length > 1) {
          segments.splice(idx, 1);
          renderSegments();
          updateNetwork();
        }
      });
      segList.appendChild(box);
    });
  };

  const updateVent = () => {
    const input = {
      totalPowerKw: container.querySelector('#vn-kw').value,
      noFlameSafety: container.querySelector('#vn-safe').value === 'no',
    };
    const res = calcVentilationOpening(input);
    snapVent = { input, res };
    const out = container.querySelector('#vn-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${escapeHtml(res.error)}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Sezione netta minima richiesta</div>
        <div class="result-main">${formatIT(res.requiredNetCm2, 0)} cm²</div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Foro Ø netto eq.</div><div class="metric-val">Ø ${res.eqDiameterMm} mm</div></div>
          <div class="metric"><div class="metric-lbl">Tubo con rete (~80%)</div><div class="metric-val">Ø ${res.grossDiameterMm} mm</div></div>
          <div class="metric"><div class="metric-lbl">Griglia consigliata</div><div class="metric-val">${res.suggestedGrille}</div></div>
        </div>
      </div>
      ${res.minimumApplied ? '<div class="alert">Applicata la soglia minima normativa UNI 7129.</div>' : ''}
    `;
  };

  container.querySelector('#btn-add-gseg').addEventListener('click', () => {
    segments.push({ name: `Tratta ${segments.length + 1}`, powerKw: '10', lengthM: '4', innerMm: '16' });
    renderSegments();
    updateNetwork();
  });

  ['#gn-gas', '#gn-eq'].forEach((s) => container.querySelector(s).addEventListener('input', updateNetwork));
  ['#vn-kw', '#vn-safe'].forEach((s) => container.querySelector(s).addEventListener('input', updateVent));

  renderSegments();
  updateNetwork();
  updateVent();

  await mountActionBar(container.querySelector('#gn-action-slot'), {
    moduleType: 'gas_uni7129',
    getSnapshot: () => {
      if (activeTab === 'renouard' && snapNet?.res?.valid) {
        return {
          valid: true,
          title: `Rete Gas UNI 7129 (${snapNet.res.gasLabel}): Δp=${snapNet.res.totalDeltaPMbar} mbar (${snapNet.res.compliant ? 'OK' : 'KO'})`,
          input: snapNet.input,
          output: snapNet.res,
          aiSummary: `Verifica rete gas UNI 7129 (${snapNet.res.gasLabel}): ${snapNet.res.segments.length} tratte, caduta totale ${snapNet.res.totalDeltaPMbar} mbar (limite ${snapNet.res.maxDeltaPMbar} mbar), esito ${snapNet.res.compliant ? 'CONFORME' : 'FUORI LIMITE'}, tratta più critica: ${snapNet.res.worstSegmentName}.`,
        };
      }
      if (activeTab === 'vent' && snapVent?.res?.valid) {
        return {
          valid: true,
          title: `Ventilazione ${snapVent.input.totalPowerKw} kW -> ${snapVent.res.requiredNetCm2} cm² (Ø ${snapVent.res.grossDiameterMm} mm)`,
          input: snapVent.input,
          output: snapVent.res,
          aiSummary: `Ventilazione locale UNI 7129 per ${snapVent.input.totalPowerKw} kW: sezione netta ${snapVent.res.requiredNetCm2} cm², foro equivalente Ø${snapVent.res.eqDiameterMm} mm, griglia ${snapVent.res.suggestedGrille}.`,
        };
      }
      return { valid: false };
    },
  });
}

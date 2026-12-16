/**
 * Vista RF-02.1 (UC UNI 9182) + RF-02.3 (Verifica pressione) + RF-02.4 (Bollitore ACS & vaso sanitario).
 */
import {
  SANITARY_FIXTURES_UC,
  calcSanitaryLoadUni9182,
  calcAvailablePressure,
  calcDhwBoilerAndVessel,
} from '../calc/sanitary.js';
import { PIPE_MATERIALS } from '../calc/converter.js';
import { formatIT } from '../calc/utils.js';
import { mountActionBar, escapeHtml, DISCLAIMER_DM37 } from './ui-helpers.js';

export async function renderSanitaryView(container) {
  let activeTab = 'uc';
  const counts = {
    wc_cassetta: 1,
    lavabo: 1,
    bidet: 1,
    doccia: 1,
    lavello: 1,
    lavatrice: 1,
  };
  let snapUc = null;
  let snapPres = null;
  let snapDhw = null;

  container.innerHTML = `
    <div class="tabs">
      <button class="tab-btn is-active" data-tab="uc" type="button">UC (UNI 9182)</button>
      <button class="tab-btn" data-tab="pres" type="button">Pressione</button>
      <button class="tab-btn" data-tab="dhw" type="button">Bollitore ACS</button>
    </div>

    <section id="tab-uc" class="card">
      <h2 class="card-title">Unità di Carico & Portata (UNI 9182)</h2>
      <div class="field">
        <label for="uc-mat">Materiale tubazione</label>
        <select id="uc-mat" class="select">
          ${PIPE_MATERIALS.map((m) => `<option value="${m.key}">${m.label}</option>`).join('')}
        </select>
      </div>
      <div id="uc-list"></div>
      <div id="uc-out"></div>
    </section>

    <section id="tab-pres" class="card" hidden>
      <h2 class="card-title">Verifica Pressione Residua</h2>
      <div class="grid-2">
        <div class="field">
          <label for="pr-net">Pressione di rete (bar)</label>
          <input id="pr-net" class="input" type="text" inputmode="decimal" value="3,5" />
        </div>
        <div class="field">
          <label for="pr-h">Dislivello geodetico H (m)</label>
          <input id="pr-h" class="input" type="text" inputmode="decimal" value="9" />
        </div>
        <div class="field">
          <label for="pr-len">Lunghezza tubazione (m)</label>
          <input id="pr-len" class="input" type="text" inputmode="decimal" value="25" />
        </div>
        <div class="field">
          <label for="pr-j">Perdita unitaria J (mbar/m)</label>
          <input id="pr-j" class="input" type="text" inputmode="decimal" value="15" />
        </div>
        <div class="field">
          <label for="pr-loc">Perdite localizzate (%)</label>
          <input id="pr-loc" class="input" type="text" inputmode="decimal" value="30" />
        </div>
        <div class="field">
          <label for="pr-min">Soglia minima richiesta (bar)</label>
          <input id="pr-min" class="input" type="text" inputmode="decimal" value="1,5" />
        </div>
      </div>
      <div id="pr-out"></div>
    </section>

    <section id="tab-dhw" class="card" hidden>
      <h2 class="card-title">Bollitore ACS & Vaso Sanitario</h2>
      <div class="grid-2">
        <div class="field">
          <label for="dhw-occ">Numero occupanti</label>
          <input id="dhw-occ" class="input" type="text" inputmode="decimal" value="4" />
        </div>
        <div class="field">
          <label for="dhw-bath">Numero bagni</label>
          <input id="dhw-bath" class="input" type="text" inputmode="decimal" value="2" />
        </div>
        <div class="field">
          <label for="dhw-prof">Profilo utilizzo</label>
          <select id="dhw-prof" class="select">
            <option value="basso">Basso (35 L/persona)</option>
            <option value="medio" selected>Medio residenziale (50 L/persona)</option>
            <option value="alto">Alto comfort / vasche (65 L/persona)</option>
          </select>
        </div>
        <div class="field">
          <label for="dhw-pi">Precarica vaso sanitario Pi (bar)</label>
          <input id="dhw-pi" class="input" type="text" inputmode="decimal" value="3,0" />
        </div>
        <div class="field">
          <label for="dhw-ps">Valvola sicurezza Ps (bar)</label>
          <input id="dhw-ps" class="input" type="text" inputmode="decimal" value="6,0" />
        </div>
      </div>
      <div id="dhw-out"></div>
    </section>

    <div id="san-action-slot"></div>
    <div class="disclaimer">${DISCLAIMER_DM37}</div>
  `;

  const switchTab = (name) => {
    activeTab = name;
    container.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === name));
    ['uc', 'pres', 'dhw'].forEach((id) => {
      container.querySelector(`#tab-${id}`).hidden = id !== name;
    });
  };
  container.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  const ucList = container.querySelector('#uc-list');

  const updateUc = () => {
    const material = container.querySelector('#uc-mat').value;
    const res = calcSanitaryLoadUni9182(counts, material);
    snapUc = { input: { counts: { ...counts }, material }, res };
    const out = container.querySelector('#uc-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${escapeHtml(res.error)}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Portata di progetto contemporanea</div>
        <div class="result-main">${formatIT(res.peakFlowLmin, 1)} l/min <small>(${formatIT(res.peakFlowLs, 3)} l/s)</small></div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Totale UC</div><div class="metric-val">${formatIT(res.totalUc, 1)} UC</div></div>
          <div class="metric"><div class="metric-lbl">Øi min (1,5 m/s)</div><div class="metric-val">${formatIT(res.dMinMm, 1)} mm</div></div>
          <div class="metric"><div class="metric-lbl">Tubo consigliato</div><div class="metric-val">${res.commercial ? res.commercial.label : '—'}</div></div>
        </div>
      </div>
    `;
  };

  const renderFixtures = () => {
    ucList.textContent = '';
    SANITARY_FIXTURES_UC.forEach((f) => {
      const qty = counts[f.key] || 0;
      const row = document.createElement('div');
      row.className = 'list-item';
      row.style.alignItems = 'center';
      row.innerHTML = `
        <div>
          <strong>${escapeHtml(f.label)}</strong>
          <div style="font-size:0.78rem;color:var(--text-muted);">${formatIT(f.uc, 1)} UC cad.</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="icon-btn" data-dec="${f.key}" aria-label="Riduci">−</button>
          <strong style="min-width:24px;text-align:center;" data-qty="${f.key}">${qty}</strong>
          <button type="button" class="icon-btn" data-inc="${f.key}" aria-label="Aumenta">+</button>
        </div>
      `;
      row.querySelector(`[data-dec="${f.key}"]`).addEventListener('click', () => {
        counts[f.key] = Math.max(0, (counts[f.key] || 0) - 1);
        row.querySelector(`[data-qty="${f.key}"]`).textContent = String(counts[f.key]);
        updateUc();
      });
      row.querySelector(`[data-inc="${f.key}"]`).addEventListener('click', () => {
        counts[f.key] = (counts[f.key] || 0) + 1;
        row.querySelector(`[data-qty="${f.key}"]`).textContent = String(counts[f.key]);
        updateUc();
      });
      ucList.appendChild(row);
    });
  };

  const updatePres = () => {
    const input = {
      networkBar: container.querySelector('#pr-net').value,
      heightDiffM: container.querySelector('#pr-h').value,
      pipeLengthM: container.querySelector('#pr-len').value,
      unitLossMbarPerM: container.querySelector('#pr-j').value,
      localLossPct: container.querySelector('#pr-loc').value,
      minRequiredBar: container.querySelector('#pr-min').value,
    };
    const res = calcAvailablePressure(input);
    snapPres = { input, res };
    const out = container.querySelector('#pr-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${escapeHtml(res.error)}</div>`;
      return;
    }
    const pillCls = res.status === 'OK' ? 'status-ok' : res.status === 'LIMITE' ? 'status-warn' : 'status-danger';
    out.innerHTML = `
      <div class="result-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <div class="metric-lbl">Pressione residua all'utenza</div>
            <div class="result-main">${formatIT(res.residualBar, 2)} bar</div>
          </div>
          <span class="status-pill ${pillCls}">${res.status}</span>
        </div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Dislivello</div><div class="metric-val">−${formatIT(res.geodeticBar, 2)} bar</div></div>
          <div class="metric"><div class="metric-lbl">Distribuite</div><div class="metric-val">−${formatIT(res.distributedBar, 2)} bar</div></div>
          <div class="metric"><div class="metric-lbl">Localizzate</div><div class="metric-val">−${formatIT(res.localizedBar, 2)} bar</div></div>
        </div>
        <p style="margin:8px 0 0;font-size:0.86rem;">${escapeHtml(res.note)}</p>
      </div>
    `;
  };

  const updateDhw = () => {
    const input = {
      occupants: container.querySelector('#dhw-occ').value,
      bathrooms: container.querySelector('#dhw-bath').value,
      usageProfile: container.querySelector('#dhw-prof').value,
      prechargeBar: container.querySelector('#dhw-pi').value,
      safetyValveBar: container.querySelector('#dhw-ps').value,
    };
    const res = calcDhwBoilerAndVessel(input);
    snapDhw = { input, res };
    const out = container.querySelector('#dhw-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${escapeHtml(res.error)}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Bollitore ACS / Vaso Sanitario consigliati</div>
        <div class="result-main">${res.suggestedBoilerL} L <small>/ Vaso ${res.suggestedVesselL} L</small></div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Stima fabbisogno</div><div class="metric-val">${res.estimatedBoilerL} L</div></div>
          <div class="metric"><div class="metric-lbl">Dilatazione (10→60°C)</div><div class="metric-val">${formatIT(res.expansionL, 2)} L</div></div>
          <div class="metric"><div class="metric-lbl">Vaso min. teorico</div><div class="metric-val">${formatIT(res.minVesselL, 2)} L</div></div>
        </div>
      </div>
    `;
  };

  container.querySelector('#uc-mat').addEventListener('input', updateUc);
  ['#pr-net', '#pr-h', '#pr-len', '#pr-j', '#pr-loc', '#pr-min'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updatePres)
  );
  ['#dhw-occ', '#dhw-bath', '#dhw-prof', '#dhw-pi', '#dhw-ps'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updateDhw)
  );

  renderFixtures();
  updateUc();
  updatePres();
  updateDhw();

  await mountActionBar(container.querySelector('#san-action-slot'), {
    moduleType: 'sanitary_uni9182',
    getSnapshot: () => {
      if (activeTab === 'uc' && snapUc?.res?.valid) {
        return {
          valid: true,
          title: `Sanitario UNI 9182: ${snapUc.res.totalUc} UC -> ${snapUc.res.peakFlowLmin} l/min (${snapUc.res.commercial?.label || ''})`,
          input: { sub: 'uc', ...snapUc.input },
          output: snapUc.res,
          aiSummary: `Calcolo sanitario UNI 9182: ${snapUc.res.totalUc} UC totali, portata di punta ${snapUc.res.peakFlowLmin} l/min (${snapUc.res.peakFlowLs} l/s), tubo suggerito ${snapUc.res.commercial?.label}.`,
        };
      }
      if (activeTab === 'pres' && snapPres?.res?.valid) {
        return {
          valid: true,
          title: `Pressione residua: ${snapPres.res.residualBar} bar (${snapPres.res.status})`,
          input: { sub: 'pressure', ...snapPres.input },
          output: snapPres.res,
          aiSummary: `Verifica pressione disponibile: rete ${snapPres.input.networkBar} bar, dislivello ${snapPres.input.heightDiffM} m, lunghezza ${snapPres.input.pipeLengthM} m -> residua ${snapPres.res.residualBar} bar (${snapPres.res.status}).`,
        };
      }
      if (activeTab === 'dhw' && snapDhw?.res?.valid) {
        return {
          valid: true,
          title: `ACS ${snapDhw.input.occupants} pers.: Bollitore ${snapDhw.res.suggestedBoilerL} L + Vaso ${snapDhw.res.suggestedVesselL} L`,
          input: { sub: 'dhw', ...snapDhw.input },
          output: snapDhw.res,
          aiSummary: `Dimensionamento ACS (${snapDhw.input.occupants} occupanti, ${snapDhw.input.bathrooms} bagni): bollitore ${snapDhw.res.suggestedBoilerL} L, vaso espansione sanitario ${snapDhw.res.suggestedVesselL} L.`,
        };
      }
      return { valid: false };
    },
  });
}

/**
 * Vista RF-01.1 (Fabbisogno termico) + RF-01.2 (Radiatori ΔT EN 442) + RF-04.4 (Climatizzazione BTU/h).
 */
import {
  THERMAL_COEFF_PRESETS,
  EXPOSURE_FACTORS,
  calcThermalLoad,
  calcRadiatorSizing,
  calcCoolingBtu,
} from '../calc/heating.js';
import { formatIT } from '../calc/utils.js';
import { mountActionBar, DISCLAIMER_DM37 } from './ui-helpers.js';

export async function renderHeatingView(container) {
  let activeTab = 'load';
  let snapLoad = null;
  let snapRad = null;
  let snapCool = null;

  container.innerHTML = `
    <div class="tabs">
      <button class="tab-btn is-active" data-tab="load" type="button">Fabbisogno</button>
      <button class="tab-btn" data-tab="rad" type="button">Radiatori ΔT</button>
      <button class="tab-btn" data-tab="cool" type="button">Clima BTU</button>
    </div>

    <section id="tab-load" class="card">
      <h2 class="card-title">Fabbisogno Termico Volumetrico</h2>
      <div class="grid-2">
        <div class="field">
          <label for="th-l">Lunghezza (m)</label>
          <input id="th-l" class="input" type="text" inputmode="decimal" value="5" />
        </div>
        <div class="field">
          <label for="th-w">Larghezza (m)</label>
          <input id="th-w" class="input" type="text" inputmode="decimal" value="4" />
        </div>
        <div class="field">
          <label for="th-h">Altezza (m)</label>
          <input id="th-h" class="input" type="text" inputmode="decimal" value="2,7" />
        </div>
        <div class="field">
          <label for="th-c">Coefficiente (W/m³)</label>
          <select id="th-c" class="select">
            ${THERMAL_COEFF_PRESETS.map(
              (p) => `<option value="${p.value}" ${p.value === 35 ? 'selected' : ''}>${p.label}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div id="th-out"></div>
      <div class="btn-row">
        <button id="btn-copy-to-rad" class="btn btn-secondary btn-sm" type="button">Usa potenza nei Radiatori →</button>
      </div>
    </section>

    <section id="tab-rad" class="card" hidden>
      <h2 class="card-title">Dimensionamento Radiatori (EN 442)</h2>
      <div class="grid-2">
        <div class="field">
          <label for="rad-req">Potenza richiesta locale (W)</label>
          <input id="rad-req" class="input" type="text" inputmode="decimal" value="1890" />
        </div>
        <div class="field">
          <label for="rad-phi50">Resa 1 elemento a ΔT50 (W)</label>
          <input id="rad-phi50" class="input" type="text" inputmode="decimal" value="180" />
        </div>
        <div class="field">
          <label for="rad-tm">Temp. Mandata (°C)</label>
          <input id="rad-tm" class="input" type="text" inputmode="decimal" value="65" />
        </div>
        <div class="field">
          <label for="rad-tr">Temp. Ritorno (°C)</label>
          <input id="rad-tr" class="input" type="text" inputmode="decimal" value="55" />
        </div>
        <div class="field">
          <label for="rad-ta">Temp. Ambiente (°C)</label>
          <input id="rad-ta" class="input" type="text" inputmode="decimal" value="20" />
        </div>
        <div class="field">
          <label for="rad-n">Esponente caratteristico n</label>
          <input id="rad-n" class="input" type="text" inputmode="decimal" value="1,3" />
        </div>
      </div>
      <div id="rad-out"></div>
    </section>

    <section id="tab-cool" class="card" hidden>
      <h2 class="card-title">Stima Climatizzazione (BTU/h)</h2>
      <div class="grid-2">
        <div class="field">
          <label for="cl-vol">Volume locale (m³)</label>
          <input id="cl-vol" class="input" type="text" inputmode="decimal" value="54" />
        </div>
        <div class="field">
          <label for="cl-exp">Esposizione</label>
          <select id="cl-exp" class="select">
            ${Object.entries(EXPOSURE_FACTORS)
              .map(([k, v]) => `<option value="${k}" ${k === 'est_ovest' ? 'selected' : ''}>${v.label}</option>`)
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="cl-win">Superficie vetrate (m²)</label>
          <input id="cl-win" class="input" type="text" inputmode="decimal" value="2,5" />
        </div>
        <div class="field">
          <label for="cl-occ">Numero persone</label>
          <input id="cl-occ" class="input" type="text" inputmode="decimal" value="2" />
        </div>
        <div class="field">
          <label for="cl-extra">Carichi extra / elettrodomestici (W)</label>
          <input id="cl-extra" class="input" type="text" inputmode="decimal" value="0" />
        </div>
      </div>
      <div id="cl-out"></div>
    </section>

    <div id="heat-action-slot"></div>
    <div class="disclaimer">${DISCLAIMER_DM37}</div>
  `;

  const switchTab = (name) => {
    activeTab = name;
    container.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === name));
    ['load', 'rad', 'cool'].forEach((id) => {
      container.querySelector(`#tab-${id}`).hidden = id !== name;
    });
  };
  container.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  const updateLoad = () => {
    const input = {
      lengthM: container.querySelector('#th-l').value,
      widthM: container.querySelector('#th-w').value,
      heightM: container.querySelector('#th-h').value,
      coeffWPerM3: container.querySelector('#th-c').value,
    };
    const res = calcThermalLoad(input);
    snapLoad = { input, res };
    const out = container.querySelector('#th-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Potenza termica richiesta</div>
        <div class="result-main">${formatIT(res.powerW, 0)} W <small>(${formatIT(res.powerKw, 2)} kW)</small></div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Volume</div><div class="metric-val">${formatIT(res.volumeM3, 1)} m³</div></div>
          <div class="metric"><div class="metric-lbl">Superficie</div><div class="metric-val">${formatIT(res.areaM2, 1)} m²</div></div>
          <div class="metric"><div class="metric-lbl">kcal/h</div><div class="metric-val">${formatIT(res.powerKcalH, 0)}</div></div>
        </div>
      </div>
    `;
  };

  const updateRad = () => {
    const input = {
      requiredW: container.querySelector('#rad-req').value,
      yieldDt50W: container.querySelector('#rad-phi50').value,
      tFlowC: container.querySelector('#rad-tm').value,
      tReturnC: container.querySelector('#rad-tr').value,
      tRoomC: container.querySelector('#rad-ta').value,
      exponentN: container.querySelector('#rad-n').value,
    };
    const res = calcRadiatorSizing(input);
    snapRad = { input, res };
    const out = container.querySelector('#rad-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Elementi necessari (arrotondati per eccesso)</div>
        <div class="result-main">${res.elements} elementi</div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">ΔT effettivo</div><div class="metric-val">${formatIT(res.dtEff, 1)} °C</div></div>
          <div class="metric"><div class="metric-lbl">Resa reale / elem.</div><div class="metric-val">${formatIT(res.elementYieldW, 1)} W</div></div>
          <div class="metric"><div class="metric-lbl">Resa totale</div><div class="metric-val">${formatIT(res.totalYieldW, 0)} W</div></div>
        </div>
      </div>
    `;
  };

  const updateCool = () => {
    const input = {
      volumeM3: container.querySelector('#cl-vol').value,
      exposure: container.querySelector('#cl-exp').value,
      windowAreaM2: container.querySelector('#cl-win').value,
      occupants: container.querySelector('#cl-occ').value,
      extraLoadW: container.querySelector('#cl-extra').value,
    };
    const res = calcCoolingBtu(input);
    snapCool = { input, res };
    const out = container.querySelector('#cl-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Taglia split consigliata</div>
        <div class="result-main">${formatIT(res.suggestedSplitBtu, 0)} BTU/h</div>
        <div class="result-grid">
          <div class="metric"><div class="metric-lbl">Fabbisogno stimato</div><div class="metric-val">${formatIT(res.totalBtu, 0)} BTU/h</div></div>
          <div class="metric"><div class="metric-lbl">Potenza frigorifera</div><div class="metric-val">${formatIT(res.coolingKw, 2)} kW</div></div>
        </div>
      </div>
      ${res.multiSplitRecommended ? '<div class="alert alert-warn">Carico elevato (> 24.000 BTU/h): valuta 2 unità interne o sistema canalizzato.</div>' : ''}
    `;
  };

  container.querySelector('#btn-copy-to-rad').addEventListener('click', () => {
    if (snapLoad?.res?.valid) {
      container.querySelector('#rad-req').value = String(snapLoad.res.powerW);
      container.querySelector('#cl-vol').value = String(snapLoad.res.volumeM3);
      updateRad();
      updateCool();
      switchTab('rad');
    }
  });

  ['#th-l', '#th-w', '#th-h', '#th-c'].forEach((s) => container.querySelector(s).addEventListener('input', updateLoad));
  ['#rad-req', '#rad-phi50', '#rad-tm', '#rad-tr', '#rad-ta', '#rad-n'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updateRad)
  );
  ['#cl-vol', '#cl-exp', '#cl-win', '#cl-occ', '#cl-extra'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updateCool)
  );

  updateLoad();
  updateRad();
  updateCool();

  await mountActionBar(container.querySelector('#heat-action-slot'), {
    moduleType: 'heating',
    getSnapshot: () => {
      if (activeTab === 'load' && snapLoad?.res?.valid) {
        return {
          valid: true,
          title: `Fabbisogno ${snapLoad.res.volumeM3} m³ -> ${snapLoad.res.powerW} W`,
          input: { sub: 'load', ...snapLoad.input },
          output: snapLoad.res,
          aiSummary: `Fabbisogno termico locale ${snapLoad.res.volumeM3} m³ con coefficiente ${snapLoad.input.coeffWPerM3} W/m³: ${snapLoad.res.powerW} W (${snapLoad.res.powerKw} kW).`,
        };
      }
      if (activeTab === 'rad' && snapRad?.res?.valid) {
        return {
          valid: true,
          title: `Radiatore ΔT${snapRad.res.dtEff}°C -> ${snapRad.res.elements} elem. (${snapRad.res.totalYieldW} W)`,
          input: { sub: 'radiator', ...snapRad.input },
          output: snapRad.res,
          aiSummary: `Dimensionamento radiatore EN 442: richiesti ${snapRad.input.requiredW} W, elemento da ${snapRad.input.yieldDt50W} W a ΔT50, mandata ${snapRad.input.tFlowC}°C / ritorno ${snapRad.input.tReturnC}°C / amb ${snapRad.input.tRoomC}°C (ΔT=${snapRad.res.dtEff}°C) -> ${snapRad.res.elements} elementi, resa ${snapRad.res.totalYieldW} W.`,
        };
      }
      if (activeTab === 'cool' && snapCool?.res?.valid) {
        return {
          valid: true,
          title: `Clima ${snapCool.input.volumeM3} m³ -> Split ${snapCool.res.suggestedSplitBtu} BTU/h`,
          input: { sub: 'cooling', ...snapCool.input },
          output: snapCool.res,
          aiSummary: `Stima climatizzazione locale ${snapCool.input.volumeM3} m³ (esposizione ${snapCool.input.exposure}): ${snapCool.res.totalBtu} BTU/h (${snapCool.res.coolingKw} kW), taglia suggerita ${snapCool.res.suggestedSplitBtu} BTU/h.`,
        };
      }
      return { valid: false };
    },
  });
}

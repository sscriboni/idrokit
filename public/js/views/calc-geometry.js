/**
 * Vista RF-03.1 (Pendenza scarichi e massetto) + RF-05.1 (Offset tubazioni a 45°).
 */
import { calcDrainSlope, calcOffset45 } from '../calc/geometry.js';
import { formatIT } from '../calc/utils.js';
import { mountActionBar } from './ui-helpers.js';

export async function renderGeometryView(container) {
  let activeTab = 'drain';
  let lastDrain = null;
  let lastOffset = null;

  container.innerHTML = `
    <div class="tabs">
      <button class="tab-btn is-active" data-tab="drain" type="button">Pendenza & Massetto</button>
      <button class="tab-btn" data-tab="offset" type="button">Offset 45°</button>
    </div>

    <section id="tab-drain" class="card">
      <h2 class="card-title">Pendenza Scarico e Ingombro Massetto</h2>
      <div class="grid-2">
        <div class="field">
          <label for="dr-len">Lunghezza tratta (m)</label>
          <input id="dr-len" class="input" type="text" inputmode="decimal" value="4" />
        </div>
        <div class="field">
          <label for="dr-slope">Pendenza (%)</label>
          <input id="dr-slope" class="input" type="text" inputmode="decimal" value="1,5" />
          <div class="preset-row">
            <button type="button" class="chip" data-set-slope="1">1%</button>
            <button type="button" class="chip" data-set-slope="1,5">1,5%</button>
            <button type="button" class="chip" data-set-slope="2">2%</button>
          </div>
        </div>
        <div class="field">
          <label for="dr-pipe">Ø esterno tubo (mm)</label>
          <input id="dr-pipe" class="input" type="text" inputmode="decimal" value="50" />
          <div class="preset-row">
            <button type="button" class="chip" data-set-pipe="40">Ø40</button>
            <button type="button" class="chip" data-set-pipe="50">Ø50</button>
            <button type="button" class="chip" data-set-pipe="110">Ø110</button>
          </div>
        </div>
        <div class="field">
          <label for="dr-cover">Copertura sopra tubo (mm)</label>
          <input id="dr-cover" class="input" type="text" inputmode="decimal" value="20" />
        </div>
      </div>
      <div id="dr-out"></div>
    </section>

    <section id="tab-offset" class="card" hidden>
      <h2 class="card-title">Offset Tubazioni a 45°</h2>
      <div class="grid-2">
        <div class="field">
          <label for="off-s">Spostamento asse-asse (mm)</label>
          <input id="off-s" class="input" type="text" inputmode="decimal" value="200" />
        </div>
        <div class="field">
          <label for="off-ded">Ingombro 1 raccordo 45° (mm)</label>
          <input id="off-ded" class="input" type="text" inputmode="decimal" value="25" />
        </div>
      </div>
      <div id="off-out"></div>
    </section>

    <div id="geo-action-slot"></div>
  `;

  const tabs = container.querySelectorAll('.tab-btn');
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      tabs.forEach((b) => b.classList.toggle('is-active', b === btn));
      container.querySelector('#tab-drain').hidden = activeTab !== 'drain';
      container.querySelector('#tab-offset').hidden = activeTab !== 'offset';
    });
  });

  const updateDrain = () => {
    const input = {
      lengthM: container.querySelector('#dr-len').value,
      slopePct: container.querySelector('#dr-slope').value,
      pipeOuterMm: container.querySelector('#dr-pipe').value,
      coverMm: container.querySelector('#dr-cover').value,
    };
    const res = calcDrainSlope(input);
    lastDrain = { input, res };
    const out = container.querySelector('#dr-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Spessore minimo massetto</div>
        <div class="result-main">${formatIT(res.minScreedCm, 1)} cm <small>(${formatIT(res.minScreedMm, 0)} mm)</small></div>
        <div class="result-grid">
          <div class="metric">
            <div class="metric-lbl">Dislivello totale ΔH</div>
            <div class="metric-val">${formatIT(res.dropCm, 2)} cm</div>
          </div>
          <div class="metric">
            <div class="metric-lbl">Dislivello (mm)</div>
            <div class="metric-val">${formatIT(res.dropMm, 1)} mm</div>
          </div>
        </div>
      </div>
      ${res.warning ? `<div class="alert alert-warn">${res.warning}</div>` : ''}
    `;
  };

  const updateOffset = () => {
    const input = {
      offsetMm: container.querySelector('#off-s').value,
      fittingDeductionMm: container.querySelector('#off-ded').value,
    };
    const res = calcOffset45(input);
    lastOffset = { input, res };
    const out = container.querySelector('#off-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-box">
        <div class="metric-lbl">Quota esatta di taglio spezzone</div>
        <div class="result-main">${formatIT(res.cutLengthMm, 1)} mm <small>(${formatIT(res.cutLengthCm, 2)} cm)</small></div>
        <div class="result-grid">
          <div class="metric">
            <div class="metric-lbl">Tratto obliquo asse-asse</div>
            <div class="metric-val">${formatIT(res.obliqueMm, 1)} mm</div>
          </div>
          <div class="metric">
            <div class="metric-lbl">Avanzamento assiale</div>
            <div class="metric-val">${formatIT(res.advanceMm, 1)} mm</div>
          </div>
        </div>
      </div>
      ${res.warning ? `<div class="alert alert-danger">${res.warning}</div>` : ''}
    `;
  };

  container.querySelectorAll('[data-set-slope]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#dr-slope').value = b.dataset.setSlope;
      updateDrain();
    })
  );
  container.querySelectorAll('[data-set-pipe]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#dr-pipe').value = b.dataset.setPipe;
      updateDrain();
    })
  );

  ['#dr-len', '#dr-slope', '#dr-pipe', '#dr-cover'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updateDrain)
  );
  ['#off-s', '#off-ded'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updateOffset)
  );

  updateDrain();
  updateOffset();

  await mountActionBar(container.querySelector('#geo-action-slot'), {
    moduleType: 'geometry',
    getSnapshot: () => {
      if (activeTab === 'drain' && lastDrain?.res?.valid) {
        return {
          valid: true,
          title: `Scarico L=${lastDrain.input.lengthM}m p=${lastDrain.input.slopePct}% -> massetto ${lastDrain.res.minScreedCm} cm`,
          input: { sub: 'drain', ...lastDrain.input },
          output: lastDrain.res,
          aiSummary: `Calcolo pendenza scarico: lunghezza ${lastDrain.input.lengthM} m, pendenza ${lastDrain.input.slopePct}%, tubo Ø${lastDrain.input.pipeOuterMm} mm, copertura ${lastDrain.input.coverMm} mm -> dislivello ${lastDrain.res.dropCm} cm, massetto minimo ${lastDrain.res.minScreedCm} cm.`,
        };
      }
      if (activeTab === 'offset' && lastOffset?.res?.valid) {
        return {
          valid: true,
          title: `Offset 45° S=${lastOffset.input.offsetMm}mm -> taglio ${lastOffset.res.cutLengthMm} mm`,
          input: { sub: 'offset45', ...lastOffset.input },
          output: lastOffset.res,
          aiSummary: `Offset tubazione 45°: spostamento ${lastOffset.input.offsetMm} mm, ingombro raccordo ${lastOffset.input.fittingDeductionMm} mm -> tratto obliquo ${lastOffset.res.obliqueMm} mm, taglio netto ${lastOffset.res.cutLengthMm} mm.`,
        };
      }
      return { valid: false };
    },
  });
}

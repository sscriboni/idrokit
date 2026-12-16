/**
 * Vista RF-05.2 (Contenuto d'acqua / dosaggio chimico) + RF-04.3 (Prova di tenuta gas UNI 11137).
 */
import { calcPipeVolume, calcChemicalDosing, calcGasTightnessUni11137 } from '../calc/gas_test.js';
import { formatIT } from '../calc/utils.js';
import { mountActionBar, DISCLAIMER_DM37 } from './ui-helpers.js';

export async function renderGasTestView(container) {
  let segments = [
    { innerMm: '20', lengthM: '12' },
    { innerMm: '16', lengthM: '8' },
  ];
  let lastVolume = null;
  let lastTest = null;

  container.innerHTML = `
    <section class="card">
      <div class="card-title">
        <span>1. Volume Interno Tubazioni (Multi-tratta)</span>
        <button id="btn-add-seg" class="btn btn-secondary btn-sm" type="button">+ Tratta</button>
      </div>
      <div id="seg-list"></div>
      <div id="vol-out"></div>
    </section>

    <section class="card">
      <h2 class="card-title">2. Prova di Tenuta Gas (UNI 11137)</h2>
      <div class="grid-2">
        <div class="field">
          <label for="gt-gas">Tipo gas</label>
          <select id="gt-gas" class="select">
            <option value="metano">Metano (Gas Naturale)</option>
            <option value="gpl">GPL</option>
          </select>
        </div>
        <div class="field">
          <label for="gt-vol">Volume impianto Vi (dm³ = Litri)</label>
          <input id="gt-vol" class="input" type="text" inputmode="decimal" value="" />
        </div>
        <div class="field">
          <label for="gt-dp">Caduta pressione Δp (mbar)</label>
          <input id="gt-dp" class="input" type="text" inputmode="decimal" value="0,5" />
        </div>
        <div class="field">
          <label for="gt-time">Durata prova t (minuti)</label>
          <input id="gt-time" class="input" type="text" inputmode="decimal" value="5" />
          <div class="preset-row">
            <button type="button" class="chip" data-t="1">1 min</button>
            <button type="button" class="chip" data-t="5">5 min</button>
            <button type="button" class="chip" data-t="15">15 min</button>
          </div>
        </div>
      </div>
      <div id="gt-out"></div>
    </section>

    <section class="card">
      <h2 class="card-title">3. Dosaggio Chimico (Glicole / Inibitore)</h2>
      <div class="grid-2">
        <div class="field">
          <label for="ch-pct">Percentuale prodotto (%)</label>
          <input id="ch-pct" class="input" type="text" inputmode="decimal" value="20" />
          <div class="preset-row">
            <button type="button" class="chip" data-pct="1">1% (Inib.)</button>
            <button type="button" class="chip" data-pct="20">20% (Glic.)</button>
            <button type="button" class="chip" data-pct="30">30% (Glic.)</button>
          </div>
        </div>
        <div id="ch-out" style="display:flex;align-items:center;"></div>
      </div>
    </section>

    <div id="gas-action-slot"></div>
    <div class="disclaimer">${DISCLAIMER_DM37}</div>
  `;

  const segList = container.querySelector('#seg-list');
  const volInput = container.querySelector('#gt-vol');
  let userEditedVol = false;

  const updateGasAndChem = () => {
    const volVal = volInput.value;
    const gasRes = calcGasTightnessUni11137({
      volumeDm3: volVal,
      deltaPMbar: container.querySelector('#gt-dp').value,
      durationMin: container.querySelector('#gt-time').value,
      gasType: container.querySelector('#gt-gas').value,
    });
    lastTest = gasRes;

    const gtOut = container.querySelector('#gt-out');
    if (!gasRes.valid) {
      gtOut.innerHTML = `<div class="alert alert-warn">${gasRes.error}</div>`;
    } else {
      const pillCls =
        gasRes.status === 'IDONEO'
          ? 'status-ok'
          : gasRes.status === 'IDONEITA_TEMPORANEA'
          ? 'status-warn'
          : 'status-danger';
      gtOut.innerHTML = `
        <div class="result-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <div class="metric-lbl">Dispersione oraria stimata</div>
              <div class="result-main">${formatIT(gasRes.leakRateDm3h, 3)} dm³/h</div>
            </div>
            <span class="status-pill ${pillCls}">${gasRes.statusLabel}</span>
          </div>
          <p style="margin:8px 0 0;font-size:0.88rem;">${gasRes.note}</p>
          <p style="margin:4px 0 0;font-size:0.8rem;color:var(--text-muted);">
            Soglie ${gasRes.gasLabel}: Idoneo ≤ ${formatIT(gasRes.suitableMax, 1)} dm³/h · Temporanea ≤ ${formatIT(gasRes.tempMax, 1)} dm³/h.
          </p>
        </div>
      `;
    }

    const chemRes = calcChemicalDosing({
      totalVolumeL: volVal,
      percentage: container.querySelector('#ch-pct').value,
    });
    const chOut = container.querySelector('#ch-out');
    if (!chemRes.valid) {
      chOut.innerHTML = `<div class="alert alert-warn">${chemRes.error}</div>`;
    } else {
      chOut.innerHTML = `
        <div class="metric" style="width:100%;">
          <div class="metric-lbl">Prodotto necessario / Acqua</div>
          <div class="metric-val">${formatIT(chemRes.productL, 2)} L / ${formatIT(chemRes.waterL, 2)} L</div>
        </div>
      `;
    }
  };

  const updateVolume = () => {
    const res = calcPipeVolume(segments);
    lastVolume = res;
    const out = container.querySelector('#vol-out');
    if (!res.valid) {
      out.innerHTML = `<div class="alert alert-warn">${res.error}</div>`;
      return;
    }
    out.innerHTML = `
      <div class="result-grid">
        <div class="metric"><div class="metric-lbl">Volume totale tubi</div><div class="metric-val">${formatIT(res.totalLiters, 3)} L (dm³)</div></div>
        <div class="metric"><div class="metric-lbl">Lunghezza totale</div><div class="metric-val">${formatIT(res.totalLengthM, 1)} m</div></div>
      </div>
    `;
    if (!userEditedVol) {
      volInput.value = String(res.totalDm3).replace('.', ',');
      updateGasAndChem();
    }
  };

  const renderSegments = () => {
    segList.textContent = '';
    segments.forEach((seg, idx) => {
      const row = document.createElement('div');
      row.className = 'segment-row';
      row.innerHTML = `
        <div class="field" style="margin:0;">
          <label>Ø interno (mm)</label>
          <input class="input seg-d" type="text" inputmode="decimal" value="${seg.innerMm}" />
        </div>
        <div class="field" style="margin:0;">
          <label>Lunghezza (m)</label>
          <input class="input seg-l" type="text" inputmode="decimal" value="${seg.lengthM}" />
        </div>
        <button type="button" class="icon-btn" aria-label="Rimuovi tratta" ${segments.length === 1 ? 'disabled' : ''}>✕</button>
      `;
      row.querySelector('.seg-d').addEventListener('input', (e) => {
        segments[idx].innerMm = e.target.value;
        userEditedVol = false;
        updateVolume();
      });
      row.querySelector('.seg-l').addEventListener('input', (e) => {
        segments[idx].lengthM = e.target.value;
        userEditedVol = false;
        updateVolume();
      });
      row.querySelector('button').addEventListener('click', () => {
        if (segments.length > 1) {
          segments.splice(idx, 1);
          userEditedVol = false;
          renderSegments();
          updateVolume();
        }
      });
      segList.appendChild(row);
    });
  };

  container.querySelector('#btn-add-seg').addEventListener('click', () => {
    segments.push({ innerMm: '16', lengthM: '5' });
    userEditedVol = false;
    renderSegments();
    updateVolume();
  });

  volInput.addEventListener('input', () => {
    userEditedVol = true;
    updateGasAndChem();
  });

  ['#gt-gas', '#gt-dp', '#gt-time', '#ch-pct'].forEach((s) =>
    container.querySelector(s).addEventListener('input', updateGasAndChem)
  );

  container.querySelectorAll('[data-t]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#gt-time').value = b.dataset.t;
      updateGasAndChem();
    })
  );
  container.querySelectorAll('[data-pct]').forEach((b) =>
    b.addEventListener('click', () => {
      container.querySelector('#ch-pct').value = b.dataset.pct;
      updateGasAndChem();
    })
  );

  renderSegments();
  updateVolume();

  await mountActionBar(container.querySelector('#gas-action-slot'), {
    moduleType: 'gas_uni11137',
    getSnapshot: () => {
      if (!lastTest?.valid) return { valid: false };
      return {
        valid: true,
        title: `Prova Gas UNI 11137 (${lastTest.gasLabel}): ${lastTest.leakRateDm3h} dm³/h — ${lastTest.statusLabel}`,
        input: {
          segments,
          volumeDm3: volInput.value,
          deltaPMbar: container.querySelector('#gt-dp').value,
          durationMin: container.querySelector('#gt-time').value,
          gasType: container.querySelector('#gt-gas').value,
        },
        output: lastTest,
        aiSummary: `Prova di tenuta UNI 11137 (${lastTest.gasLabel}): volume impianto ${lastTest.volumeDm3} dm³, caduta pressione ${container.querySelector('#gt-dp').value} mbar in ${container.querySelector('#gt-time').value} min -> dispersione ${lastTest.leakRateDm3h} dm³/h, esito ${lastTest.statusLabel}.`,
      };
    },
  });
}

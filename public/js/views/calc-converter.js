/**
 * Vista RF-05.3 — Convertitore idraulico e tabella equivalenza diametri.
 */
import { convertPower, convertPressure, convertFlow, PIPE_TABLE } from '../calc/converter.js';
import { formatIT } from '../calc/utils.js';

export async function renderConverterView(container) {
  container.innerHTML = `
    <div class="tabs" role="tablist">
      <button class="tab-btn is-active" data-tab="power" type="button">Potenza</button>
      <button class="tab-btn" data-tab="pressure" type="button">Pressione</button>
      <button class="tab-btn" data-tab="flow" type="button">Portata</button>
      <button class="tab-btn" data-tab="pipes" type="button">Tabella Ø</button>
    </div>

    <section id="tab-power" class="card">
      <h2 class="card-title">Convertitore Potenza</h2>
      <div class="grid-2">
        <div class="field">
          <label for="pow-val">Valore</label>
          <input id="pow-val" class="input" type="text" inputmode="decimal" value="24" />
        </div>
        <div class="field">
          <label for="pow-unit">Unità</label>
          <select id="pow-unit" class="select">
            <option value="kw">kW</option>
            <option value="kcal_h">kcal/h</option>
            <option value="btu_h">BTU/h</option>
          </select>
        </div>
      </div>
      <div id="pow-out" class="result-grid"></div>
    </section>

    <section id="tab-pressure" class="card" hidden>
      <h2 class="card-title">Convertitore Pressione</h2>
      <div class="grid-2">
        <div class="field">
          <label for="pre-val">Valore</label>
          <input id="pre-val" class="input" type="text" inputmode="decimal" value="1,5" />
        </div>
        <div class="field">
          <label for="pre-unit">Unità</label>
          <select id="pre-unit" class="select">
            <option value="bar">bar</option>
            <option value="mca">mca (m H₂O)</option>
            <option value="mbar">mbar</option>
            <option value="kpa">kPa</option>
            <option value="pa">Pa</option>
          </select>
        </div>
      </div>
      <div id="pre-out" class="result-grid"></div>
    </section>

    <section id="tab-flow" class="card" hidden>
      <h2 class="card-title">Convertitore Portata</h2>
      <div class="grid-2">
        <div class="field">
          <label for="flo-val">Valore</label>
          <input id="flo-val" class="input" type="text" inputmode="decimal" value="12" />
        </div>
        <div class="field">
          <label for="flo-unit">Unità</label>
          <select id="flo-unit" class="select">
            <option value="l_min">l/min</option>
            <option value="l_s">l/s</option>
            <option value="l_h">l/h</option>
            <option value="m3_h">m³/h</option>
          </select>
        </div>
      </div>
      <div id="flo-out" class="result-grid"></div>
    </section>

    <section id="tab-pipes" class="card" hidden>
      <h2 class="card-title">Equivalenza Diametri (3/8" – 2")</h2>
      <p class="section-sub">Diametri esterni × interni reali indicativi in mm.</p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Pollici</th>
              <th>DN</th>
              <th>Acciaio (Øi)</th>
              <th>Rame (Øi)</th>
              <th>Multistr. (Øi)</th>
              <th>PPR (Øi)</th>
            </tr>
          </thead>
          <tbody>
            ${PIPE_TABLE.map(
              (r) => `
                <tr>
                  <td><strong>${r.inches}</strong></td>
                  <td>DN ${r.dn}</td>
                  <td>${r.acciaio.ext} (${r.acciaio.int})</td>
                  <td>${r.rame.ext} (${r.rame.int})</td>
                  <td>${r.multistrato.ext} (${r.multistrato.int})</td>
                  <td>${r.ppr.ext} (${r.ppr.int})</td>
                </tr>
              `
            ).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  // Tab switching
  const tabs = container.querySelectorAll('.tab-btn');
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabs.forEach((b) => b.classList.toggle('is-active', b === btn));
      ['power', 'pressure', 'flow', 'pipes'].forEach((id) => {
        container.querySelector(`#tab-${id}`).hidden = btn.dataset.tab !== id;
      });
    });
  });

  const renderMetrics = (el, pairs) => {
    el.innerHTML = pairs
      .map(
        ([lbl, val]) => `
        <div class="metric">
          <div class="metric-lbl">${lbl}</div>
          <div class="metric-val">${val}</div>
        </div>
      `
      )
      .join('');
  };

  const updatePower = () => {
    const res = convertPower(
      container.querySelector('#pow-val').value,
      container.querySelector('#pow-unit').value
    );
    const out = container.querySelector('#pow-out');
    if (!res) {
      out.innerHTML = '<div class="alert alert-warn">Inserisci un numero valido.</div>';
      return;
    }
    renderMetrics(out, [
      ['kW', formatIT(res.kw, 3)],
      ['kcal/h', formatIT(res.kcal_h, 1)],
      ['BTU/h', formatIT(res.btu_h, 0)],
    ]);
  };

  const updatePressure = () => {
    const res = convertPressure(
      container.querySelector('#pre-val').value,
      container.querySelector('#pre-unit').value
    );
    const out = container.querySelector('#pre-out');
    if (!res) {
      out.innerHTML = '<div class="alert alert-warn">Inserisci un numero valido.</div>';
      return;
    }
    renderMetrics(out, [
      ['bar', formatIT(res.bar, 3)],
      ['mca', formatIT(res.mca, 2)],
      ['mbar', formatIT(res.mbar, 1)],
      ['kPa', formatIT(res.kpa, 2)],
      ['Pa', formatIT(res.pa, 0)],
    ]);
  };

  const updateFlow = () => {
    const res = convertFlow(
      container.querySelector('#flo-val').value,
      container.querySelector('#flo-unit').value
    );
    const out = container.querySelector('#flo-out');
    if (!res) {
      out.innerHTML = '<div class="alert alert-warn">Inserisci un numero valido.</div>';
      return;
    }
    renderMetrics(out, [
      ['l/min', formatIT(res.l_min, 2)],
      ['l/s', formatIT(res.l_s, 4)],
      ['l/h', formatIT(res.l_h, 1)],
      ['m³/h', formatIT(res.m3_h, 3)],
    ]);
  };

  ['#pow-val', '#pow-unit'].forEach((s) => container.querySelector(s).addEventListener('input', updatePower));
  ['#pre-val', '#pre-unit'].forEach((s) => container.querySelector(s).addEventListener('input', updatePressure));
  ['#flo-val', '#flo-unit'].forEach((s) => container.querySelector(s).addEventListener('input', updateFlow));

  updatePower();
  updatePressure();
  updateFlow();
}

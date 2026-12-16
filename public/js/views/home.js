/**
 * Dashboard principale dei calcolatori (Fase 1 + Fase 2 — 100% Offline).
 */
import { listProjects, listCalculations } from '../storage/db.js';
import { DISCLAIMER_DM37 } from './ui-helpers.js';

const MODULES = [
  {
    href: '#/calc/converter',
    ico: '⇄',
    title: 'Convertitore & Diametri',
    desc: 'Potenza, pressione, portata e tabella pollici / DN / mm',
  },
  {
    href: '#/calc/geometry',
    ico: '📐',
    title: 'Pendenze & Offset 45°',
    desc: 'Dislivello scarichi, spessore massetto e taglio tubi a 45°',
  },
  {
    href: '#/calc/heating',
    ico: '🔥',
    title: 'Termotecnica & Clima',
    desc: 'Fabbisogno W/m³, radiatori ΔT (EN 442) e split BTU/h',
  },
  {
    href: '#/calc/hydraulics',
    ico: '💧',
    title: 'Portata, Diametri & Vaso',
    desc: 'Portata circuiti, Ø minimo tubi e vaso espansione chiuso',
  },
  {
    href: '#/calc/gas-test',
    ico: '🧪',
    title: 'Volume & Tenuta Gas',
    desc: 'Litri impianto, dosaggio glicole e prova UNI 11137',
  },
  {
    href: '#/calc/gas-network',
    ico: '⛽',
    title: 'Rete Gas UNI 7129',
    desc: 'Renouard multi-tratta Δp e aperture di ventilazione',
  },
  {
    href: '#/calc/sanitary',
    ico: '🚿',
    title: 'Sanitario UNI 9182 & ACS',
    desc: 'Unità di Carico, pressione residua, bollitore e vaso ACS',
  },
  {
    href: '#/calc/drains-radiant',
    ico: '🌀',
    title: 'Scarichi, Pluviali & Radiante',
    desc: 'UNI EN 12056 (DU), pluviali e circuiti pavimento radiante',
  },
];

export async function renderHome(container) {
  const [projects, calcs] = await Promise.all([listProjects(), listCalculations()]);

  const tiles = MODULES.map(
    (m) => `
      <a class="tool-tile" href="${m.href}">
        <span class="tool-tile-ico" aria-hidden="true">${m.ico}</span>
        <span class="tool-tile-title">${m.title}</span>
        <span class="tool-tile-desc">${m.desc}</span>
      </a>
    `
  ).join('');

  container.innerHTML = `
    <section class="card">
      <div class="card-title">
        <span>Calcolatori da Cantiere (8 Moduli)</span>
        <span class="status-pill status-ok" style="font-size:0.75rem;">100% Offline</span>
      </div>
      <p class="section-sub">Ricalcolo istantaneo durante la digitazione (accetta virgola e punto).</p>
      <div class="grid-cards">${tiles}</div>
    </section>

    <section class="card">
      <div class="card-title">Archivio Locale</div>
      <div class="result-grid">
        <div class="metric">
          <div class="metric-lbl">Cantieri salvati</div>
          <div class="metric-val">${projects.length}</div>
        </div>
        <div class="metric">
          <div class="metric-lbl">Calcoli salvati</div>
          <div class="metric-val">${calcs.length}</div>
        </div>
      </div>
      <div class="btn-row">
        <a href="#/projects" class="btn btn-secondary">Apri Cantieri & PDF</a>
        <a href="#/ai" class="btn btn-primary">Assistente Gemini</a>
      </div>
    </section>

    <div class="disclaimer">${DISCLAIMER_DM37}</div>
  `;
}

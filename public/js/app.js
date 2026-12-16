/**
 * Entry point PWA IdroKit (Fase 2): router hash-based, tema, Service Worker update flow,
 * install prompt (Android/iOS), stato rete e sincronizzazione automatica al ritorno online.
 */
import { openDB, getMeta, setMeta } from './storage/db.js';
import { syncNow, updateCatalogsIfNeeded } from './services/sync.js';
import { renderHome } from './views/home.js';
import { renderConverterView } from './views/calc-converter.js';
import { renderGeometryView } from './views/calc-geometry.js';
import { renderHeatingView } from './views/calc-heating.js';
import { renderHydraulicsView } from './views/calc-hydraulics.js';
import { renderGasTestView } from './views/calc-gas-test.js';
import { renderGasNetworkView } from './views/calc-gas-network.js';
import { renderSanitaryView } from './views/calc-sanitary.js';
import { renderDrainsRadiantView } from './views/calc-drains-radiant.js';
import { renderProjectsView } from './views/projects.js';
import { renderAiView } from './views/ai-assistant.js';
import { renderSettingsView } from './views/settings.js';

const ROUTES = {
  '#/': { title: 'IdroKit', nav: 'home', render: renderHome, sub: false },
  '#/calc/converter': { title: 'Convertitore & Diametri', nav: 'home', render: renderConverterView, sub: true },
  '#/calc/geometry': { title: 'Pendenze & Offset 45°', nav: 'home', render: renderGeometryView, sub: true },
  '#/calc/heating': { title: 'Termotecnica & Clima', nav: 'home', render: renderHeatingView, sub: true },
  '#/calc/hydraulics': { title: 'Portata, Diametri & Vaso', nav: 'home', render: renderHydraulicsView, sub: true },
  '#/calc/gas-test': { title: 'Volume & Tenuta Gas', nav: 'home', render: renderGasTestView, sub: true },
  '#/calc/gas-network': { title: 'Rete Gas UNI 7129', nav: 'home', render: renderGasNetworkView, sub: true },
  '#/calc/sanitary': { title: 'Sanitario UNI 9182 & ACS', nav: 'home', render: renderSanitaryView, sub: true },
  '#/calc/drains-radiant': { title: 'Scarichi, Pluviali & Radiante', nav: 'home', render: renderDrainsRadiantView, sub: true },
  '#/projects': { title: 'Cantieri & Storico', nav: 'projects', render: renderProjectsView, sub: false },
  '#/ai': { title: 'Assistente Gemini', nav: 'ai', render: renderAiView, sub: false },
  '#/settings': { title: 'Profilo & Backup', nav: 'settings', render: renderSettingsView, sub: false },
};

let deferredInstallPrompt = null;
let waitingSW = null;

function applyTheme(theme) {
  const safeTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', safeTheme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', safeTheme === 'dark' ? '#0B1220' : '#0B5ED7');
  }
}

function triggerBackgroundSync() {
  if (!navigator.onLine) return;
  syncNow().catch(() => {});
  updateCatalogsIfNeeded().catch(() => {});
}

function updateNetworkBadge() {
  const badge = document.getElementById('net-badge');
  if (!badge) return;
  const online = navigator.onLine;
  badge.textContent = online ? 'Online' : 'Offline';
  badge.classList.toggle('is-online', online);
  badge.classList.toggle('is-offline', !online);
  window.dispatchEvent(new CustomEvent('idrokit:netchange', { detail: { online } }));
  if (online) {
    triggerBackgroundSync();
  }
}

async function renderCurrentRoute() {
  const hash = window.location.hash || '#/';
  const route = ROUTES[hash] || ROUTES['#/'];
  const container = document.getElementById('app-view');
  const titleEl = document.getElementById('header-title');
  const backBtn = document.getElementById('btn-back');

  titleEl.textContent = route.title;
  backBtn.hidden = !route.sub;

  document.querySelectorAll('.nav-item').forEach((item) => {
    item.classList.toggle('is-active', item.dataset.nav === route.nav);
  });

  container.textContent = '';
  await route.render(container);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });

      const showUpdateBanner = (sw) => {
        waitingSW = sw;
        const banner = document.getElementById('update-banner');
        if (banner) banner.hidden = false;
      };

      if (reg.waiting) {
        showUpdateBanner(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        if (!next) return;
        next.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(next);
          }
        });
      });

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      document.getElementById('btn-apply-update')?.addEventListener('click', () => {
        if (waitingSW) {
          waitingSW.postMessage({ type: 'SKIP_WAITING' });
        }
      });

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          reg.update().catch(() => {});
          triggerBackgroundSync();
        }
      });
    } catch (err) {
      console.warn('Service Worker non registrato:', err);
    }
  });
}

function setupInstallPrompt() {
  const banner = document.getElementById('install-banner');
  const btnInstall = document.getElementById('btn-install-app');
  const btnDismiss = document.getElementById('btn-dismiss-install');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (banner) banner.hidden = false;
  });

  btnInstall?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (banner) banner.hidden = true;
  });

  btnDismiss?.addEventListener('click', () => {
    if (banner) banner.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    if (banner) banner.hidden = true;
  });
}

async function boot() {
  await openDB();

  const savedTheme = await getMeta('theme', null);
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(savedTheme || (prefersDark ? 'dark' : 'light'));

  document.getElementById('btn-theme')?.addEventListener('click', async () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    await setMeta('theme', next);
  });

  document.getElementById('btn-back')?.addEventListener('click', () => {
    window.location.hash = '#/';
  });

  window.addEventListener('online', updateNetworkBadge);
  window.addEventListener('offline', updateNetworkBadge);
  updateNetworkBadge();

  setupServiceWorker();
  setupInstallPrompt();

  window.addEventListener('hashchange', () => {
    renderCurrentRoute();
  });

  await renderCurrentRoute();
  window.__IDROKIT_BOOTED__ = true;
}

boot();

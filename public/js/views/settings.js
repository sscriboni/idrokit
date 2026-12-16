/**
 * Vista Profilo Aziendale, Autenticazione opzionale, Cataloghi Versionati e Backup JSON.
 */
import {
  getAuthToken,
  getCachedUser,
  registerUser,
  loginUser,
  fetchMe,
  updateProfile,
  clearSession,
} from '../services/api.js';
import { updateCatalogsIfNeeded } from '../services/sync.js';
import { exportAllData, importAllData, listCatalogs, getMeta } from '../storage/db.js';
import { escapeHtml, showToast } from './ui-helpers.js';

export async function renderSettingsView(container) {
  let authMode = 'login';

  const render = async () => {
    const [token, user, catalogs, catLastCheck] = await Promise.all([
      getAuthToken(),
      getCachedUser(),
      listCatalogs(),
      getMeta('catalogs_last_check', null),
    ]);
    const online = navigator.onLine;

    container.innerHTML = `
      <section class="card">
        <h2 class="card-title">Account & Profilo Aziendale (Opzionale)</h2>
        <p class="section-sub">I calcolatori funzionano 100% offline senza account. L'accesso abilita Gemini AI, sync cloud MySQL e report PDF intestati.</p>

        ${
          token && user
            ? `
              <div class="alert" style="margin-bottom:12px;">
                Connesso come <strong>${escapeHtml(user.email)}</strong>
                ${user.ai_quota_monthly != null ? `<br/>Quota AI mensile: <strong>${user.ai_used_month ?? 0} / ${user.ai_quota_monthly}</strong>` : ''}
              </div>
              <div class="field">
                <label for="prof-company">Ragione sociale / Ditta (intestazione PDF)</label>
                <input id="prof-company" class="input" type="text" value="${escapeHtml(user.company_name || '')}" />
              </div>
              <div class="grid-2">
                <div class="field">
                  <label for="prof-vat">Partita IVA</label>
                  <input id="prof-vat" class="input" type="text" value="${escapeHtml(user.vat_number || '')}" />
                </div>
                <div class="field">
                  <label for="prof-phone">Telefono</label>
                  <input id="prof-phone" class="input" type="tel" value="${escapeHtml(user.phone || '')}" />
                </div>
              </div>
              <div class="btn-row">
                <button id="btn-save-prof" class="btn btn-primary" type="button" ${!online ? 'disabled' : ''}>Salva profilo</button>
                <button id="btn-refresh-me" class="btn btn-secondary" type="button" ${!online ? 'disabled' : ''}>Aggiorna quota</button>
                <button id="btn-logout" class="btn btn-ghost" type="button">Esci</button>
              </div>
            `
            : `
              <div class="tabs">
                <button class="tab-btn ${authMode === 'login' ? 'is-active' : ''}" data-am="login" type="button">Accedi</button>
                <button class="tab-btn ${authMode === 'register' ? 'is-active' : ''}" data-am="register" type="button">Registrati</button>
              </div>
              <div class="field">
                <label for="auth-email">Email</label>
                <input id="auth-email" class="input" type="email" autocomplete="email" placeholder="tecnico@esempio.it" />
              </div>
              <div class="field">
                <label for="auth-pass">Password (min 8 caratteri)</label>
                <input id="auth-pass" class="input" type="password" autocomplete="current-password" />
              </div>
              ${
                authMode === 'register'
                  ? `<div class="field">
                      <label for="auth-company">Ragione sociale / Ditta</label>
                      <input id="auth-company" class="input" type="text" placeholder="Termoidraulica Rossi Srl" />
                    </div>`
                  : ''
              }
              <button id="btn-auth-submit" class="btn btn-primary btn-block" type="button" ${!online ? 'disabled' : ''}>
                ${authMode === 'login' ? 'Accedi' : 'Crea account'}
              </button>
              ${!online ? '<div class="alert alert-warn">Login e registrazione richiedono connessione internet.</div>' : ''}
            `
        }
        <div id="auth-feedback"></div>
      </section>

      <section class="card">
        <div class="card-title">
          <span>Cataloghi Tecnici in Cache (${catalogs.length})</span>
          <button id="btn-check-catalogs" class="btn btn-sm btn-secondary" type="button" ${!online ? 'disabled' : ''}>Aggiorna</button>
        </div>
        <p class="section-sub">
          ${catLastCheck ? `Ultimo controllo: ${escapeHtml(new Date(catLastCheck).toLocaleString('it-IT'))}` : 'Dataset di base integrati nella PWA; premi Aggiorna per scaricare le versioni centralizzate dal server.'}
        </p>
        ${
          catalogs.length > 0
            ? catalogs
                .map(
                  (c) => `
                  <div class="list-item">
                    <strong>${escapeHtml(c.catalog_key)}</strong>
                    <span class="status-pill status-ok" style="font-size:0.74rem;">v${escapeHtml(c.version)}</span>
                  </div>
                `
                )
                .join('')
            : ''
        }
      </section>

      <section class="card">
        <h2 class="card-title">Backup & Portabilità Dati (JSON)</h2>
        <p class="section-sub">Esporta cantieri, calcoli e bozze AI in un file JSON per conservarne una copia di sicurezza o trasferirli su un altro dispositivo.</p>
        <div class="btn-row">
          <button id="btn-export-json" class="btn btn-secondary" type="button">Esporta Backup JSON</button>
          <label class="btn btn-secondary" style="cursor:pointer;">
            Importa Backup JSON
            <input id="file-import-json" type="file" accept="application/json" hidden />
          </label>
        </div>
      </section>

      <section class="card">
        <h2 class="card-title">Installazione su Smartphone</h2>
        <p class="section-sub" style="margin:0;">
          <strong>Android (Chrome):</strong> tocca il menu ⋮ → <em>Installa app</em> o <em>Aggiungi a schermata Home</em>.<br/>
          <strong>iPhone / iPad (Safari):</strong> tocca Condividi (□↑) → <em>Aggiungi alla schermata Home</em>.
        </p>
      </section>
    `;

    container.querySelectorAll('[data-am]').forEach((b) =>
      b.addEventListener('click', () => {
        authMode = b.dataset.am;
        render();
      })
    );

    const fb = container.querySelector('#auth-feedback');

    container.querySelector('#btn-auth-submit')?.addEventListener('click', async () => {
      const email = container.querySelector('#auth-email').value.trim();
      const password = container.querySelector('#auth-pass').value;
      const company_name = container.querySelector('#auth-company')?.value.trim() || '';
      try {
        if (authMode === 'login') {
          await loginUser({ email, password });
          showToast('Accesso effettuato.');
        } else {
          await registerUser({ email, password, company_name });
          showToast('Account creato con successo.');
        }
        await render();
      } catch (err) {
        fb.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
      }
    });

    container.querySelector('#btn-save-prof')?.addEventListener('click', async () => {
      try {
        await updateProfile({
          company_name: container.querySelector('#prof-company').value.trim(),
          vat_number: container.querySelector('#prof-vat').value.trim(),
          phone: container.querySelector('#prof-phone').value.trim(),
        });
        showToast('Profilo aggiornato.');
        await render();
      } catch (err) {
        fb.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
      }
    });

    container.querySelector('#btn-refresh-me')?.addEventListener('click', async () => {
      try {
        await fetchMe();
        showToast('Dati account aggiornati.');
        await render();
      } catch (err) {
        fb.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
      }
    });

    container.querySelector('#btn-logout')?.addEventListener('click', async () => {
      await clearSession();
      showToast('Disconnesso.');
      await render();
    });

    container.querySelector('#btn-check-catalogs')?.addEventListener('click', async () => {
      try {
        const res = await updateCatalogsIfNeeded();
        if (res.ok) {
          showToast(
            res.updated.length > 0
              ? `Aggiornati ${res.updated.length} cataloghi tecnici.`
              : 'Tutti i cataloghi sono già aggiornati.'
          );
          await render();
        }
      } catch (err) {
        showToast(`Errore cataloghi: ${err.message}`);
      }
    });

    container.querySelector('#btn-export-json').addEventListener('click', async () => {
      const payload = await exportAllData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `idrokit-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup JSON scaricato.');
    });

    container.querySelector('#file-import-json').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const stats = await importAllData(parsed);
        showToast(`Importati ${stats.projects} cantieri e ${stats.calculations} calcoli.`);
      } catch (err) {
        showToast(`Errore importazione: ${err.message}`);
      } finally {
        e.target.value = '';
      }
    });
  };

  await render();
}

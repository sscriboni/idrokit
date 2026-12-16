/**
 * Gestione Cantieri, Storico Calcoli, Sincronizzazione Cloud (Fase 2) ed Export PDF.
 */
import {
  listProjects,
  saveProject,
  deleteProject,
  listCalculations,
  deleteCalculation,
  getMeta,
} from '../storage/db.js';
import { getAuthToken, generateReportPdf } from '../services/api.js';
import { syncNow } from '../services/sync.js';
import { escapeHtml, showToast } from './ui-helpers.js';

export async function renderProjectsView(container) {
  let selectedProjectUuid = null;

  const render = async () => {
    const [projects, allCalcs, token, lastSync] = await Promise.all([
      listProjects(),
      listCalculations(),
      getAuthToken(),
      getMeta('last_sync_at', null),
    ]);

    const filteredCalcs = selectedProjectUuid
      ? allCalcs.filter((c) => c.project_uuid === selectedProjectUuid)
      : allCalcs;

    const projectMap = new Map(projects.map((p) => [p.client_uuid, p]));
    const online = navigator.onLine;
    const unsyncedCount =
      projects.filter((p) => p.sync_status !== 'synced').length +
      allCalcs.filter((c) => c.sync_status !== 'synced').length;

    container.innerHTML = `
      <section class="card no-print">
        <div class="card-title">
          <span>Sincronizzazione Cloud</span>
          <span class="status-pill ${unsyncedCount === 0 ? 'status-ok' : 'status-warn'}" style="font-size:0.74rem;">
            ${unsyncedCount === 0 ? 'Tutto sincronizzato' : `${unsyncedCount} in attesa`}
          </span>
        </div>
        <p class="section-sub" style="margin-bottom:8px;">
          ${lastSync ? `Ultimo sync: ${escapeHtml(new Date(lastSync).toLocaleString('it-IT'))}` : 'Mai sincronizzato su cloud (dati salvati solo in locale).'}
        </p>
        <div class="btn-row" style="margin-top:0;">
          <button id="btn-sync-now" class="btn btn-primary btn-sm" type="button" ${!online || !token ? 'disabled' : ''}>
            Sincronizza ora
          </button>
          <button id="btn-print-view" class="btn btn-secondary btn-sm" type="button">
            Stampa / PDF Offline
          </button>
        </div>
        ${!token ? '<div class="alert" style="margin-top:8px;">Accedi dal pannello <a href="#/settings"><strong>Profilo</strong></a> per attivare sync MySQL e PDF aziendali.</div>' : ''}
      </section>

      <section class="card no-print">
        <h2 class="card-title">Nuovo Cantiere (Offline)</h2>
        <div class="grid-2">
          <div class="field">
            <label for="pr-name">Nome cantiere / cliente *</label>
            <input id="pr-name" class="input" type="text" placeholder="Es. Condominio Verdi — Scala B" />
          </div>
          <div class="field">
            <label for="pr-addr">Indirizzo (opzionale)</label>
            <input id="pr-addr" class="input" type="text" placeholder="Es. Via Garibaldi 18" />
          </div>
        </div>
        <div class="field">
          <label for="pr-notes">Note operative</label>
          <input id="pr-notes" class="input" type="text" placeholder="Caldaia, pressioni, note posa…" />
        </div>
        <button id="btn-create-project" class="btn btn-primary btn-block" type="button">Aggiungi Cantiere</button>
      </section>

      <section class="card">
        <div class="card-title">
          <span>Cantieri (${projects.length})</span>
          ${selectedProjectUuid ? '<button id="btn-show-all" class="btn btn-sm btn-secondary no-print" type="button">Mostra tutti</button>' : ''}
        </div>
        ${
          projects.length === 0
            ? '<p class="section-sub" style="margin:0;">Nessun cantiere salvato. Creane uno sopra o direttamente da un calcolatore.</p>'
            : projects
                .map(
                  (p) => `
                  <div class="list-item">
                    <div>
                      <strong>${escapeHtml(p.customer_name)}</strong>
                      <span style="font-size:0.72rem;margin-left:6px;color:var(--text-muted);">
                        [${p.sync_status === 'synced' ? 'Sync' : 'Locale'}]
                      </span>
                      ${p.address ? `<div style="font-size:0.84rem;color:var(--text-muted);">${escapeHtml(p.address)}</div>` : ''}
                      ${p.notes ? `<div style="font-size:0.82rem;margin-top:2px;">${escapeHtml(p.notes)}</div>` : ''}
                    </div>
                    <div class="btn-row no-print" style="margin:0;">
                      <button class="btn btn-sm ${selectedProjectUuid === p.client_uuid ? 'btn-primary' : 'btn-secondary'}" data-filter="${escapeHtml(p.client_uuid)}" type="button">Calcoli</button>
                      <button class="btn btn-sm btn-ghost" data-del-project="${escapeHtml(p.client_uuid)}" type="button" aria-label="Elimina cantiere">✕</button>
                    </div>
                  </div>
                `
                )
                .join('')
        }
      </section>

      <section class="card">
        <h2 class="card-title">Storico Calcoli (${filteredCalcs.length})</h2>
        ${
          filteredCalcs.length === 0
            ? '<p class="section-sub" style="margin:0;">Nessun calcolo salvato per questa selezione.</p>'
            : filteredCalcs
                .map((c) => {
                  const dt = new Date(c.updated_at).toLocaleString('it-IT', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const proj = c.project_uuid ? projectMap.get(c.project_uuid) : null;
                  const pName = proj ? proj.customer_name : 'Archivio generico';
                  return `
                    <div class="list-item">
                      <div>
                        <strong>${escapeHtml(c.title)}</strong>
                        <div style="font-size:0.8rem;color:var(--text-muted);">
                          ${escapeHtml(pName)} · ${escapeHtml(dt)} · ${c.sync_status === 'synced' ? 'Sync' : 'Locale'}
                        </div>
                      </div>
                      <div class="btn-row no-print" style="margin:0;">
                        <button class="btn btn-sm btn-secondary" data-pdf-calc="${escapeHtml(c.client_uuid)}" type="button" ${!online || !token ? 'disabled title="Disponibile online con account"' : ''}>PDF</button>
                        <button class="btn btn-sm btn-ghost" data-del-calc="${escapeHtml(c.client_uuid)}" type="button" aria-label="Elimina calcolo">✕</button>
                      </div>
                    </div>
                  `;
                })
                .join('')
        }
      </section>
    `;

    container.querySelector('#btn-sync-now')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Sincronizzo…';
      try {
        const res = await syncNow();
        if (res.ok) {
          showToast(`Sync OK: inviati ${res.pushedProjects + res.pushedCalculations}, ricevuti ${res.pulledProjects + res.pulledCalculations}.`);
        } else {
          showToast('Sincronizzazione non disponibile in questo stato.');
        }
        await render();
      } catch (err) {
        showToast(`Errore sync: ${err.message}`);
        btn.disabled = false;
        btn.textContent = 'Sincronizza ora';
      }
    });

    container.querySelector('#btn-print-view')?.addEventListener('click', () => {
      window.print();
    });

    container.querySelector('#btn-create-project').addEventListener('click', async () => {
      const name = container.querySelector('#pr-name').value.trim();
      if (!name) {
        showToast('Inserisci il nome del cantiere.');
        return;
      }
      await saveProject({
        customer_name: name,
        address: container.querySelector('#pr-addr').value,
        notes: container.querySelector('#pr-notes').value,
      });
      showToast('Cantiere salvato in locale.');
      await render();
    });

    container.querySelector('#btn-show-all')?.addEventListener('click', async () => {
      selectedProjectUuid = null;
      await render();
    });

    container.querySelectorAll('[data-filter]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        selectedProjectUuid = btn.dataset.filter;
        await render();
      })
    );

    container.querySelectorAll('[data-del-project]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        await deleteProject(btn.dataset.delProject);
        if (selectedProjectUuid === btn.dataset.delProject) selectedProjectUuid = null;
        showToast('Cantiere rimosso.');
        await render();
      })
    );

    container.querySelectorAll('[data-pdf-calc]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const calc = filteredCalcs.find((c) => c.client_uuid === btn.dataset.pdfCalc);
        if (!calc) return;
        const proj = calc.project_uuid ? projectMap.get(calc.project_uuid) : null;
        btn.disabled = true;
        btn.textContent = '…';
        try {
          const blob = await generateReportPdf({
            title: calc.title,
            module_type: calc.module_type,
            project_name: proj ? proj.customer_name : '',
            project_address: proj ? proj.address : '',
            input_json: calc.input_json,
            output_json: calc.output_json,
            created_at: calc.updated_at,
          });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `idrokit-report-${calc.module_type}-${calc.client_uuid.slice(0, 8)}.pdf`;
          a.click();
          URL.revokeObjectURL(url);
          showToast('Report PDF scaricato.');
        } catch (err) {
          showToast(`Errore PDF: ${err.message}`);
        } finally {
          btn.disabled = false;
          btn.textContent = 'PDF';
        }
      })
    );

    container.querySelectorAll('[data-del-calc]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        await deleteCalculation(btn.dataset.delCalc);
        showToast('Calcolo eliminato.');
        await render();
      })
    );
  };

  await render();
}

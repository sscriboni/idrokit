/**
 * Vista RF-07 — Assistente AI Google Gemini (via proxy PHP) con coda bozze offline.
 */
import { askGemini, getAuthToken } from '../services/api.js';
import { getMeta, deleteMeta, listAiDrafts, saveAiDraft, deleteAiDraft } from '../storage/db.js';
import { escapeHtml, showToast, DISCLAIMER_DM37 } from './ui-helpers.js';

export async function renderAiView(container) {
  const pendingCtx = await getMeta('pending_ai_context', null);
  if (pendingCtx) {
    await deleteMeta('pending_ai_context');
  }

  let activeController = null;

  const render = async () => {
    const [token, drafts] = await Promise.all([getAuthToken(), listAiDrafts()]);
    const online = navigator.onLine;

    const defaultPrompt = pendingCtx
      ? `Analizza questo calcolo da cantiere e dammi consigli pratici di posa o verifica:\n${pendingCtx.summary}`
      : '';

    container.innerHTML = `
      <section class="card">
        <div class="card-title">
          <span>Assistente Tecnico Gemini</span>
          <span class="status-pill ${online ? 'status-ok' : 'status-warn'}" style="font-size:0.75rem;">
            ${online ? 'Online' : 'Offline — Modalità Bozza'}
          </span>
        </div>

        ${
          !token
            ? `<div class="alert alert-warn">
                Per interrogare Gemini accedi dal pannello <a href="#/settings"><strong>Profilo</strong></a>.
                Anche senza accesso puoi comunque salvare le tue domande in coda offline.
              </div>`
            : ''
        }

        <div class="field" style="margin-top:10px;">
          <label for="ai-prompt">Domanda tecnica / normativa (non inserire nomi o indirizzi di clienti)</label>
          <textarea id="ai-prompt" class="textarea" placeholder="Es. Quali sono le verifiche preliminari prima di una prova di tenuta UNI 11137 su impianto metano esistente?">${escapeHtml(defaultPrompt)}</textarea>
        </div>

        <div class="btn-row">
          <button id="btn-ai-send" class="btn btn-primary" type="button" ${!online || !token ? 'disabled' : ''}>
            Invia a Gemini
          </button>
          <button id="btn-ai-cancel" class="btn btn-danger" type="button" hidden>Annulla</button>
          <button id="btn-ai-draft" class="btn btn-secondary" type="button">Salva in coda offline</button>
        </div>

        <div id="ai-live-output" style="margin-top:12px;"></div>
      </section>

      <section class="card">
        <h2 class="card-title">Cronologia & Bozze Offline (${drafts.length})</h2>
        ${
          drafts.length === 0
            ? '<p class="section-sub" style="margin:0;">Nessuna domanda salvata.</p>'
            : drafts
                .map(
                  (d) => `
                  <div class="list-item" style="flex-direction:column;">
                    <div style="display:flex;justify-content:space-between;width:100%;gap:8px;align-items:center;">
                      <span class="status-pill ${d.status === 'sent' ? 'status-ok' : 'status-warn'}" style="font-size:0.72rem;">
                        ${d.status === 'sent' ? 'Risposta ricevuta' : 'In coda offline'}
                      </span>
                      <div class="btn-row" style="margin:0;">
                        ${
                          d.status !== 'sent' && online && token
                            ? `<button class="btn btn-sm btn-primary" data-send-draft="${escapeHtml(d.id)}" type="button">Invia ora</button>`
                            : ''
                        }
                        <button class="btn btn-sm btn-ghost" data-del-draft="${escapeHtml(d.id)}" type="button">✕</button>
                      </div>
                    </div>
                    <strong style="margin-top:6px;">${escapeHtml(d.prompt)}</strong>
                    ${d.response ? `<div class="ai-answer" style="margin-top:6px;padding:10px;background:var(--surface-alt);border-radius:8px;width:100%;">${escapeHtml(d.response)}</div>` : ''}
                  </div>
                `
                )
                .join('')
        }
      </section>

      <div class="disclaimer">
        Privacy: evita di inserire dati personali dei clienti nei prompt AI. ${DISCLAIMER_DM37}
      </div>
    `;

    const promptEl = container.querySelector('#ai-prompt');
    const outEl = container.querySelector('#ai-live-output');
    const btnSend = container.querySelector('#btn-ai-send');
    const btnCancel = container.querySelector('#btn-ai-cancel');

    const runQuery = async (text, existingDraftId = null) => {
      if (!text.trim()) {
        showToast('Scrivi una domanda tecnica prima di inviare.');
        return;
      }
      activeController = new AbortController();
      btnSend.disabled = true;
      btnCancel.hidden = false;
      outEl.innerHTML = '<div class="alert">Consultazione Gemini in corso…</div>';

      try {
        const res = await askGemini({ prompt: text.trim(), signal: activeController.signal });
        const answer = res.answer || '';
        await saveAiDraft({
          id: existingDraftId || undefined,
          prompt: text.trim(),
          response: answer,
          status: 'sent',
        });
        outEl.innerHTML = `
          <div class="result-box">
            <div class="metric-lbl">Risposta Gemini (${escapeHtml(res.model || 'flash')} · Quota residua: ${res.quota_remaining ?? '—'})</div>
            <div class="ai-answer" style="margin-top:6px;">${escapeHtml(answer)}</div>
          </div>
        `;
        await render();
      } catch (err) {
        outEl.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
      } finally {
        activeController = null;
        btnCancel.hidden = true;
        btnSend.disabled = !navigator.onLine || !(await getAuthToken());
      }
    };

    btnSend.addEventListener('click', () => runQuery(promptEl.value));
    btnCancel.addEventListener('click', () => {
      if (activeController) activeController.abort();
    });

    container.querySelector('#btn-ai-draft').addEventListener('click', async () => {
      const text = promptEl.value.trim();
      if (!text) {
        showToast('Scrivi prima la domanda da salvare in bozza.');
        return;
      }
      await saveAiDraft({ prompt: text, status: 'queued' });
      promptEl.value = '';
      showToast('Domanda salvata in coda offline.');
      await render();
    });

    container.querySelectorAll('[data-send-draft]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const draft = drafts.find((d) => d.id === btn.dataset.sendDraft);
        if (draft) runQuery(draft.prompt, draft.id);
      })
    );

    container.querySelectorAll('[data-del-draft]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        await deleteAiDraft(btn.dataset.delDraft);
        showToast('Elemento rimosso.');
        await render();
      })
    );
  };

  await render();
}

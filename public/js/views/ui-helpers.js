/**
 * Helper UI condivisi: toast, escape HTML sicuro, salvataggio rapido su cantiere, disclaimer DM 37/08.
 */
import { listProjects, saveProject, saveCalculation, setMeta } from '../storage/db.js';

export const DISCLAIMER_DM37 =
  'Strumento di supporto operativo da cantiere: non sostituisce la verifica strumentale né il progetto redatto da professionista abilitato nei casi previsti dalla normativa vigente (es. DM 37/08).';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let toastTimer = null;
export function showToast(message, durationMs = 2600) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, durationMs);
}

/**
 * Monta una barra di azioni rapida per salvare il calcolo corrente in IndexedDB (cantiere)
 * oppure inviare il riepilogo tecnico (senza dati personali) all'assistente AI.
 */
export async function mountActionBar(container, { moduleType, getSnapshot }) {
  const projects = await listProjects();
  const options = projects
    .map((p) => `<option value="${escapeHtml(p.client_uuid)}">${escapeHtml(p.customer_name)}</option>`)
    .join('');

  const wrap = document.createElement('div');
  wrap.className = 'card no-print';
  wrap.innerHTML = `
    <div class="field" style="margin-bottom:8px;">
      <label for="save-project-select">Salva risultato in cantiere (Offline)</label>
      <select id="save-project-select" class="select">
        <option value="">— Nessun cantiere (archivio generico) —</option>
        ${options}
        <option value="__new__">+ Crea nuovo cantiere rapido…</option>
      </select>
    </div>
    <div id="quick-new-project" hidden style="margin-bottom:8px;">
      <input id="quick-project-name" class="input" type="text" placeholder="Nome cantiere / cliente (es. Via Roma 12)" />
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-primary" data-action="save-calc">Salva calcolo</button>
      <button type="button" class="btn btn-secondary" data-action="ask-ai">Chiedi a Gemini</button>
    </div>
  `;

  const sel = wrap.querySelector('#save-project-select');
  const newBox = wrap.querySelector('#quick-new-project');
  const newInput = wrap.querySelector('#quick-project-name');

  sel.addEventListener('change', () => {
    newBox.hidden = sel.value !== '__new__';
    if (!newBox.hidden) newInput.focus();
  });

  wrap.querySelector('[data-action="save-calc"]').addEventListener('click', async () => {
    const snap = getSnapshot();
    if (!snap || !snap.valid) {
      showToast('Completa prima i campi con valori validi.');
      return;
    }

    let projectUuid = sel.value || null;
    if (projectUuid === '__new__') {
      const name = newInput.value.trim();
      if (!name) {
        showToast('Inserisci il nome del nuovo cantiere.');
        newInput.focus();
        return;
      }
      const created = await saveProject({ customer_name: name });
      projectUuid = created.client_uuid;
      const opt = document.createElement('option');
      opt.value = created.client_uuid;
      opt.textContent = created.customer_name;
      sel.insertBefore(opt, sel.lastElementChild);
      sel.value = created.client_uuid;
      newInput.value = '';
      newBox.hidden = true;
    }

    await saveCalculation({
      project_uuid: projectUuid,
      module_type: moduleType,
      title: snap.title,
      input_json: snap.input,
      output_json: snap.output,
    });
    showToast('Calcolo salvato in locale (IndexedDB).');
  });

  wrap.querySelector('[data-action="ask-ai"]').addEventListener('click', async () => {
    const snap = getSnapshot();
    if (!snap || !snap.valid) {
      showToast('Inserisci prima un calcolo valido da analizzare.');
      return;
    }
    // Precompila solo i dati tecnici (mai dati personali cliente)
    await setMeta('pending_ai_context', {
      module: moduleType,
      title: snap.title,
      summary: snap.aiSummary,
    });
    window.location.hash = '#/ai';
  });

  container.appendChild(wrap);
}

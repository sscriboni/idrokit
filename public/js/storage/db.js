/**
 * Storage Offline-First basato su IndexedDB (idrokit_db, schema v2).
 * Include cantieri, calcoli, bozze AI, cataloghi versionati, supporto sync e backup JSON.
 */

const DB_NAME = 'idrokit_db';
const DB_VERSION = 2;

let dbPromise = null;

export function generateUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('projects')) {
        const s = db.createObjectStore('projects', { keyPath: 'client_uuid' });
        s.createIndex('updated_at', 'updated_at');
      }
      if (!db.objectStoreNames.contains('calculations')) {
        const s = db.createObjectStore('calculations', { keyPath: 'client_uuid' });
        s.createIndex('project_uuid', 'project_uuid');
        s.createIndex('updated_at', 'updated_at');
      }
      if (!db.objectStoreNames.contains('ai_drafts')) {
        const s = db.createObjectStore('ai_drafts', { keyPath: 'id' });
        s.createIndex('created_at', 'created_at');
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('catalogs')) {
        db.createObjectStore('catalogs', { keyPath: 'catalog_key' });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Impossibile aprire IndexedDB.'));
  });
  return dbPromise;
}

async function runTx(storeName, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const result = fn(store);
    tx.oncomplete = () => resolve(result && 'result' in result ? result.result : result);
    tx.onerror = () => reject(tx.error);
  });
}

// --- META ---
export async function getMeta(key, fallback = null) {
  const row = await runTx('meta', 'readonly', (s) => s.get(key));
  return row ? row.value : fallback;
}

export async function setMeta(key, value) {
  return runTx('meta', 'readwrite', (s) => s.put({ key, value }));
}

export async function deleteMeta(key) {
  return runTx('meta', 'readwrite', (s) => s.delete(key));
}

// --- CANTIERI (projects) ---
export async function getAllProjectsRaw() {
  return (await runTx('projects', 'readonly', (s) => s.getAll())) || [];
}

export async function listProjects() {
  const rows = await getAllProjectsRaw();
  return rows
    .filter((p) => !p.deleted_at)
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
}

export async function saveProject({ client_uuid, customer_name, address = '', notes = '' }) {
  const now = new Date().toISOString();
  const record = {
    client_uuid: client_uuid || generateUUID(),
    customer_name: String(customer_name || '').trim() || 'Cantiere senza nome',
    address: String(address || '').trim(),
    notes: String(notes || '').trim(),
    updated_at: now,
    deleted_at: null,
    sync_status: 'local',
  };
  await runTx('projects', 'readwrite', (s) => s.put(record));
  return record;
}

export async function deleteProject(client_uuid) {
  const existing = await runTx('projects', 'readonly', (s) => s.get(client_uuid));
  if (!existing) return;
  existing.deleted_at = new Date().toISOString();
  existing.updated_at = existing.deleted_at;
  existing.sync_status = 'local';
  await runTx('projects', 'readwrite', (s) => s.put(existing));
}

// --- CALCOLI (calculations) ---
export async function getAllCalculationsRaw() {
  return (await runTx('calculations', 'readonly', (s) => s.getAll())) || [];
}

export async function listCalculations(projectUuid = null) {
  const rows = await getAllCalculationsRaw();
  const filtered = projectUuid ? rows.filter((c) => c.project_uuid === projectUuid) : rows;
  return filtered.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
}

export async function saveCalculation({ project_uuid, module_type, title, input_json, output_json }) {
  const record = {
    client_uuid: generateUUID(),
    project_uuid: project_uuid || null,
    module_type,
    title: String(title || module_type).trim(),
    input_json,
    output_json,
    updated_at: new Date().toISOString(),
    sync_status: 'local',
  };
  await runTx('calculations', 'readwrite', (s) => s.put(record));
  return record;
}

export async function deleteCalculation(client_uuid) {
  return runTx('calculations', 'readwrite', (s) => s.delete(client_uuid));
}

// --- MERGE SYNC BIDIREZIONALE (last-write-wins) ---
export async function applySyncResult({ pushedProjectUuids = [], pushedCalcUuids = [], serverProjects = [], serverCalculations = [] }) {
  const db = await openDB();
  const existingProjects = await getAllProjectsRaw();
  const existingCalcs = await getAllCalculationsRaw();

  const projMap = new Map(existingProjects.map((p) => [p.client_uuid, p]));
  const calcMap = new Map(existingCalcs.map((c) => [c.client_uuid, c]));

  await new Promise((resolve, reject) => {
    const tx = db.transaction(['projects', 'calculations'], 'readwrite');
    const pStore = tx.objectStore('projects');
    const cStore = tx.objectStore('calculations');

    for (const uuid of pushedProjectUuids) {
      const local = projMap.get(uuid);
      if (local) {
        local.sync_status = 'synced';
        pStore.put(local);
      }
    }
    for (const uuid of pushedCalcUuids) {
      const local = calcMap.get(uuid);
      if (local) {
        local.sync_status = 'synced';
        cStore.put(local);
      }
    }

    for (const sp of serverProjects) {
      const local = projMap.get(sp.client_uuid);
      if (!local || (sp.updated_at || '') >= (local.updated_at || '')) {
        pStore.put({ ...sp, sync_status: 'synced' });
      }
    }
    for (const sc of serverCalculations) {
      const local = calcMap.get(sc.client_uuid);
      if (!local || (sc.updated_at || '') >= (local.updated_at || '')) {
        cStore.put({ ...sc, sync_status: 'synced' });
      }
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// --- CATALOGHI VERSIONATI ---
export async function listCatalogs() {
  return (await runTx('catalogs', 'readonly', (s) => s.getAll())) || [];
}

export async function getCatalog(catalogKey) {
  return runTx('catalogs', 'readonly', (s) => s.get(catalogKey));
}

export async function putCatalog({ catalog_key, version, payload, updated_at }) {
  return runTx('catalogs', 'readwrite', (s) =>
    s.put({
      catalog_key,
      version,
      payload,
      updated_at: updated_at || new Date().toISOString(),
    })
  );
}

// --- BOZZE AI OFFLINE ---
export async function listAiDrafts() {
  const rows = await runTx('ai_drafts', 'readonly', (s) => s.getAll());
  return (rows || []).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
}

export async function saveAiDraft({ id, project_uuid = null, prompt, response = null, status = 'queued' }) {
  const record = {
    id: id || generateUUID(),
    project_uuid,
    prompt: String(prompt || '').trim(),
    response,
    status,
    created_at: new Date().toISOString(),
  };
  await runTx('ai_drafts', 'readwrite', (s) => s.put(record));
  return record;
}

export async function deleteAiDraft(id) {
  return runTx('ai_drafts', 'readwrite', (s) => s.delete(id));
}

// --- BACKUP / PORTABILITÀ JSON ---
export async function exportAllData() {
  const [projects, calculations, ai_drafts] = await Promise.all([
    getAllProjectsRaw(),
    getAllCalculationsRaw(),
    runTx('ai_drafts', 'readonly', (s) => s.getAll()),
  ]);

  return {
    app: 'IdroKit',
    schema_version: DB_VERSION,
    exported_at: new Date().toISOString(),
    data: {
      projects: projects || [],
      calculations: calculations || [],
      ai_drafts: ai_drafts || [],
    },
  };
}

export async function importAllData(payload) {
  if (!payload || payload.app !== 'IdroKit' || !payload.data) {
    throw new Error('File di backup IdroKit non valido.');
  }
  const { projects = [], calculations = [], ai_drafts = [] } = payload.data;
  const db = await openDB();

  await new Promise((resolve, reject) => {
    const tx = db.transaction(['projects', 'calculations', 'ai_drafts'], 'readwrite');
    for (const p of projects) {
      if (p && p.client_uuid) tx.objectStore('projects').put(p);
    }
    for (const c of calculations) {
      if (c && c.client_uuid) tx.objectStore('calculations').put(c);
    }
    for (const a of ai_drafts) {
      if (a && a.id) tx.objectStore('ai_drafts').put(a);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return {
    projects: projects.length,
    calculations: calculations.length,
    ai_drafts: ai_drafts.length,
  };
}

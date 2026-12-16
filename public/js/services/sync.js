/**
 * Servizio Fase 2: Sincronizzazione bidirezionale IndexedDB <-> MySQL
 * e aggiornamento incrementale cataloghi tecnici versionati.
 */
import {
  getAllProjectsRaw,
  getAllCalculationsRaw,
  applySyncResult,
  getMeta,
  setMeta,
  getCatalog,
  putCatalog,
} from '../storage/db.js';
import {
  getAuthToken,
  syncWithServer,
  fetchCatalogManifest,
  fetchCatalogByKey,
} from './api.js';

let syncInProgress = false;

export async function syncNow() {
  if (syncInProgress) {
    return { skipped: true, reason: 'already_running' };
  }
  if (!navigator.onLine) {
    return { skipped: true, reason: 'offline' };
  }
  const token = await getAuthToken();
  if (!token) {
    return { skipped: true, reason: 'unauthenticated' };
  }

  syncInProgress = true;
  try {
    const [allProjects, allCalcs, lastSyncAt] = await Promise.all([
      getAllProjectsRaw(),
      getAllCalculationsRaw(),
      getMeta('last_sync_at', null),
    ]);

    const pendingProjects = allProjects.filter((p) => p.sync_status !== 'synced');
    const pendingCalcs = allCalcs.filter((c) => c.sync_status !== 'synced');

    const res = await syncWithServer({
      last_sync_at: lastSyncAt,
      projects: pendingProjects,
      calculations: pendingCalcs,
    });

    await applySyncResult({
      pushedProjectUuids: pendingProjects.map((p) => p.client_uuid),
      pushedCalcUuids: pendingCalcs.map((c) => c.client_uuid),
      serverProjects: res.projects || [],
      serverCalculations: res.calculations || [],
    });

    if (res.server_time) {
      await setMeta('last_sync_at', res.server_time);
    }

    return {
      ok: true,
      pushedProjects: pendingProjects.length,
      pushedCalculations: pendingCalcs.length,
      pulledProjects: (res.projects || []).length,
      pulledCalculations: (res.calculations || []).length,
      serverTime: res.server_time,
    };
  } finally {
    syncInProgress = false;
  }
}

export async function updateCatalogsIfNeeded() {
  if (!navigator.onLine) {
    return { ok: false, reason: 'offline', updated: [] };
  }

  const manifestRes = await fetchCatalogManifest();
  const entries = manifestRes.catalogs || [];
  const updated = [];

  for (const item of entries) {
    const local = await getCatalog(item.catalog_key);
    if (!local || local.version !== item.version) {
      const full = await fetchCatalogByKey(item.catalog_key);
      await putCatalog({
        catalog_key: item.catalog_key,
        version: full.version,
        payload: full.payload,
        updated_at: full.updated_at,
      });
      updated.push(item.catalog_key);
    }
  }

  await setMeta('catalogs_last_check', new Date().toISOString());
  return { ok: true, updated, total: entries.length };
}

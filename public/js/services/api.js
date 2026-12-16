/**
 * Client REST verso il backend PHP (./api/*).
 * Gestisce automaticamente offline, token Bearer, timeout, AbortController e PDF blob.
 */
import { getMeta, setMeta, deleteMeta } from '../storage/db.js';

const API_BASE = './api';

export async function getAuthToken() {
  return getMeta('auth_token', null);
}

export async function getCachedUser() {
  return getMeta('user_profile', null);
}

export async function saveSession(token, user) {
  await setMeta('auth_token', token);
  await setMeta('user_profile', user);
}

export async function clearSession() {
  await deleteMeta('auth_token');
  await deleteMeta('user_profile');
}

async function apiRequest(path, { method = 'GET', body = null, timeoutMs = 15000, signal = null, expectBlob = false } = {}) {
  if (!navigator.onLine) {
    throw new Error('Sei offline. Questa funzione richiede una connessione internet.');
  }

  const token = await getAuthToken();
  const headers = { Accept: expectBlob ? 'application/pdf, application/json' : 'application/json' };
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (signal) {
    signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : null,
      signal: controller.signal,
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const msg = data.message || data.error || `Errore server (${res.status})`;
      const err = new Error(msg);
      err.status = res.status;
      err.code = data.error || null;
      throw err;
    }

    if (expectBlob) {
      return res.blob();
    }
    return res.json();
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Richiesta annullata o timeout scaduto.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHealth() {
  return apiRequest('/health', { timeoutMs: 8000 });
}

export async function registerUser({ email, password, company_name }) {
  const res = await apiRequest('/auth/register', {
    method: 'POST',
    body: { email, password, company_name },
  });
  if (res.token && res.user) {
    await saveSession(res.token, res.user);
  }
  return res;
}

export async function loginUser({ email, password }) {
  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  if (res.token && res.user) {
    await saveSession(res.token, res.user);
  }
  return res;
}

export async function fetchMe() {
  const res = await apiRequest('/auth/me');
  if (res.user) {
    await setMeta('user_profile', res.user);
  }
  return res;
}

export async function updateProfile({ company_name, vat_number, phone }) {
  const res = await apiRequest('/auth/profile', {
    method: 'PUT',
    body: { company_name, vat_number, phone },
  });
  if (res.user) {
    await setMeta('user_profile', res.user);
  }
  return res;
}

export async function askGemini({ prompt, context = null, project_id = null, signal = null }) {
  return apiRequest('/ai/ask', {
    method: 'POST',
    body: { prompt, context, project_id },
    timeoutMs: 28000,
    signal,
  });
}

// --- FASE 2: SYNC, CATALOGHI & PDF ---
export async function syncWithServer({ last_sync_at, projects, calculations }) {
  return apiRequest('/sync', {
    method: 'POST',
    body: { last_sync_at, projects, calculations },
    timeoutMs: 20000,
  });
}

export async function fetchCatalogManifest() {
  return apiRequest('/catalogs/manifest', { timeoutMs: 10000 });
}

export async function fetchCatalogByKey(key) {
  return apiRequest(`/catalogs/${encodeURIComponent(key)}`, { timeoutMs: 15000 });
}

export async function generateReportPdf(reportPayload) {
  return apiRequest('/reports/pdf', {
    method: 'POST',
    body: reportPayload,
    timeoutMs: 20000,
    expectBlob: true,
  });
}

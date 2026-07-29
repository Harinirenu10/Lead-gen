import { BACKEND_URL } from '../constants/dashboard';

const TOKEN_KEY = 'sbi_source_registry_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function parseJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Request failed with HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function buildQuery(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'All') {
      search.set(key, value);
    }
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

export async function login(email, password) {
  const response = await fetch(`${BACKEND_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await parseJson(response);
  setToken(data.token);
  return data;
}

export function logout() {
  setToken(null);
}

export async function fetchSources(params) {
  const response = await fetch(`${BACKEND_URL}/api/sources${buildQuery(params)}`, {
    headers: { Accept: 'application/json', ...authHeaders() },
  });
  return parseJson(response);
}

export async function createSource(payload) {
  const response = await fetch(`${BACKEND_URL}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return parseJson(response);
}

export async function updateSource({ id, payload }) {
  const response = await fetch(`${BACKEND_URL}/api/sources/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return parseJson(response);
}

export async function deleteSource(id) {
  const response = await fetch(`${BACKEND_URL}/api/sources/${id}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json', ...authHeaders() },
  });
  return parseJson(response);
}

export async function updateSourceStatus({ id, enabled }) {
  const response = await fetch(`${BACKEND_URL}/api/sources/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...authHeaders() },
    body: JSON.stringify({ enabled }),
  });
  return parseJson(response);
}

export async function updateSourceHealth({ id, health_status: healthStatus }) {
  const response = await fetch(`${BACKEND_URL}/api/sources/${id}/health`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...authHeaders() },
    body: JSON.stringify({ health_status: healthStatus }),
  });
  return parseJson(response);
}

export async function runSource(id) {
  const response = await fetch(`${BACKEND_URL}/api/sources/${id}/run`, {
    method: 'PATCH',
    headers: { Accept: 'application/json', ...authHeaders() },
  });
  return parseJson(response);
}

export async function updateSourcePriority({ id, priority }) {
  const response = await fetch(`${BACKEND_URL}/api/sources/${id}/priority`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...authHeaders() },
    body: JSON.stringify({ priority }),
  });
  return parseJson(response);
}

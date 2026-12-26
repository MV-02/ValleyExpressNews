const BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");

async function handle(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export function getArticles(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return fetch(`${BASE}/articles${qs ? `?${qs}` : ""}`).then(handle);
}

export function getArticle(slug) {
  return fetch(`${BASE}/articles/${slug}`).then(handle);
}

export function getMediaUrl(mediaUrl) {
  if (!mediaUrl || !mediaUrl.startsWith("/api/media/")) return mediaUrl || "";
  const apiOrigin = new URL(BASE, window.location.origin).origin;
  return new URL(mediaUrl, apiOrigin).toString();
}

export function getCategories() {
  return fetch(`${BASE}/categories`).then(handle);
}

export function getRssFeedUrl() {
  return `${BASE}/rss.xml`;
}

export function createCategory(name) {
  return fetch(`${BASE}/categories`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name })
  }).then(handle);
}

export function updateCategory(id, name) {
  return fetch(`${BASE}/categories/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name })
  }).then(handle);
}

export function deleteCategory(id) {
  return fetch(`${BASE}/categories/${id}`, {
    method: "DELETE",
    headers: authHeaders()
  }).then(handle);
}

export function login(username, password) {
  return fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  }).then(handle);
}

export function requestPasswordReset(email) {
  return fetch(`${BASE}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email })
  }).then(handle);
}

export function resetPassword(token, password) {
  return fetch(`${BASE}/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password })
  }).then(handle);
}

export function applyAsJournalist(data) {
  return fetch(`${BASE}/auth/journalist-applications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }).then(handle);
}

function authHeaders() {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function getManagedArticles() {
  return fetch(`${BASE}/articles/mine`, { headers: authHeaders() }).then(handle);
}

export function getAdminArticles(params = {}) {
  const query = new URLSearchParams(params).toString();
  return fetch(`${BASE}/articles/manage${query ? `?${query}` : ""}`, {
    headers: authHeaders()
  }).then(handle);
}

export function getManagedArticle(id) {
  return fetch(`${BASE}/articles/manage/${id}`, { headers: authHeaders() }).then(handle);
}

export function getJournalistApplications() {
  return fetch(`${BASE}/auth/journalist-applications`, { headers: authHeaders() }).then(handle);
}

export function updateJournalistApplication(id, status) {
  return fetch(`${BASE}/auth/journalist-applications/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ status })
  }).then(handle);
}

function saveArticle(url, method, data, mediaFile) {
  const headers = authHeaders();
  let body;

  if (mediaFile) {
    body = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) body.append(key, String(value));
    });
    body.append("media", mediaFile);
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(data);
  }

  return fetch(url, {
    method,
    headers,
    body
  }).then(handle);
}

export function createArticle(data, mediaFile) {
  return saveArticle(`${BASE}/articles`, "POST", data, mediaFile);
}

export function updateArticle(id, data, mediaFile) {
  return saveArticle(`${BASE}/articles/${id}`, "PUT", data, mediaFile);
}

export function deleteArticle(id) {
  return fetch(`${BASE}/articles/${id}`, {
    method: "DELETE",
    headers: { ...authHeaders() }
  }).then(handle);
}

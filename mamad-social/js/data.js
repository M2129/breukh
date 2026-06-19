// data.js — toutes les opérations passent par l'API REST → data/data.json
// Aucun localStorage. Le serveur (server.js) lit et écrit le fichier JSON.

const API = '/api';

// ── session en mémoire (variable JS, perdue au rechargement → normal sans back-session) ──
let _session = null;

// ── Utilitaires ──
async function apiFetch(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Erreur réseau' }));
    throw new Error(err.error || 'Erreur serveur');
  }
  return res.json();
}

// ── Chargement initial ──
async function loadData() {
  return apiFetch('/data');
}

// ── Users ──
async function getUsers() {
  const data = await loadData();
  return data.users;
}

async function getUserById(id) {
  const users = await getUsers();
  return users.find(u => u.id === id) || null;
}

// Cache synchrone utilisateurs (chargé au démarrage)
let _usersCache = [];
async function warmUsersCache() {
  _usersCache = await getUsers();
}
function getUserSync(id) {
  return _usersCache.find(u => u.id === id) || null;
}

async function createUser(name, email, password) {
  try {
    const user = await apiFetch('/users', { method: 'POST', body: { name, email, password } });
    _usersCache.push(user);
    return user;
  } catch (e) {
    return null; // email déjà utilisé
  }
}

async function loginUser(email, password) {
  try {
    return await apiFetch('/login', { method: 'POST', body: { email, password } });
  } catch (e) {
    return null;
  }
}

// ── Session (mémoire uniquement) ──
function getSession() { return _session; }
function setSession(user) { _session = { userId: user.id, user }; }
function clearSession() { _session = null; }
function getCurrentUser() { return _session ? _session.user : null; }

// ── Posts ──
async function getPosts() {
  return apiFetch('/posts');
}

async function createPost(authorId, content) {
  return apiFetch('/posts', { method: 'POST', body: { authorId, content } });
}

async function toggleLike(postId, userId) {
  return apiFetch(`/posts/${postId}/like`, { method: 'PATCH', body: { userId } });
}

async function addComment(postId, authorId, text) {
  return apiFetch(`/posts/${postId}/comments`, { method: 'POST', body: { authorId, text } });
}

async function deletePost(postId, userId) {
  try {
    await apiFetch(`/posts/${postId}`, { method: 'DELETE', body: { userId } });
    return true;
  } catch (e) {
    return false;
  }
}

// ── Profil ──
async function updateProfile(userId, fields) {
  const updated = await apiFetch(`/users/${userId}`, { method: 'PATCH', body: fields });
  // Maj du cache + de la session si c'est l'utilisateur courant
  const idx = _usersCache.findIndex(u => u.id === userId);
  if (idx > -1) _usersCache[idx] = updated;
  if (_session && _session.userId === userId) _session.user = updated;
  return updated;
}

// ── Paramètres ──
async function updateSettings(userId, settingsPatch) {
  const settings = await apiFetch(`/users/${userId}/settings`, { method: 'PATCH', body: settingsPatch });
  if (_session && _session.userId === userId) _session.user.settings = settings;
  const idx = _usersCache.findIndex(u => u.id === userId);
  if (idx > -1) _usersCache[idx].settings = settings;
  return settings;
}

// ── 2FA ──
async function get2FASetup(userId) {
  return apiFetch(`/users/${userId}/2fa/setup`, { method: 'POST' });
}

async function confirm2FA(userId, code) {
  try {
    const result = await apiFetch(`/users/${userId}/2fa/confirm`, { method: 'POST', body: { code } });
    if (_session && _session.userId === userId) _session.user.twoFactor = result;
    return result;
  } catch (e) {
    return null;
  }
}

async function disable2FA(userId) {
  const result = await apiFetch(`/users/${userId}/2fa/disable`, { method: 'POST' });
  if (_session && _session.userId === userId) _session.user.twoFactor = result;
  return result;
}

// ── Trends ──
async function getTrends() {
  const data = await loadData();
  return data.trends || [];
}

// ── Helpers ──
function timeAgo(dateStr) {
  const now = new Date();
  const d = new Date(dateStr);
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff/60)}min ago`;
  if (diff < 86400) return `${Math.floor(diff/3600)}h ago`;
  return `${Math.floor(diff/86400)}j ago`;
}

window.DB = {
  loadData, getUsers, getUserById, getUserSync, warmUsersCache,
  createUser, loginUser,
  getSession, setSession, clearSession, getCurrentUser,
  getPosts, createPost, toggleLike, addComment, deletePost,
  updateProfile, updateSettings, get2FASetup, confirm2FA, disable2FA,
  getTrends, timeAgo
};

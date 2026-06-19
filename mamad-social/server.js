// server.js — Mini serveur Express : lit/écrit data/data.json
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data', 'data.json');

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // sert index.html + assets

// ── Helpers ──
function readData() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// ── GET /api/data  → tout lire ──
app.get('/api/data', (req, res) => {
  res.json(readData());
});

// ── POST /api/users  → créer un utilisateur ──
app.post('/api/users', (req, res) => {
  const { name, email, password } = req.body;
  const data = readData();
  if (data.users.find(u => u.email === email)) {
    return res.status(409).json({ error: 'Email déjà utilisé.' });
  }
  const colors = ['#4F46E5','#0EA5E9','#10B981','#F59E0B','#EC4899','#8B5CF6'];
  const user = {
    id: 'u' + Date.now(),
    name, email, password,
    role: 'Membre',
    avatar: name.slice(0,2).toUpperCase(),
    avatarColor: colors[Math.floor(Math.random() * colors.length)]
  };
  data.users.push(user);
  writeData(data);
  res.json(user);
});

// ── POST /api/login  → authentifier ──
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const data = readData();
  const user = data.users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
  res.json(user);
});

// ── GET /api/posts  → lire les posts ──
app.get('/api/posts', (req, res) => {
  const data = readData();
  const sorted = [...data.posts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(sorted);
});

// ── POST /api/posts  → créer un post ──
app.post('/api/posts', (req, res) => {
  const { authorId, content } = req.body;
  const data = readData();
  const post = {
    id: 'p' + Date.now(),
    authorId, content,
    image: null,
    likes: [],
    comments: [],
    shares: 0,
    createdAt: new Date().toISOString()
  };
  data.posts.unshift(post);
  writeData(data);
  res.json(post);
});

// ── PATCH /api/posts/:id/like  → toggle like ──
app.patch('/api/posts/:id/like', (req, res) => {
  const { userId } = req.body;
  const data = readData();
  const post = data.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post introuvable.' });
  const idx = post.likes.indexOf(userId);
  if (idx === -1) post.likes.push(userId);
  else post.likes.splice(idx, 1);
  writeData(data);
  res.json({ liked: idx === -1, likes: post.likes });
});

// ── POST /api/posts/:id/comments  → ajouter un commentaire ──
app.post('/api/posts/:id/comments', (req, res) => {
  const { authorId, text } = req.body;
  const data = readData();
  const post = data.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post introuvable.' });
  const comment = {
    id: 'c' + Date.now(),
    authorId, text,
    createdAt: new Date().toISOString()
  };
  post.comments.push(comment);
  writeData(data);
  res.json(comment);
});

// ── DELETE /api/posts/:id  → supprimer un post ──
app.delete('/api/posts/:id', (req, res) => {
  const { userId } = req.body;
  const data = readData();
  const idx = data.posts.findIndex(p => p.id === req.params.id && p.authorId === userId);
  if (idx === -1) return res.status(403).json({ error: 'Accès refusé ou post introuvable.' });
  data.posts.splice(idx, 1);
  writeData(data);
  res.json({ success: true });
});

// ── PATCH /api/users/:id  → mettre à jour le profil ──
app.patch('/api/users/:id', (req, res) => {
  const data = readData();
  const user = data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });
  const { name, email, password, bio, location } = req.body;
  if (name !== undefined) user.name = name;
  if (email !== undefined) user.email = email;
  if (password) user.password = password;
  if (bio !== undefined) user.bio = bio;
  if (location !== undefined) user.location = location;
  writeData(data);
  res.json(user);
});

// ── PATCH /api/users/:id/settings  → mettre à jour les préférences ──
app.patch('/api/users/:id/settings', (req, res) => {
  const data = readData();
  const user = data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });
  user.settings = { ...user.settings, ...req.body, notifications: { ...user.settings.notifications, ...(req.body.notifications || {}) } };
  writeData(data);
  res.json(user.settings);
});

// ── POST /api/users/:id/2fa/setup  → générer/relire les infos de configuration 2FA ──
app.post('/api/users/:id/2fa/setup', (req, res) => {
  const data = readData();
  const user = data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });
  res.json({
    secretKey: user.twoFactor.secretKey,
    backupCodes: user.twoFactor.backupCodes
  });
});

// ── POST /api/users/:id/2fa/confirm  → valider le code et activer la 2FA ──
app.post('/api/users/:id/2fa/confirm', (req, res) => {
  const { code } = req.body;
  const data = readData();
  const user = data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });
  if (!code || code.replace(/\s/g, '').length !== 6) {
    return res.status(400).json({ error: 'Code de vérification invalide.' });
  }
  user.twoFactor.enabled = true;
  user.twoFactor.method = 'Application d\'authentification';
  user.twoFactor.activatedAt = new Date().toISOString();
  writeData(data);
  res.json(user.twoFactor);
});

// ── POST /api/users/:id/2fa/disable  → désactiver la 2FA ──
app.post('/api/users/:id/2fa/disable', (req, res) => {
  const data = readData();
  const user = data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });
  user.twoFactor.enabled = false;
  user.twoFactor.method = null;
  user.twoFactor.activatedAt = null;
  writeData(data);
  res.json(user.twoFactor);
});

app.listen(PORT, () => {
  console.log(`✅ Mamad Social → http://localhost:${PORT}`);
  console.log(`   Les données sont dans data/data.json`);
});

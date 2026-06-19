// views/settings.js — Vue Paramètres
// Cartes : Compte, Sécurité (2FA), Confidentialité, Notifications, Apparence + résumé profil
// Toutes les actions persistent via DB.updateProfile / DB.updateSettings → API → data.json

async function renderSettingsView() {
  const app = document.getElementById('app');
  app.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100vh;color:#94A3B8;font-size:14px">Chargement...</div>`;

  const user = DB.getCurrentUser();
  if (!user) { Router.navigate('#/login'); return; }

  await Store.hydrate();
  const state = Store.getState();

  app.innerHTML = '';
  const shell = document.createElement('div');
  shell.className = 'feed-shell';

  shell.appendChild(Components.buildTopNav(user, { active: 'home' }));

  const body = document.createElement('div');
  body.className = 'feed-body';
  body.appendChild(Components.buildSidebarLeft({ active: 'settings' }));
  body.appendChild(buildSettingsCenter(user, state));
  shell.appendChild(body);

  shell.appendChild(Components.buildAppFooter());
  app.appendChild(shell);
}

function buildSettingsCenter(user, state) {
  const center = document.createElement('div');
  center.className = 'feed-center';

  const header = document.createElement('div');
  header.className = 'settings-header';
  header.innerHTML = `
    <span class="settings-title">Paramètres</span>
    <span class="settings-subtitle">Gérez vos informations personnelles et vos préférences d'application.</span>
  `;
  center.appendChild(header);

  const grid = document.createElement('div');
  grid.className = 'settings-grid';
  grid.appendChild(buildAccountCard(user));
  grid.appendChild(buildSecurityCard(user));
  grid.appendChild(buildPrivacyCard(user));
  grid.appendChild(buildNotificationsCard(user));
  grid.appendChild(buildAppearanceCard(user));
  grid.appendChild(buildProfileSummaryCard(user, state));
  center.appendChild(grid);

  return center;
}

// ── Carte Compte ──
function buildAccountCard(user) {
  const card = document.createElement('div');
  card.className = 'settings-card card';
  card.innerHTML = `
    <span class="settings-card-title">👤 Compte</span>
    <div class="input-group">
      <span class="input-label">Nom complet</span>
      <span class="input-wrap"><input class="input-field" id="set-name" type="text" value="${user.name}"></span>
    </div>
    <div class="input-group">
      <span class="input-label">Email</span>
      <span class="input-wrap"><input class="input-field" id="set-email" type="email" value="${user.email}"></span>
    </div>
    <div class="input-group">
      <span class="input-label">Nouveau mot de passe</span>
      <span class="input-wrap"><input class="input-field" id="set-password" type="password" placeholder="••••••••"></span>
    </div>
    <button class="btn btn-primary settings-save-btn" id="save-account">Enregistrer les modifications</button>
  `;

  card.querySelector('#save-account').addEventListener('click', async () => {
    const btn = card.querySelector('#save-account');
    const name = card.querySelector('#set-name').value.trim();
    const email = card.querySelector('#set-email').value.trim();
    const password = card.querySelector('#set-password').value;

    if (!name || !email.includes('@')) {
      Components.showToast('Veuillez vérifier le nom et l\'email.', 'error');
      return;
    }

    btn.disabled = true;
    const original = btn.textContent;
    btn.innerHTML = '<span class="loader"></span>';

    try {
      const fields = { name, email };
      if (password) fields.password = password;
      await DB.updateProfile(user.id, fields);
      card.querySelector('#set-password').value = '';
      Components.showToast('Informations du compte mises à jour ! ✅', 'success');
      // Rafraîchir l'avatar topnav si le nom a changé
      const topAvatar = document.querySelector('.topnav-user-avatar');
      if (topAvatar) { topAvatar.innerHTML = ''; topAvatar.appendChild(Components.renderAvatar(DB.getCurrentUser(), 'sm')); }
    } catch (e) {
      Components.showToast('Erreur lors de la mise à jour.', 'error');
    }
    btn.disabled = false;
    btn.textContent = original;
  });

  return card;
}

// ── Carte Sécurité ──
function buildSecurityCard(user) {
  const card = document.createElement('div');
  card.className = 'settings-card card';
  const is2FAEnabled = user.twoFactor && user.twoFactor.enabled;

  card.innerHTML = `
    <span class="settings-card-title">🛡️ Sécurité</span>
    <div class="settings-toggle-row">
      <span class="settings-toggle-info">
        <span class="settings-toggle-label">Authentification à deux facteurs (2FA)</span>
        <span class="settings-toggle-desc">Ajoutez une couche de sécurité supplémentaire à votre compte.</span>
      </span>
      <span class="toggle-switch ${is2FAEnabled ? 'on' : ''}" id="toggle-2fa"><span class="toggle-knob"></span></span>
    </div>
    <button class="btn btn-outline" id="manage-2fa-btn">${is2FAEnabled ? 'Gérer les clés de sécurité' : 'Gérer les clés de sécurité'}</button>
    <button class="btn btn-primary settings-save-btn" id="security-action-btn">${is2FAEnabled ? 'Désactiver la 2FA' : 'Enregistrer les modifications'}</button>
  `;

  const toggle = card.querySelector('#toggle-2fa');
  const actionBtn = card.querySelector('#security-action-btn');

  toggle.addEventListener('click', () => {
    if (is2FAEnabled) {
      // Toggle visuel seulement ; la vraie désactivation passe par le bouton dédié
      Components.showToast('Utilisez "Désactiver la 2FA" pour confirmer.');
      return;
    }
    Router.navigate('#/settings/2fa-setup');
  });

  card.querySelector('#manage-2fa-btn').addEventListener('click', () => {
    Router.navigate('#/settings/2fa-setup');
  });

  actionBtn.addEventListener('click', async () => {
    if (is2FAEnabled) {
      if (!confirm('Désactiver la double authentification ?')) return;
      actionBtn.disabled = true;
      await DB.disable2FA(user.id);
      Components.showToast('2FA désactivée.', 'success');
      renderSettingsView(); // re-render pour refléter le nouvel état
    } else {
      Router.navigate('#/settings/2fa-setup');
    }
  });

  return card;
}

// ── Carte Confidentialité ──
function buildPrivacyCard(user) {
  const card = document.createElement('div');
  card.className = 'settings-card card';
  const s = user.settings || {};
  card.innerHTML = `
    <span class="settings-card-title">🔒 Confidentialité</span>
    <div class="settings-toggle-row">
      <span class="settings-toggle-info">
        <span class="settings-toggle-label">Profil public</span>
        <span class="settings-toggle-desc">Autoriser tout le monde à voir votre profil.</span>
      </span>
      <span class="toggle-switch ${s.profilePublic ? 'on' : ''}" data-toggle="profilePublic"><span class="toggle-knob"></span></span>
    </div>
    <div class="settings-toggle-row">
      <span class="settings-toggle-info">
        <span class="settings-toggle-label">Partage de données</span>
        <span class="settings-toggle-desc">Partager les données d'utilisation anonymes.</span>
      </span>
      <span class="toggle-switch ${s.dataSharing ? 'on' : ''}" data-toggle="dataSharing"><span class="toggle-knob"></span></span>
    </div>
    <div class="settings-info-banner">
      ℹ️ Vos données de connexion sont protégées par un chiffrement de bout en bout conforme aux normes du secteur.
    </div>
    <button class="btn btn-primary settings-save-btn" id="save-privacy">Enregistrer les modifications</button>
  `;

  const state = { profilePublic: !!s.profilePublic, dataSharing: !!s.dataSharing };

  card.querySelectorAll('.toggle-switch').forEach(t => {
    t.addEventListener('click', () => {
      const key = t.dataset.toggle;
      state[key] = !state[key];
      t.classList.toggle('on', state[key]);
    });
  });

  card.querySelector('#save-privacy').addEventListener('click', async () => {
    const btn = card.querySelector('#save-privacy');
    btn.disabled = true;
    try {
      await DB.updateSettings(user.id, state);
      Components.showToast('Préférences de confidentialité enregistrées.', 'success');
    } catch (e) {
      Components.showToast('Erreur lors de l\'enregistrement.', 'error');
    }
    btn.disabled = false;
  });

  return card;
}

// ── Carte Notifications ──
function buildNotificationsCard(user) {
  const card = document.createElement('div');
  card.className = 'settings-card card settings-card-wide';
  const n = (user.settings && user.settings.notifications) || {};

  card.innerHTML = `
    <span class="settings-card-title">🔔 Notifications</span>
    <div class="notif-columns">
      <div class="notif-col">
        <span class="notif-col-title">EMAIL</span>
        <span class="notif-check-row"><span class="checkbox-fake ${n.emailDirectMessages ? 'checked' : ''}" data-notif="emailDirectMessages"></span> Messages directs</span>
        <span class="notif-check-row"><span class="checkbox-fake ${n.emailNewMentions ? 'checked' : ''}" data-notif="emailNewMentions"></span> Nouvelles mentions</span>
        <span class="notif-check-row"><span class="checkbox-fake ${n.emailProductUpdates ? 'checked' : ''}" data-notif="emailProductUpdates"></span> Mises à jour du produit</span>
      </div>
      <div class="notif-col">
        <span class="notif-col-title">PUSH (MOBILE/WEB)</span>
        <span class="notif-check-row"><span class="checkbox-fake ${n.pushLikes ? 'checked' : ''}" data-notif="pushLikes"></span> Mentions J'aime</span>
        <span class="notif-check-row"><span class="checkbox-fake ${n.pushComments ? 'checked' : ''}" data-notif="pushComments"></span> Nouveaux commentaires</span>
        <span class="notif-check-row"><span class="checkbox-fake ${n.pushFriendActivity ? 'checked' : ''}" data-notif="pushFriendActivity"></span> Activités des amis</span>
      </div>
    </div>
    <button class="btn btn-primary settings-save-btn" id="save-notifs">Enregistrer les modifications</button>
  `;

  const state = { ...n };

  card.querySelectorAll('.checkbox-fake').forEach(box => {
    box.addEventListener('click', () => {
      const key = box.dataset.notif;
      state[key] = !state[key];
      box.classList.toggle('checked', state[key]);
    });
  });

  card.querySelector('#save-notifs').addEventListener('click', async () => {
    const btn = card.querySelector('#save-notifs');
    btn.disabled = true;
    try {
      await DB.updateSettings(user.id, { notifications: state });
      Components.showToast('Préférences de notifications enregistrées.', 'success');
    } catch (e) {
      Components.showToast('Erreur lors de l\'enregistrement.', 'error');
    }
    btn.disabled = false;
  });

  return card;
}

// ── Carte Apparence ──
function buildAppearanceCard(user) {
  const card = document.createElement('div');
  card.className = 'settings-card card';
  const s = user.settings || {};

  card.innerHTML = `
    <span class="settings-card-title">🎨 Apparence</span>
    <div class="settings-toggle-row">
      <span class="settings-toggle-info">
        <span class="settings-toggle-label">Mode Sombre</span>
        <span class="settings-toggle-desc">Activer le thème visuel sombre.</span>
      </span>
      <span class="toggle-switch ${s.darkMode ? 'on' : ''}" id="toggle-dark"><span class="toggle-knob"></span></span>
    </div>
    <div class="settings-fontsize-row">
      <span class="settings-toggle-label">Taille de police</span>
      <span class="fontsize-slider">
        <span class="fontsize-a-sm">A</span>
        <input type="range" min="0" max="2" value="${s.fontSize === 'sm' ? 0 : s.fontSize === 'lg' ? 2 : 1}" id="fontsize-range">
        <span class="fontsize-a-lg">A</span>
      </span>
    </div>
    <button class="btn btn-primary settings-save-btn" id="save-appearance">Enregistrer les modifications</button>
  `;

  const darkToggle = card.querySelector('#toggle-dark');
  let darkMode = !!s.darkMode;
  darkToggle.addEventListener('click', () => {
    darkMode = !darkMode;
    darkToggle.classList.toggle('on', darkMode);
  });

  card.querySelector('#save-appearance').addEventListener('click', async () => {
    const btn = card.querySelector('#save-appearance');
    const rangeVal = parseInt(card.querySelector('#fontsize-range').value, 10);
    const fontSize = rangeVal === 0 ? 'sm' : rangeVal === 2 ? 'lg' : 'md';
    btn.disabled = true;
    try {
      await DB.updateSettings(user.id, { darkMode, fontSize });
      Components.showToast('Préférences d\'apparence enregistrées.', 'success');
    } catch (e) {
      Components.showToast('Erreur lors de l\'enregistrement.', 'error');
    }
    btn.disabled = false;
  });

  return card;
}

// ── Carte résumé profil (encart violet) ──
function buildProfileSummaryCard(user, state) {
  const card = document.createElement('div');
  card.className = 'profile-summary-card';
  const myPostsCount = state.posts.filter(p => p.authorId === user.id).length;

  card.innerHTML = `
    <span class="profile-summary-avatar-slot"></span>
    <span class="profile-summary-name">${user.name}</span>
    <span class="profile-summary-since">Membre depuis Janvier 2024</span>
    <span class="profile-summary-stats">
      <span class="profile-summary-stat"><span class="profile-summary-num">${formatCount2(user.followers || 0)}</span><span class="profile-summary-label">Abonnés</span></span>
      <span class="profile-summary-stat"><span class="profile-summary-num">${formatCount2(myPostsCount)}</span><span class="profile-summary-label">Publications</span></span>
    </span>
    <button class="btn profile-summary-btn" id="view-my-profile">Voir mon profil public</button>
  `;
  card.querySelector('.profile-summary-avatar-slot').appendChild(Components.renderAvatar(user, 'lg'));
  card.querySelector('#view-my-profile').addEventListener('click', () => Router.navigate('#/profile'));
  return card;
}

function formatCount2(n) {
  if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + 'k';
  return String(n);
}

window.SettingsView = { renderSettingsView };

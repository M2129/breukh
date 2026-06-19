// views/profile.js — Vue Profil Utilisateur
// Affiche la couverture, l'avatar, les stats, les onglets Publications/Photos/Amis,
// et la carte "À propos". Réutilise la nav partagée (topnav + sidebar).

async function renderProfileView() {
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
  body.appendChild(Components.buildSidebarLeft({ active: 'feed' }));
  body.appendChild(buildProfileCenter(user, state));
  shell.appendChild(body);

  shell.appendChild(Components.buildAppFooter());
  app.appendChild(shell);
}

function buildProfileCenter(user, state) {
  const center = document.createElement('div');
  center.className = 'feed-center profile-center';

  // ── Carte profil (couverture + avatar + infos + stats) ──
  const profileCard = document.createElement('div');
  profileCard.className = 'profile-card card';

  const cover = document.createElement('div');
  cover.className = 'profile-cover';
  if (user.coverImage) {
    cover.style.backgroundImage = `url(${user.coverImage})`;
  } else {
    cover.classList.add('profile-cover-placeholder');
  }
  profileCard.appendChild(cover);

  const identity = document.createElement('div');
  identity.className = 'profile-identity';
  identity.innerHTML = `
    <span class="profile-avatar-wrap">
      <span class="profile-avatar-slot"></span>
      <span class="profile-avatar-edit" title="Modifier la photo de profil">✎</span>
    </span>
    <span class="profile-name">${user.name}</span>
    <span class="profile-bio">${user.bio || ''}</span>
    ${user.location ? `<span class="profile-location">📍 ${user.location}</span>` : ''}
    <span class="profile-stats">
      <span class="profile-stat"><span class="profile-stat-num">${formatCount(state.posts.filter(p => p.authorId === user.id).length || 0)}</span><span class="profile-stat-label">Publications</span></span>
      <span class="profile-stat"><span class="profile-stat-num">${formatCount(user.followers || 0)}</span><span class="profile-stat-label">Abonnés</span></span>
      <span class="profile-stat"><span class="profile-stat-num">${formatCount(user.following || 0)}</span><span class="profile-stat-label">Suivis</span></span>
    </span>
  `;
  identity.querySelector('.profile-avatar-slot').appendChild(Components.renderAvatar(user, 'xl'));
  identity.querySelector('.profile-avatar-edit').addEventListener('click', () => Components.showToast('Changement de photo — bientôt disponible !'));
  profileCard.appendChild(identity);

  // ── Tabs ──
  const tabs = document.createElement('div');
  tabs.className = 'profile-tabs';
  tabs.innerHTML = `
    <button class="profile-tab active" data-tab="posts">Publications</button>
    <button class="profile-tab" data-tab="photos">Photos</button>
    <button class="profile-tab" data-tab="friends">Amis</button>
  `;
  profileCard.appendChild(tabs);
  center.appendChild(profileCard);

  // ── Corps : colonne posts + colonne "à propos" ──
  const layout = document.createElement('div');
  layout.className = 'profile-layout';

  const postsCol = document.createElement('div');
  postsCol.className = 'profile-posts-col';
  postsCol.id = 'profile-posts-col';

  const myPosts = state.posts.filter(p => p.authorId === user.id);
  if (myPosts.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state card';
    empty.innerHTML = `<span class="empty-icon">📭</span><span class="empty-title">Aucune publication</span><span class="empty-desc">Vos posts apparaîtront ici.</span>`;
    postsCol.appendChild(empty);
  } else {
    myPosts.forEach((post, i) => {
      const el = Components.renderPost(post, user);
      if (el) { el.style.animationDelay = `${i * 60}ms`; postsCol.appendChild(el); }
    });
  }

  const aboutCard = document.createElement('div');
  aboutCard.className = 'sidebar-card profile-about-card';
  aboutCard.innerHTML = `
    <span class="sidebar-card-header">À propos</span>
    <span class="about-item">💼 ${user.role}</span>
    <span class="about-item">🏫 ODC Sénégal</span>
    ${user.location ? `<span class="about-item">📍 Lives in ${user.location}</span>` : ''}
  `;

  layout.appendChild(postsCol);
  layout.appendChild(aboutCard);
  center.appendChild(layout);

  // ── Interactions tabs (démo : seul "Publications" est implémenté) ──
  tabs.querySelectorAll('.profile-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.querySelectorAll('.profile-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      if (tab.dataset.tab !== 'posts') {
        Components.showToast(`Onglet "${tab.textContent}" — bientôt disponible !`);
      }
    });
  });

  return center;
}

function formatCount(n) {
  if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + 'k';
  return String(n);
}

window.ProfileView = { renderProfileView };

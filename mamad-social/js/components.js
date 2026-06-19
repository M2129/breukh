// components.js — composants réutilisables (async pour getUserSync)

function showToast(message, type = '') {
  let toast = document.getElementById('global-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'global-toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = 'toast ' + type;
  setTimeout(() => toast.classList.add('show'), 10);
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.remove('show'), 3000);
}

function renderAvatar(user, size = 'md') {
  const el = document.createElement('span');
  el.className = `avatar avatar-${size}`;
  el.style.background = user.avatarColor || '#4F46E5';
  el.textContent = user.avatar || user.name.slice(0,2).toUpperCase();
  return el;
}

function highlightTags(text) {
  return text.replace(/(#\w+)/g, '<span class="post-tag">$1</span>');
}

function renderPost(post, currentUser) {
  // Utilise le cache synchrone chargé au démarrage
  const author = DB.getUserSync(post.authorId);
  if (!author) return null;

  const card = document.createElement('div');
  card.className = 'post-card';
  card.dataset.postId = post.id;

  const isLiked = post.likes.includes(currentUser.id);
  const likeCount = post.likes.length;
  const commentCount = post.comments.length;

  card.innerHTML = `
    <div class="post-header">
      <span class="post-header-avatar"></span>
      <span class="post-header-info">
        <span class="post-author">${author.name}</span>
        <span class="post-role">${author.role}</span>
        <span class="post-time">${DB.timeAgo(post.createdAt)}</span>
      </span>
      ${post.authorId === currentUser.id ? `<button class="post-menu-btn" data-post-id="${post.id}">⋯</button>` : ''}
    </div>
    <div class="post-body">${highlightTags(post.content)}</div>
    <div class="post-meta">
      <span class="post-reactions">
        <span class="post-reaction-icon">❤️</span>
        <span class="post-reaction-count">${likeCount > 0 ? likeCount + " j'aime" : ''}</span>
      </span>
      <span class="post-meta-right" data-comments-toggle="${post.id}">
        ${commentCount > 0 ? commentCount + ' commentaire' + (commentCount > 1 ? 's' : '') : ''}
        ${post.shares > 0 ? ' • ' + post.shares + ' partages' : ''}
      </span>
    </div>
    <div class="post-actions">
      <button class="post-action-btn ${isLiked ? 'liked' : ''}" data-like="${post.id}">
        <span class="post-action-icon">${isLiked ? '❤️' : '🤍'}</span> Aimer
      </button>
      <button class="post-action-btn" data-comment-toggle="${post.id}">
        <span class="post-action-icon">💬</span> Commentaire
      </button>
      <button class="post-action-btn" data-share="${post.id}">
        <span class="post-action-icon">↗️</span> Partager
      </button>
    </div>
    <div class="post-comments" id="comments-${post.id}">
      <div class="comments-list" id="comments-list-${post.id}"></div>
      <div class="comment-compose">
        <span class="comment-compose-avatar"></span>
        <input class="comment-input" type="text" placeholder="Écrire un commentaire..." data-comment-input="${post.id}">
        <button class="comment-send-btn" data-comment-send="${post.id}">➤</button>
      </div>
    </div>
  `;

  card.querySelector('.post-header-avatar').appendChild(renderAvatar(author, 'md'));
  card.querySelector('.comment-compose-avatar').appendChild(renderAvatar(currentUser, 'sm'));

  // Commentaires existants
  const commentsList = card.querySelector(`#comments-list-${post.id}`);
  post.comments.forEach(c => {
    const el = renderComment(c);
    if (el) commentsList.appendChild(el);
  });

  // Like (async)
  card.querySelector(`[data-like="${post.id}"]`).addEventListener('click', async () => {
    const btn = card.querySelector(`[data-like="${post.id}"]`);
    btn.disabled = true;
    try {
      const result = await DB.toggleLike(post.id, currentUser.id);
      const reactCount = card.querySelector('.post-reaction-count');
      btn.className = 'post-action-btn ' + (result.liked ? 'liked' : '');
      btn.innerHTML = `<span class="post-action-icon">${result.liked ? '❤️' : '🤍'}</span> Aimer`;
      reactCount.textContent = result.likes.length > 0 ? result.likes.length + " j'aime" : '';
    } catch(e) { showToast('Erreur réseau', 'error'); }
    btn.disabled = false;
  });

  // Toggle comments
  const toggleFn = () => card.querySelector(`#comments-${post.id}`).classList.toggle('open');
  card.querySelector(`[data-comment-toggle="${post.id}"]`).addEventListener('click', toggleFn);
  const metaToggle = card.querySelector(`[data-comments-toggle="${post.id}"]`);
  if (metaToggle) metaToggle.addEventListener('click', toggleFn);

  // Envoyer commentaire (async)
  const commentInput = card.querySelector(`[data-comment-input="${post.id}"]`);
  const commentSend = card.querySelector(`[data-comment-send="${post.id}"]`);

  const sendComment = async () => {
    const text = commentInput.value.trim();
    if (!text) return;
    commentSend.disabled = true;
    try {
      const newComment = await DB.addComment(post.id, currentUser.id, text);
      const el = renderComment(newComment);
      if (el) commentsList.appendChild(el);
      commentInput.value = '';
      // Mettre à jour le compteur
      const metaRight = card.querySelector('.post-meta-right');
      const currentCount = commentsList.querySelectorAll('.comment-item').length;
      if (metaRight) {
        metaRight.textContent = currentCount + ' commentaire' + (currentCount > 1 ? 's' : '');
      }
    } catch(e) { showToast('Erreur réseau', 'error'); }
    commentSend.disabled = false;
  };

  commentSend.addEventListener('click', sendComment);
  commentInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendComment(); });

  // Partager
  card.querySelector(`[data-share="${post.id}"]`).addEventListener('click', () => {
    showToast('Lien copié !');
  });

  // Supprimer (async)
  const menuBtn = card.querySelector(`[data-post-id="${post.id}"]`);
  if (menuBtn) {
    menuBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm('Supprimer ce post ?')) return;
      const ok = await DB.deletePost(post.id, currentUser.id);
      if (ok) {
        card.style.opacity = '0';
        card.style.transform = 'scale(0.97)';
        card.style.transition = 'opacity 0.2s, transform 0.2s';
        setTimeout(() => card.remove(), 200);
        showToast('Post supprimé.', 'success');
      } else {
        showToast('Erreur lors de la suppression.', 'error');
      }
    });
  }

  return card;
}

function renderComment(comment) {
  const author = DB.getUserSync(comment.authorId);
  if (!author) return null;
  const el = document.createElement('div');
  el.className = 'comment-item';
  const avatarSpan = document.createElement('span');
  avatarSpan.appendChild(renderAvatar(author, 'sm'));
  el.appendChild(avatarSpan);
  const bubble = document.createElement('span');
  bubble.className = 'comment-bubble';
  bubble.innerHTML = `<span class="comment-author">${author.name}</span><span class="comment-text">${comment.text}</span>`;
  el.appendChild(bubble);
  return el;
}

// ── Navigation partagée (topnav + dropdown + sidebar gauche) ──
// Réutilisée par toutes les vues protégées : feed, profile, settings, 2FA...

function buildTopNav(user, options = {}) {
  const nav = document.createElement('div');
  nav.className = 'topnav';
  nav.innerHTML = `
    <span class="topnav-brand">Mamad Social</span>
    <span class="topnav-search-wrap">
      <span class="topnav-search-icon">🔍</span>
      <input class="topnav-search" type="text" id="search-input" placeholder="Recherche Mamad">
    </span>
    <span class="topnav-actions">
      <button class="topnav-action-btn ${options.active === 'home' ? 'active' : ''}" id="nav-home"><span class="topnav-action-icon">🏠</span> Home</button>
      <button class="topnav-action-btn" id="nav-messages"><span class="topnav-action-icon">✉️</span> Messages</button>
      <button class="topnav-action-btn topnav-badge-wrap" id="nav-alerts">
        <span class="topnav-action-icon">🔔</span> Alertes
        <span class="badge topnav-badge">5</span>
      </button>
      <button class="topnav-avatar-btn" id="user-menu-btn"><span class="topnav-user-avatar"></span></button>
    </span>
  `;

  nav.querySelector('.topnav-user-avatar').appendChild(renderAvatar(user, 'sm'));

  const dropdown = buildUserDropdown(user);
  nav.appendChild(dropdown);

  nav.querySelector('#user-menu-btn').addEventListener('click', e => {
    e.stopPropagation();
    dropdown.classList.toggle('open');
  });
  document.addEventListener('click', () => dropdown.classList.remove('open'));
  dropdown.addEventListener('click', e => e.stopPropagation());

  nav.querySelector('#nav-home').addEventListener('click', () => Router.navigate('#/feed'));
  nav.querySelector('#nav-messages').addEventListener('click', () => showToast('Messages — bientôt disponible !'));
  nav.querySelector('#nav-alerts').addEventListener('click', () => showToast('Aucune nouvelle alerte.'));

  // Recherche : ne filtre que s'il y a des post-card dans la vue courante (no-op ailleurs)
  nav.querySelector('#search-input').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll('.post-card').forEach(card => {
      const body = card.querySelector('.post-body');
      const text = body ? body.textContent.toLowerCase() : '';
      card.style.display = (!q || text.includes(q)) ? '' : 'none';
    });
  });

  return nav;
}

function buildUserDropdown(user) {
  const dropdown = document.createElement('div');
  dropdown.className = 'user-dropdown';
  dropdown.innerHTML = `
    <span class="dropdown-user-info">
      <span class="dropdown-avatar"></span>
      <span><span class="dropdown-user-name">${user.name}</span><span class="dropdown-user-email">${user.email}</span></span>
    </span>
    <button class="dropdown-item" id="dropdown-profile">👤 Mon profil</button>
    <button class="dropdown-item" id="dropdown-settings">⚙️ Paramètres</button>
    <button class="dropdown-item danger" id="logout-btn">🚪 Se déconnecter</button>
  `;
  dropdown.querySelector('.dropdown-avatar').appendChild(renderAvatar(user, 'md'));
  dropdown.querySelector('#dropdown-profile').addEventListener('click', () => Router.navigate('#/profile'));
  dropdown.querySelector('#dropdown-settings').addEventListener('click', () => Router.navigate('#/settings'));
  dropdown.querySelector('#logout-btn').addEventListener('click', () => {
    DB.clearSession();
    Store.setState({ currentUser: null });
    showToast('Déconnexion réussie.');
    setTimeout(() => Router.navigate('#/login'), 300);
  });
  return dropdown;
}

function buildSidebarLeft(options = {}) {
  const active = options.active || 'feed';
  const sidebar = document.createElement('div');
  sidebar.className = 'sidebar-left';
  sidebar.innerHTML = `
    <span class="sidebar-section-label">Navigation</span>
    <span style="font-size:var(--text-xs);color:var(--color-gray-400);padding:0 var(--sp-3)">Gérer ta vie sociale</span>
    <button class="sidebar-nav-item ${active === 'feed' ? 'active' : ''}" data-nav="feed"><span class="sidebar-nav-icon">📰</span> Fil d'actualité</button>
    <button class="sidebar-nav-item ${active === 'friends' ? 'active' : ''}" data-nav="friends"><span class="sidebar-nav-icon">👥</span> Amis</button>
    <button class="sidebar-nav-item ${active === 'groups' ? 'active' : ''}" data-nav="groups"><span class="sidebar-nav-icon">🧩</span> Groupes</button>
    <button class="sidebar-nav-item ${active === 'settings' ? 'active' : ''}" data-nav="settings"><span class="sidebar-nav-icon">⚙️</span> Paramètres</button>
    <span class="sidebar-divider"></span>
    <span class="sidebar-section-label">Accès rapide</span>
    <button class="sidebar-nav-item" data-nav="saved"><span class="sidebar-nav-icon">🔖</span> Messages enregistrés</button>
    <button class="sidebar-nav-item" data-nav="events"><span class="sidebar-nav-icon">📅</span> Événements</button>
  `;

  const routeMap = { feed: '#/feed', settings: '#/settings' };

  sidebar.querySelectorAll('.sidebar-nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav;
      if (routeMap[target]) {
        Router.navigate(routeMap[target]);
        return;
      }
      sidebar.querySelectorAll('.sidebar-nav-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      showToast(`${btn.textContent.trim()} — bientôt disponible !`);
    });
  });
  return sidebar;
}

function buildAppFooter() {
  const footer = document.createElement('div');
  footer.className = 'app-footer';
  footer.innerHTML = `
    <span><span class="footer-brand">Mamad Social</span> <span class="footer-copy">© 2024 Indigo Social. All rights reserved.</span></span>
    <span class="footer-links">
      <span class="footer-link">Politique de confidentialité</span>
      <span class="footer-link">Conditions d'utilisation</span>
      <span class="footer-link">Politique de Cookies</span>
      <span class="footer-link">Centre d'aide</span>
    </span>
  `;
  return footer;
}

window.Components = {
  showToast, renderAvatar, renderPost, renderComment, highlightTags,
  buildTopNav, buildUserDropdown, buildSidebarLeft, buildAppFooter
};

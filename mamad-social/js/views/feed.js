// views/feed.js — Fil d'actualité (async, API REST)
// Utilise la navigation partagée définie dans components.js (topnav, sidebar, dropdown)

async function renderFeedView() {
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
  body.appendChild(buildFeedCenter(user, state));
  body.appendChild(buildSidebarRight(state));
  shell.appendChild(body);

  shell.appendChild(Components.buildAppFooter());
  app.appendChild(shell);
}

function buildFeedCenter(user, state) {
  const center = document.createElement('div');
  center.className = 'feed-center';
  center.id = 'feed-center';
  center.appendChild(buildComposer(user));

  const postsList = document.createElement('div');
  postsList.id = 'posts-list';
  postsList.style.cssText = 'display:flex;flex-direction:column;gap:var(--sp-4)';

  if (state.posts.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state card';
    empty.innerHTML = `<span class="empty-icon">📭</span><span class="empty-title">Aucun post pour l'instant</span><span class="empty-desc">Soyez le premier à partager quelque chose !</span>`;
    postsList.appendChild(empty);
  } else {
    state.posts.forEach((post, i) => {
      const el = Components.renderPost(post, user);
      if (el) { el.style.animationDelay = `${i * 60}ms`; postsList.appendChild(el); }
    });
  }

  center.appendChild(postsList);
  return center;
}

function buildComposer(user) {
  const composer = document.createElement('div');
  composer.className = 'composer';

  const top = document.createElement('div');
  top.className = 'composer-top';
  top.appendChild(Components.renderAvatar(user, 'md'));

  const textarea = document.createElement('textarea');
  textarea.className = 'composer-textarea';
  textarea.id = 'composer-textarea';
  textarea.placeholder = "Quoi de neuf aujourd'hui ?";
  top.appendChild(textarea);
  composer.appendChild(top);

  const actions = document.createElement('div');
  actions.className = 'composer-actions';
  actions.innerHTML = `
    <span class="composer-tools">
      <button class="composer-tool-btn"><span class="composer-tool-icon">🖼️</span> Photo</button>
      <button class="composer-tool-btn"><span class="composer-tool-icon">🎥</span> Vidéo</button>
      <button class="composer-tool-btn"><span class="composer-tool-icon">😀</span> Emojis</button>
    </span>
    <button class="composer-submit" id="composer-btn" disabled>Publier</button>
  `;
  composer.appendChild(actions);

  const submitBtn = composer.querySelector('#composer-btn');
  textarea.addEventListener('input', () => { submitBtn.disabled = textarea.value.trim().length === 0; });

  submitBtn.addEventListener('click', async () => {
    const content = textarea.value.trim();
    if (!content) return;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="loader"></span>';

    try {
      const post = await DB.createPost(user.id, content);
      textarea.value = '';
      submitBtn.textContent = 'Publier';

      const postsList = document.getElementById('posts-list');
      const empty = postsList.querySelector('.empty-state');
      if (empty) empty.remove();

      const el = Components.renderPost(post, user);
      if (el) { el.style.animationDelay = '0ms'; postsList.insertBefore(el, postsList.firstChild); }
      Components.showToast('Post publié ! 🎉', 'success');
    } catch(e) {
      submitBtn.textContent = 'Publier';
      submitBtn.disabled = false;
      Components.showToast('Erreur lors de la publication.', 'error');
    }
  });

  return composer;
}

function buildSidebarRight(state) {
  const sidebar = document.createElement('div');
  sidebar.className = 'sidebar-right';

  // Tendances
  const trendCard = document.createElement('div');
  trendCard.className = 'sidebar-card';
  trendCard.innerHTML = `<span class="sidebar-card-header">Tendance pour toi</span>`;

  state.trends.forEach(t => {
    const item = document.createElement('div');
    item.className = 'trend-item';
    item.innerHTML = `<span class="trend-category">${t.category}</span><span class="trend-tag">${t.tag}</span><span class="trend-count">${t.posts}</span>`;
    item.addEventListener('click', () => {
      const ta = document.getElementById('composer-textarea');
      if (ta) { ta.value = t.tag + ' '; ta.focus(); document.getElementById('composer-btn').disabled = false; }
    });
    trendCard.appendChild(item);
  });

  const showMore = document.createElement('button');
  showMore.className = 'sidebar-show-more';
  showMore.textContent = 'Afficher plus';
  showMore.addEventListener('click', () => Components.showToast('Plus de tendances — bientôt !'));
  trendCard.appendChild(showMore);
  sidebar.appendChild(trendCard);

  // Suggestions
  const suggestCard = document.createElement('div');
  suggestCard.className = 'sidebar-card';
  suggestCard.innerHTML = `<span class="sidebar-card-header">Qui suivre</span>`;

  const currentUser = DB.getCurrentUser();
  const suggestions = state.users.filter(u => u.id !== currentUser.id).slice(0, 3);

  suggestions.forEach(u => {
    const item = document.createElement('div');
    item.className = 'suggest-item';
    item.appendChild(Components.renderAvatar(u, 'md'));
    const info = document.createElement('span');
    info.className = 'suggest-info';
    info.innerHTML = `<span class="suggest-name">${u.name}</span><span class="suggest-role">${u.role}</span>`;
    const btn = document.createElement('button');
    btn.className = 'suggest-follow-btn';
    btn.textContent = 'Suivre';
    btn.addEventListener('click', () => {
      if (btn.classList.contains('following')) {
        btn.classList.remove('following'); btn.textContent = 'Suivre';
        Components.showToast(`Vous ne suivez plus ${u.name}.`);
      } else {
        btn.classList.add('following'); btn.textContent = 'Suivi ✓';
        Components.showToast(`Vous suivez maintenant ${u.name} !`, 'success');
      }
    });
    item.appendChild(info); item.appendChild(btn);
    suggestCard.appendChild(item);
  });

  const seeAll = document.createElement('button');
  seeAll.className = 'sidebar-show-more';
  seeAll.textContent = 'Voir toutes les suggestions';
  seeAll.addEventListener('click', () => Components.showToast('Plus de suggestions — bientôt !'));
  suggestCard.appendChild(seeAll);
  sidebar.appendChild(suggestCard);

  return sidebar;
}

window.FeedView = { renderFeedView };

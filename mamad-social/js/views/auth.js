// views/auth.js — vues Login et Register (async, API REST)

function renderAuthView(mode) {
  const app = document.getElementById('app');
  app.innerHTML = '';

  const shell = document.createElement('div');
  shell.className = 'auth-shell';

  const hero = document.createElement('div');
  hero.className = 'auth-hero';
  hero.innerHTML = `
    <span class="auth-hero-blob auth-hero-blob-1"></span>
    <span class="auth-hero-blob auth-hero-blob-2"></span>
    <span class="auth-hero-inner">
      <span class="auth-hero-logo">
        Mamad Social
        <span class="auth-hero-logo-underline"></span>
      </span>
      <span class="auth-hero-content">
        <span class="auth-hero-headline">Connectez-vous au monde, sans le bruit.</span>
        <span class="auth-hero-sub">Rejoignez un écosystème social raffiné, conçu pour la clarté, la croissance professionnelle et des relations significatives.</span>
        <span class="auth-hero-features">
          <span class="auth-hero-feature">
            <span class="auth-hero-feature-icon">📰</span>
            <span class="auth-hero-feature-title">Flux Organisé</span>
            <span class="auth-hero-feature-desc">Découvrez du contenu pertinent pour votre croissance.</span>
          </span>
          <span class="auth-hero-feature">
            <span class="auth-hero-feature-icon">👥</span>
            <span class="auth-hero-feature-title">Groupes Ciblés</span>
            <span class="auth-hero-feature-desc">Des communautés de niche pour des discussions d'experts.</span>
          </span>
        </span>
      </span>
      <span class="auth-hero-footer">
        <span class="auth-hero-avatars">
          <span class="auth-hero-avatar-stack" style="background:#4F46E5">FD</span>
          <span class="auth-hero-avatar-stack" style="background:#0EA5E9">CA</span>
          <span class="auth-hero-avatar-stack" style="background:#10B981">CW</span>
        </span>
        <span class="auth-hero-footer-text">Joined by 10k+ professionals this month</span>
      </span>
    </span>
  `;

  const formPanel = document.createElement('div');
  formPanel.className = 'auth-form-panel';

  if (mode === 'login') {
    formPanel.appendChild(renderLoginForm());
  } else {
    formPanel.appendChild(renderRegisterForm());
  }

  shell.appendChild(hero);
  shell.appendChild(formPanel);
  app.appendChild(shell);
}

function renderLoginForm() {
  const inner = document.createElement('div');
  inner.className = 'auth-form-inner';

  inner.innerHTML = `
    <div class="auth-login-card">
      <span class="auth-login-logo-box">🌐</span>
      <span class="auth-login-brand">Mamad Social</span>
      <span class="auth-login-tagline">Rejoignez une communauté axée sur la clarté, l'efficacité et des liens significatifs</span>
    </div>
    <div class="auth-tabs">
      <button class="auth-tab active" id="tab-login">Se connecter</button>
      <button class="auth-tab" id="tab-register">Créer un compte</button>
    </div>
    <span class="auth-form-title">Content de te revoir</span>
    <span class="auth-form-subtitle">Veuillez saisir vos informations pour vous connecter.</span>
    <div class="auth-form-fields">
      <div class="input-group">
        <span class="input-label">Adresse email</span>
        <span class="input-wrap">
          <input class="input-field" type="email" id="login-email" placeholder="nom@entreprise.com" autocomplete="email">
        </span>
        <span class="input-error-msg" id="login-email-err"></span>
      </div>
      <div class="input-group">
        <span class="input-wrap" style="justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="input-label">Mot de passe</span>
          <span class="auth-forgot">Mot de passe oublié ?</span>
        </span>
        <span class="input-wrap" style="position:relative;">
          <input class="input-field" type="password" id="login-pw" placeholder="••••••••" autocomplete="current-password">
          <button class="input-icon-right" id="toggle-pw-login" type="button">👁</button>
        </span>
        <span class="input-error-msg" id="login-pw-err"></span>
      </div>
    </div>
    <button class="btn btn-primary" id="login-submit">Se connecter</button>
    <span class="divider">OU CONTINUEZ AVEC</span>
    <span class="auth-social-row">
      <button class="auth-social-btn"><span class="auth-social-icon">🔵</span> Google</button>
      <button class="auth-social-btn"><span class="auth-social-icon">🔷</span> Facebook</button>
    </span>
    <span class="auth-legal">By continuing, you agree to our <a href="#">Terms of Service</a> and <a href="#">Privacy Policy</a>.</span>
  `;

  inner.querySelector('#tab-register').addEventListener('click', () => Router.navigate('#/register'));
  inner.querySelector('#toggle-pw-login').addEventListener('click', () => {
    const inp = inner.querySelector('#login-pw');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  const submitBtn = inner.querySelector('#login-submit');

  async function handleLogin() {
    const email = inner.querySelector('#login-email').value.trim();
    const pw = inner.querySelector('#login-pw').value;
    const emailErr = inner.querySelector('#login-email-err');
    const pwErr = inner.querySelector('#login-pw-err');
    emailErr.classList.remove('visible');
    pwErr.classList.remove('visible');

    let valid = true;
    if (!email || !email.includes('@')) {
      emailErr.textContent = 'Veuillez saisir un email valide.';
      emailErr.classList.add('visible');
      valid = false;
    }
    if (!pw) {
      pwErr.textContent = 'Veuillez saisir votre mot de passe.';
      pwErr.classList.add('visible');
      valid = false;
    }
    if (!valid) return;

    submitBtn.textContent = '';
    submitBtn.innerHTML = '<span class="loader"></span>';
    submitBtn.disabled = true;

    const user = await DB.loginUser(email, pw);
    submitBtn.textContent = 'Se connecter';
    submitBtn.disabled = false;

    if (!user) {
      pwErr.textContent = 'Email ou mot de passe incorrect.';
      pwErr.classList.add('visible');
      return;
    }
    DB.setSession(user);
    await DB.warmUsersCache();
    Store.setState({ currentUser: user });
    Components.showToast(`Bienvenue, ${user.name} ! 👋`, 'success');
    setTimeout(() => Router.navigate('#/feed'), 400);
  }

  submitBtn.addEventListener('click', handleLogin);
  inner.querySelector('#login-email').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });
  inner.querySelector('#login-pw').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });

  return inner;
}

function renderRegisterForm() {
  const inner = document.createElement('div');
  inner.className = 'auth-form-inner';

  inner.innerHTML = `
    <span class="auth-form-title">Créer un compte</span>
    <span class="auth-form-subtitle">Entrez dans une expérience sociale plus propre et meilleure.</span>
    <span class="auth-social-row">
      <button class="auth-social-btn"><span class="auth-social-icon">🔵</span> Google</button>
      <button class="auth-social-btn"><span class="auth-social-icon">🔷</span> Facebook</button>
    </span>
    <span class="divider">OU CONTINUEZ AVEC</span>
    <div class="auth-form-fields">
      <div class="input-group">
        <span class="input-label">Nom et Prénom</span>
        <span class="input-wrap input-icon-left">
          <span class="input-icon">👤</span>
          <input class="input-field" type="text" id="reg-name" placeholder="John Doe" autocomplete="name">
        </span>
        <span class="input-error-msg" id="reg-name-err"></span>
      </div>
      <div class="input-group">
        <span class="input-label">Adresse email</span>
        <span class="input-wrap input-icon-left">
          <span class="input-icon">✉️</span>
          <input class="input-field" type="email" id="reg-email" placeholder="nom@entreprise.com" autocomplete="email">
        </span>
        <span class="input-error-msg" id="reg-email-err"></span>
      </div>
      <div class="input-group">
        <span class="input-label">Mot de passe</span>
        <span class="input-wrap" style="position:relative;">
          <span style="position:absolute;left:12px;pointer-events:none;color:var(--color-gray-400)">🔒</span>
          <input class="input-field" type="password" id="reg-pw" placeholder="••••••••" autocomplete="new-password" style="padding-left:40px;">
          <button class="input-icon-right" id="toggle-pw-reg" type="button">👁</button>
        </span>
        <span class="input-hint">Doit comporter au moins 8 caractères.</span>
        <span class="input-error-msg" id="reg-pw-err"></span>
      </div>
    </div>
    <span class="checkbox-wrap">
      <input type="checkbox" id="reg-cgu">
      <span class="checkbox-label">I agree to the <a href="#">Terms of Service</a> and <a href="#">Privacy Policy</a></span>
    </span>
    <button class="btn btn-primary" id="reg-submit">Créer un compte</button>
    <span class="auth-switch">Vous avez déjà un compte ? <span class="auth-switch-link" id="go-login">Se connecter</span></span>
  `;

  inner.querySelector('#go-login').addEventListener('click', () => Router.navigate('#/login'));
  inner.querySelector('#toggle-pw-reg').addEventListener('click', () => {
    const inp = inner.querySelector('#reg-pw');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  const submitBtn = inner.querySelector('#reg-submit');

  async function handleRegister() {
    const name = inner.querySelector('#reg-name').value.trim();
    const email = inner.querySelector('#reg-email').value.trim();
    const pw = inner.querySelector('#reg-pw').value;
    const cguChecked = inner.querySelector('#reg-cgu').checked;

    const nameErr = inner.querySelector('#reg-name-err');
    const emailErr = inner.querySelector('#reg-email-err');
    const pwErr = inner.querySelector('#reg-pw-err');
    [nameErr, emailErr, pwErr].forEach(e => e.classList.remove('visible'));

    let valid = true;
    if (!name) { nameErr.textContent = 'Nom requis.'; nameErr.classList.add('visible'); valid = false; }
    if (!email || !email.includes('@')) { emailErr.textContent = 'Email invalide.'; emailErr.classList.add('visible'); valid = false; }
    if (pw.length < 8) { pwErr.textContent = 'Au moins 8 caractères.'; pwErr.classList.add('visible'); valid = false; }
    if (!cguChecked) { Components.showToast('Veuillez accepter les CGU.', 'error'); valid = false; }
    if (!valid) return;

    submitBtn.innerHTML = '<span class="loader"></span>';
    submitBtn.disabled = true;

    const user = await DB.createUser(name, email, pw);
    submitBtn.textContent = 'Créer un compte';
    submitBtn.disabled = false;

    if (!user) {
      emailErr.textContent = 'Cet email est déjà utilisé.';
      emailErr.classList.add('visible');
      return;
    }
    DB.setSession(user);
    await DB.warmUsersCache();
    Store.setState({ currentUser: user });
    Components.showToast(`Compte créé ! Bienvenue ${user.name} 🎉`, 'success');
    setTimeout(() => Router.navigate('#/feed'), 400);
  }

  submitBtn.addEventListener('click', handleRegister);
  return inner;
}

window.AuthView = { renderAuthView };

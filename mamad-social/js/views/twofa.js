// views/twofa.js — Configuration et confirmation de la 2FA
// Étape 1 (#/settings/2fa-setup)   : scan QR + saisie code + codes de secours
// Étape 2 (#/settings/2fa-success) : écran de confirmation "2FA activée"

// ── Étape 1 : Configuration ──
async function renderTwoFASetupView() {
  const app = document.getElementById('app');
  app.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100vh;color:#94A3B8;font-size:14px">Chargement...</div>`;

  const user = DB.getCurrentUser();
  if (!user) { Router.navigate('#/login'); return; }

  let setupInfo;
  try {
    setupInfo = await DB.get2FASetup(user.id);
  } catch (e) {
    setupInfo = { secretKey: user.twoFactor?.secretKey || '----', backupCodes: user.twoFactor?.backupCodes || [] };
  }

  app.innerHTML = '';
  const shell = document.createElement('div');
  shell.className = 'feed-shell';
  shell.appendChild(Components.buildTopNav(user, { active: 'home' }));

  const body = document.createElement('div');
  body.className = 'feed-body';
  body.appendChild(Components.buildSidebarLeft({ active: 'settings' }));
  body.appendChild(buildTwoFASetupCenter(user, setupInfo));
  shell.appendChild(body);
  app.appendChild(shell);
}

function buildTwoFASetupCenter(user, setupInfo) {
  const center = document.createElement('div');
  center.className = 'feed-center twofa-center';

  const card = document.createElement('div');
  card.className = 'twofa-card card';

  card.innerHTML = `
    <span class="twofa-back" id="twofa-back">← Configuration de la validation en deux étapes</span>

    <span class="twofa-step-title">1. Scanner le code QR</span>
    <div class="twofa-qr-row">
      <span class="twofa-qr-desc">Scannez le code QR avec votre application d'authentification (Google Authenticator, Authy, etc.). Si vous ne pouvez pas scanner le code, vous pouvez saisir la clé manuellement.</span>
      <span class="twofa-qr-box">${buildFakeQrSvg()}</span>
    </div>

    <div class="twofa-secret-row">
      <span class="twofa-secret-label">CLÉ SECRÈTE</span>
      <span class="twofa-secret-value">${setupInfo.secretKey}</span>
      <button class="twofa-copy-btn" id="copy-secret" title="Copier">📋</button>
    </div>

    <span class="twofa-divider"></span>

    <span class="twofa-step-title">2. Saisir le code</span>
    <span class="twofa-step-desc">Entrez le code à 6 chiffres généré par votre application pour finaliser la configuration.</span>

    <div class="twofa-code-row">
      <span class="input-label" style="margin-right:auto">Code de vérification</span>
      <input type="text" class="twofa-code-input" id="twofa-code" maxlength="6" placeholder="000000" inputmode="numeric">
      <button class="btn btn-primary twofa-confirm-btn" id="twofa-confirm">✓ Confirmer</button>
    </div>
    <span class="input-error-msg" id="twofa-code-err"></span>

    <span class="twofa-divider"></span>

    <div class="twofa-backup-block">
      <span class="twofa-backup-header">
        <span class="twofa-backup-title">Codes de secours</span>
        <span class="twofa-backup-actions">
          <button class="twofa-icon-btn" id="backup-download" title="Télécharger">⬇️</button>
          <button class="twofa-icon-btn" id="backup-print" title="Imprimer">🖨️</button>
        </span>
      </span>
      <span class="twofa-backup-desc">Conservez ces codes en lieu sûr. Ils vous permettront d'accéder à votre compte si vous perdez l'accès à votre application d'authentification.</span>
      <div class="twofa-backup-grid">
        ${setupInfo.backupCodes.map(c => `<span class="twofa-backup-code">${c}</span>`).join('')}
      </div>
    </div>

    <span class="twofa-footer-note">🔒 Connexion sécurisée par cryptage de bout en bout <span class="twofa-footer-link">Plus d'informations</span></span>
  `;

  center.appendChild(card);

  // Events
  card.querySelector('#twofa-back').addEventListener('click', () => Router.navigate('#/settings'));

  card.querySelector('#copy-secret').addEventListener('click', () => {
    Components.showToast('Clé secrète copiée !', 'success');
  });

  card.querySelector('#backup-download').addEventListener('click', () => {
    Components.showToast('Téléchargement des codes de secours — bientôt disponible !');
  });
  card.querySelector('#backup-print').addEventListener('click', () => {
    Components.showToast('Impression des codes de secours — bientôt disponible !');
  });

  const codeInput = card.querySelector('#twofa-code');
  codeInput.addEventListener('input', () => {
    codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
  });

  const confirmBtn = card.querySelector('#twofa-confirm');
  const confirmHandler = async () => {
    const code = codeInput.value.trim();
    const err = card.querySelector('#twofa-code-err');
    err.classList.remove('visible');

    if (code.length !== 6) {
      err.textContent = 'Le code doit contenir 6 chiffres.';
      err.classList.add('visible');
      return;
    }

    confirmBtn.disabled = true;
    const original = confirmBtn.textContent;
    confirmBtn.innerHTML = '<span class="loader"></span>';

    const result = await DB.confirm2FA(user.id, code);

    if (!result) {
      err.textContent = 'Code de vérification invalide.';
      err.classList.add('visible');
      confirmBtn.disabled = false;
      confirmBtn.textContent = original;
      return;
    }

    Router.navigate('#/settings/2fa-success');
  };

  confirmBtn.addEventListener('click', confirmHandler);
  codeInput.addEventListener('keydown', e => { if (e.key === 'Enter') confirmHandler(); });

  return center;
}

function buildFakeQrSvg() {
  // QR code décoratif généré en CSS/SVG (pas de vraie donnée encodée — démo visuelle)
  let cells = '';
  const size = 9;
  const cell = 14;
  // motif pseudo-aléatoire mais déterministe pour rester stable au re-render
  let seed = 42;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isCorner = (x < 2 && y < 2) || (x > size - 3 && y < 2) || (x < 2 && y > size - 3);
      if (isCorner || rand() > 0.52) {
        cells += `<rect x="${x*cell}" y="${y*cell}" width="${cell-2}" height="${cell-2}" fill="#1E293B"/>`;
      }
    }
  }
  return `<svg viewBox="0 0 ${size*cell} ${size*cell}" width="96" height="96" xmlns="http://www.w3.org/2000/svg" style="background:#fff">${cells}</svg>`;
}

// ── Étape 2 : Confirmation ──
async function renderTwoFASuccessView() {
  const app = document.getElementById('app');
  const user = DB.getCurrentUser();
  if (!user) { Router.navigate('#/login'); return; }

  app.innerHTML = '';
  const shell = document.createElement('div');
  shell.className = 'feed-shell';
  shell.appendChild(Components.buildTopNav(user, { active: 'home' }));

  const body = document.createElement('div');
  body.className = 'feed-body';
  body.appendChild(Components.buildSidebarLeft({ active: 'settings' }));
  body.appendChild(buildTwoFASuccessCenter(user));
  shell.appendChild(body);
  app.appendChild(shell);
}

function buildTwoFASuccessCenter(user) {
  const center = document.createElement('div');
  center.className = 'feed-center twofa-success-center';

  const card = document.createElement('div');
  card.className = 'twofa-success-card card';

  const tf = user.twoFactor || {};
  const dateLabel = tf.activatedAt ? "Aujourd'hui" : "Aujourd'hui";

  card.innerHTML = `
    <span class="twofa-success-icon">✓</span>
    <span class="twofa-success-title">Authentification à deux facteurs activée</span>
    <span class="twofa-success-desc">Votre compte est désormais protégé par une couche de sécurité supplémentaire. Vous devrez saisir un code généré par votre application chaque fois que vous vous connecterez.</span>

    <div class="twofa-summary-box">
      <span class="twofa-summary-title">RÉSUMÉ DE LA CONFIGURATION</span>
      <span class="twofa-summary-row"><span class="twofa-summary-key">Statut</span><span class="twofa-summary-val twofa-summary-active">● Activé</span></span>
      <span class="twofa-summary-row"><span class="twofa-summary-key">Méthode</span><span class="twofa-summary-val">${tf.method || "Application d'authentification"}</span></span>
      <span class="twofa-summary-row"><span class="twofa-summary-key">Date</span><span class="twofa-summary-val">${dateLabel}</span></span>
    </div>

    <button class="btn btn-primary twofa-finish-btn" id="twofa-finish">Terminer</button>
    <span class="twofa-manage-link" id="twofa-manage">Gérer les paramètres de sécurité</span>
  `;

  center.appendChild(card);

  card.querySelector('#twofa-finish').addEventListener('click', () => Router.navigate('#/settings'));
  card.querySelector('#twofa-manage').addEventListener('click', () => Router.navigate('#/settings'));

  return center;
}

window.TwoFAView = { renderTwoFASetupView, renderTwoFASuccessView };

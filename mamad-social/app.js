// app.js — bootstrap

(async function init() {
  // Pré-charger le cache utilisateurs (nécessaire pour les composants synchrones)
  await DB.warmUsersCache();

  // Enregistrer les routes
  Router.on('#/login',    () => AuthView.renderAuthView('login'));
  Router.on('#/register', () => AuthView.renderAuthView('register'));
  Router.on('#/feed',     () => FeedView.renderFeedView());
  Router.on('#/profile',  () => ProfileView.renderProfileView());
  Router.on('#/settings', () => SettingsView.renderSettingsView());
  Router.on('#/settings/2fa-setup',   () => TwoFAView.renderTwoFASetupView());
  Router.on('#/settings/2fa-success', () => TwoFAView.renderTwoFASuccessView());

  // Lancer le routeur
  Router.init();
})();

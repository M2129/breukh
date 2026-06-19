// store.js — état global réactif (async-ready)

const Store = (() => {
  let state = {
    currentUser: null,
    currentView: null,
    posts: [],
    users: [],
    trends: []
  };

  const listeners = [];

  function getState() { return { ...state }; }

  function setState(partial) {
    state = { ...state, ...partial };
    listeners.forEach(fn => fn(state));
  }

  function subscribe(fn) {
    listeners.push(fn);
    return () => {
      const idx = listeners.indexOf(fn);
      if (idx > -1) listeners.splice(idx, 1);
    };
  }

  async function hydrate() {
    await DB.warmUsersCache();
    state.currentUser = DB.getCurrentUser();
    state.posts = await DB.getPosts();
    state.users = await DB.getUsers();
    state.trends = await DB.getTrends();
  }

  return { getState, setState, subscribe, hydrate };
})();

window.Store = Store;

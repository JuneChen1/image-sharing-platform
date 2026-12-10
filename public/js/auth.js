(function () {
  const TOKEN_KEY = 'picshare_token';
  const USER_NAME_KEY = 'picshare_user_name';
  // 導覽列的「找圖片」入口是否顯示（目前關閉，原因見 renderAuthUI）
  const SEARCH_ENTRY_ENABLED = false;
  // 登出後不該再停留的頁面
  const LOGIN_REQUIRED_PAGES = [
    '/auth.html',
    '/collections.html',
    '/profile.html',
    '/change-password.html',
    '/admin.html'
  ];

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUserName() {
    return localStorage.getItem(USER_NAME_KEY);
  }

  function decodeTokenPayload() {
    const token = getToken();
    if (!token) return null;
    try {
      const payload = token.split('.')[1];
      const json = decodeURIComponent(
        atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
          .split('')
          .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
          .join('')
      );
      return JSON.parse(json);
    } catch (error) {
      return null;
    }
  }

  // 只在本機看 exp 判斷 token 還能不能用，不驗證簽章（真正的驗證在後端）。
  // 壞掉、解不開的 token 也算不能用；沒有 exp 的交給後端判斷。
  function isTokenUsable() {
    const payload = decodeTokenPayload();
    if (!payload) return false;
    return typeof payload.exp !== 'number' || payload.exp * 1000 > Date.now();
  }

  function getUserId() {
    return decodeTokenPayload()?.id ?? null;
  }

  function getUserRole() {
    return decodeTokenPayload()?.role ?? null;
  }

  function isAdmin() {
    return getUserRole() === 'ADMIN';
  }

  function isLoggedIn() {
    return Boolean(getToken());
  }

  function setSession(token, userName) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_NAME_KEY, userName);
  }

  // 只改暱稱（例如個人資料頁儲存後）：導覽列上的名字只在載入時畫一次，要發事件讓它跟著更新
  function setUserName(userName) {
    localStorage.setItem(USER_NAME_KEY, userName);
    document.dispatchEvent(new CustomEvent('usernamechange'));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_NAME_KEY);
  }

  function getAuthHeader() {
    const token = getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  // 載入頁面時，過期的 token 直接清掉。
  // 登入狀態是看 localStorage 有沒有 token，如果留著過期的，畫面會一直顯示已登入、也能打開分享視窗，
  // 要到第一次呼叫需要登入的 API 才被後端回 401 踢去登入頁，使用者填到一半的表單就整個沒了
  if (getToken() && !isTokenUsable()) clearSession();

  // 在這裡統一攔截 fetch 的「登入狀態失效」回應，各頁就不必各自處理。
  // 沒登入時不攔截：停權帳號直接在登入頁登入的 403，照原本由登入頁顯示錯誤。
  // - 401（token 過期、無效、密碼已更換）：清掉 session，導去登入頁並記下目前位置，登入後再回來
  // - 403 ACCOUNT_BANNED（被停權）：清掉 session，導去登入頁並顯示停權訊息
  let leavingPage = false;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const response = await originalFetch(...args);
    if (!isLoggedIn()) return response;

    if (response.status === 401) {
      if (!leavingPage) {
        leavingPage = true;
        clearSession();
        redirectToLogin();
      }
      // 頁面即將離開，讓呼叫端不要繼續往下跑，避免在跳轉前閃出舊的錯誤畫面
      return new Promise(() => {});
    }

    if (response.status !== 403) return response;

    let code = null;
    try {
      code = (await response.clone().json()).code;
    } catch (error) {
      // 不是 JSON 就不是停權回應，照常回傳
    }
    if (code !== 'ACCOUNT_BANNED') return response;

    if (!leavingPage) {
      leavingPage = true;
      clearSession();
      window.location.replace('/auth.html?reason=banned');
    }
    return new Promise(() => {});
  };

  // 導向登入頁，並記下目前的位置，登入成功後再回來
  function redirectToLogin() {
    const back = window.location.pathname + window.location.search;
    window.location.href = `/auth.html?redirect=${encodeURIComponent(back)}`;
  }

  window.auth = {
    getToken,
    getUserName,
    getUserId,
    getUserRole,
    isAdmin,
    isLoggedIn,
    setSession,
    setUserName,
    clearSession,
    redirectToLogin,
    getAuthHeader
  };

  (async function init() {
    await window.partialsReady;

    const guestEl = document.getElementById('auth-guest');
    const userEl = document.getElementById('auth-user');
    const userNameEl = document.getElementById('auth-user-name');
    const shareBtn = document.getElementById('share-btn');
    const searchLink = document.getElementById('search-link');
    const logoutBtn = document.getElementById('logout-btn');
    const mySharedPhotosLink = document.getElementById('my-shared-photos-link');
    const adminPanelLink = document.getElementById('admin-panel-link');
    const langSwitchNav = document.getElementById('lang-switch-nav');

    function renderAuthUI() {
      const loggedIn = isLoggedIn();
      const onAuthPage = window.location.pathname === '/auth.html';
      const onSearchPage = window.location.pathname === '/search.html';
      guestEl.classList.toggle('d-none', loggedIn || onAuthPage);
      userEl.classList.toggle('d-none', !loggedIn);
      shareBtn.classList.toggle('d-none', !loggedIn);
      // 「找圖片」入口暫時隱藏（2026-11-24：Unsplash 停用了 API App，搜尋目前無法使用）。要恢復時把 SEARCH_ENTRY_ENABLED 改成 true
      searchLink.classList.toggle('d-none', !SEARCH_ENTRY_ENABLED || onAuthPage || onSearchPage);
      adminPanelLink.classList.toggle('d-none', !loggedIn || !isAdmin());
      langSwitchNav.classList.toggle('d-none', loggedIn);
      if (loggedIn) {
        userNameEl.textContent = getUserName();
        mySharedPhotosLink.href = `/user-shared-photos.html?userId=${getUserId()}`;
      }
    }

    document.addEventListener('usernamechange', () => {
      if (isLoggedIn()) userNameEl.textContent = getUserName();
    });

    logoutBtn.addEventListener('click', async () => {
      try {
        await fetch('/api/v1/auth/logout', { method: 'POST' });
      } catch (error) {
        // 登出時網路失敗不影響前端清除 session
      }
      clearSession();
      renderAuthUI();
      if (LOGIN_REQUIRED_PAGES.includes(window.location.pathname)) {
        window.location.href = '/';
        return;
      }
      document.dispatchEvent(new CustomEvent('authchange'));
    });

    renderAuthUI();
  })();
})();

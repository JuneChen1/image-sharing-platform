(async function () {
  await window.partialsReady;

  const loginPane = document.getElementById('login-pane');
  const registerPane = document.getElementById('register-pane');
  const forgotPane = document.getElementById('forgot-pane');
  const showRegisterLink = document.getElementById('show-register-link');
  const showLoginLink = document.getElementById('show-login-link');
  const showForgotLink = document.getElementById('show-forgot-link');
  const showLoginFromForgotLink = document.getElementById('show-login-from-forgot-link');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const forgotForm = document.getElementById('forgot-form');

  const loginAlert = createAlert('login');
  const registerAlert = createAlert('register');
  const forgotAlert = createAlert('forgot');

  function showTab(tab) {
    loginPane.classList.toggle('d-none', tab !== 'login');
    registerPane.classList.toggle('d-none', tab !== 'register');
    forgotPane.classList.toggle('d-none', tab !== 'forgot');

    // 網址的 ?tab= 跟著目前顯示的畫面走（登入是預設，不帶參數），其他參數如 redirect 保留
    const url = new URL(window.location.href);
    if (tab === 'login') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    window.history.replaceState(null, '', url);
  }

  showRegisterLink.addEventListener('click', (event) => {
    event.preventDefault();
    showTab('register');
  });
  showLoginLink.addEventListener('click', (event) => {
    event.preventDefault();
    showTab('login');
  });
  showForgotLink.addEventListener('click', (event) => {
    event.preventDefault();
    showTab('forgot');
  });
  showLoginFromForgotLink.addEventListener('click', (event) => {
    event.preventDefault();
    showTab('login');
  });

  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('tab');
  showTab(initialTab === 'register' || initialTab === 'forgot' ? initialTab : 'login');

  // 使用中被停權會被導來這裡（見 auth.js）：用跟其他提示一致的卡片樣式說明原因
  if (params.get('reason') === 'banned') {
    loginAlert.show(i18n.t('error.ACCOUNT_BANNED'));
    // 重新整理時不要再顯示一次
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('reason');
    window.history.replaceState(null, '', cleanUrl);
  }

  // 登入後要回去的頁面：只接受站內路徑，避免被導去外部網站（open redirect）。
  // 不能只比對開頭字元：瀏覽器解析網址時會刪掉 Tab／換行（例如 "/\t/evil.com" 會變成 "//evil.com"），
  // 所以改用 URL 解析後比對 origin，並回傳解析後的路徑
  function normalizeRedirect(target) {
    if (!target) return '/';

    try {
      const url = new URL(target, window.location.origin);
      if (url.origin !== window.location.origin) return '/';
      if (url.pathname.startsWith('/auth.html')) return '/';
      return url.pathname + url.search + url.hash;
    } catch (error) {
      return '/';
    }
  }

  function getRedirectTarget() {
    return normalizeRedirect(params.get('redirect'));
  }

  // ---- Google 登入 ----
  // 整個流程是整頁跳轉：按下按鈕 → 伺服器 → Google → 伺服器 → 轉回這一頁。
  // 轉回來時，成功會在網址 # 後面帶 google_token 與 google_name，失敗會在網址帶 ?google_error=錯誤碼。
  // 登入後要回去的頁面在跳轉前先存進 sessionStorage（轉回來的網址已經沒有 redirect 參數了）
  const GOOGLE_REDIRECT_KEY = 'picshare_google_redirect';

  document.querySelectorAll('[data-google-block] a').forEach((link) => {
    link.addEventListener('click', () => {
      sessionStorage.setItem(GOOGLE_REDIRECT_KEY, getRedirectTarget());
    });
  });

  // 伺服器有設定 Google 登入才顯示按鈕；查不到（網路問題）就維持隱藏，帳號密碼登入照常使用
  fetch('/api/v1/auth/providers')
    .then((response) => (response.ok ? response.json() : null))
    .then((body) => {
      if (!body?.data?.google) return;
      document.querySelectorAll('[data-google-block]').forEach((block) => {
        block.classList.remove('d-none');
      });
    })
    .catch(() => {});

  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const googleToken = hashParams.get('google_token');
  const googleName = hashParams.get('google_name');
  const googleError = params.get('google_error');

  // 不論成功或失敗，都先把 token 與錯誤碼從網址上拿掉，重新整理或複製網址時不會帶著
  if (googleToken || googleName || googleError) {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.hash = '';
    cleanUrl.searchParams.delete('google_error');
    window.history.replaceState(null, '', cleanUrl);
  }

  // 只有「這個分頁剛按過 Google 按鈕」才收 token（sessionStorage 每個分頁各自獨立，且只用一次）。
  // 否則別人可以做一個帶著他自己 token 的連結，讓受害者被登入成攻擊者的帳號（login CSRF）
  const pendingGoogleRedirect = sessionStorage.getItem(GOOGLE_REDIRECT_KEY);
  if (googleToken) sessionStorage.removeItem(GOOGLE_REDIRECT_KEY);

  if (googleToken) {
    // 只收長得像 JWT 的字串，且必須是這個分頁自己發起的登入；不是的就當成登入失敗
    if (
      pendingGoogleRedirect !== null &&
      /^[\w-]+\.[\w-]+\.[\w-]+$/.test(googleToken)
    ) {
      window.auth.setSession(googleToken, googleName || '');
      const target = normalizeRedirect(pendingGoogleRedirect);
      window.location.replace(target);
      return;
    }
    loginAlert.show(i18n.t('error.GOOGLE_LOGIN_FAILED'));
  } else if (googleError) {
    sessionStorage.removeItem(GOOGLE_REDIRECT_KEY);
    // 認得的錯誤碼用字典顯示；不認得的（例如網址被亂改）一律當成登入失敗
    loginAlert.show(
      i18n.apiMessage({ code: googleError }, 'error.GOOGLE_LOGIN_FAILED')
    );
  }

  // 瀏覽器原生驗證（必填、Email 格式）擋下送出時不會觸發 submit，上一次的提示會一直留著，
  // 和原生的氣泡訊息並存；invalid 事件不會冒泡，所以用 capture 在表單上接，把舊提示收掉
  [
    [loginForm, loginAlert],
    [registerForm, registerAlert],
    [forgotForm, forgotAlert]
  ].forEach(([form, alert]) => form.addEventListener('invalid', alert.hide, true));

  function isValidEmail(email) {
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email);
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email) {
      loginAlert.show(i18n.t('auth.emailRequired'));
      return;
    }
    if (!isValidEmail(email)) {
      loginAlert.show(i18n.t('auth.invalidEmail'));
      return;
    }
    if (!password) {
      loginAlert.show(i18n.t('auth.passwordRequired'));
      return;
    }

    loginAlert.show(i18n.t('auth.loggingIn'), 'secondary');
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const body = await response.json();

      if (!response.ok) {
        loginAlert.show(i18n.apiMessage(body, 'auth.loginFailed'));
        return;
      }

      window.auth.setSession(body.data.token, body.data.user.name);
      window.location.href = getRedirectTarget();
    } catch (error) {
      loginAlert.show(i18n.t('common.networkError'));
    }
  });

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;

    if (!name) {
      registerAlert.show(i18n.t('auth.nameRequired'));
      return;
    }
    if (/[<>]/.test(name)) {
      registerAlert.show(i18n.t('auth.nameInvalidChars'));
      return;
    }
    if (!email) {
      registerAlert.show(i18n.t('auth.emailRequired'));
      return;
    }
    if (!isValidEmail(email)) {
      registerAlert.show(i18n.t('auth.invalidEmail'));
      return;
    }
    if (!isValidPassword(password)) {
      registerAlert.show(i18n.t('password.rule'));
      return;
    }
    if (password !== confirmPassword) {
      registerAlert.show(i18n.t('auth.passwordMismatch'));
      return;
    }

    registerAlert.show(i18n.t('auth.registering'), 'secondary');
    try {
      const response = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          password,
          confirm_password: confirmPassword
        })
      });
      const body = await response.json();

      if (!response.ok) {
        registerAlert.show(i18n.apiMessage(body, 'auth.registerFailed'));
        return;
      }

      registerForm.reset();
      registerAlert.hide();
      showTab('login');
      loginAlert.show(i18n.t('auth.registerSuccess'), 'success');
    } catch (error) {
      registerAlert.show(i18n.t('common.networkError'));
    }
  });

  forgotForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('forgot-email').value.trim();

    if (!email) {
      forgotAlert.show(i18n.t('auth.emailRequired'));
      return;
    }
    if (!isValidEmail(email)) {
      forgotAlert.show(i18n.t('auth.invalidEmail'));
      return;
    }

    forgotAlert.show(i18n.t('auth.sending'), 'secondary');
    try {
      const response = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        // Accept-Language 帶目前的介面語言，重設密碼信用同一種語言寄
        headers: { 'Content-Type': 'application/json', 'Accept-Language': i18n.getLang() },
        body: JSON.stringify({ email })
      });
      const body = await response.json();

      if (!response.ok) {
        forgotAlert.show(i18n.apiMessage(body, 'auth.sendFailed'));
        return;
      }

      forgotForm.reset();
      forgotAlert.show(i18n.t('auth.resetEmailSent'), 'success');
    } catch (error) {
      forgotAlert.show(i18n.t('common.networkError'));
    }
  });
})();

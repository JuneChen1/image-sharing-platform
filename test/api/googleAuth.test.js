const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { setup, assertApiError } = require('../helpers/context');
const { startServer } = require('../helpers/server');
const { createClient } = require('../helpers/client');
const { PASSWORD } = require('../helpers/factories');
const { makeCode } = require('../helpers/fakeGoogle');
const { ROOT } = require('../helpers/env');

const CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
// NODE_OPTIONS 裡用正斜線，Windows 路徑的反斜線會被當成跳脫字元
const FAKE_GOOGLE = path.join(ROOT, 'test', 'helpers', 'fakeGoogle.js').replace(/\\/g, '/');
const GOOGLE_ENV = {
  NODE_OPTIONS: `--require ${FAKE_GOOGLE}`,
  GOOGLE_AUTH_CLIENT_ID: CLIENT_ID,
  GOOGLE_AUTH_CLIENT_SECRET: 'test-client-secret',
  // 預設一個 IP 每 15 分鐘 20 次，這個檔案的測試會超過；限流本身另外在最後一個測試驗證
  GOOGLE_AUTH_REQUESTS_PER_15_MIN: '1000'
};

let sequence = 0;
const nextSub = () => `10000000000000${Date.now()}${sequence++}`;

function profileOf(overrides = {}) {
  const sub = overrides.sub || nextSub();
  return { sub, email: `g-${sub}@example.test`, email_verified: true, name: 'Google User', ...overrides };
}

describe('Google 登入', () => {
  let ctx;

  before(async () => {
    ctx = await setup({ env: GOOGLE_ENV });
  });
  after(() => ctx.teardown());

  // 這兩條是瀏覽器整頁跳轉用的路由，要看 302 與 Location，所以不跟著轉址
  const getRaw = (urlPath, { cookie } = {}) =>
    fetch(`${ctx.server.baseUrl}${urlPath}`, { redirect: 'manual', headers: cookie ? { cookie } : {} });

  // 第一步：開始登入，回傳 state 與要帶回去的 Cookie
  async function start() {
    const res = await getRaw('/api/v1/auth/google');
    assert.equal(res.status, 302);
    const location = new URL(res.headers.get('location'));
    const state = location.searchParams.get('state');
    const setCookie = res.headers.get('set-cookie');
    return { res, location, state, setCookie, cookie: `picshare_google_state=${state}` };
  }

  // 第二步：Google 轉回來。預設帶正確的 state 與 Cookie
  async function callback({ profile, code, state, cookie, extra = '' } = {}) {
    const first = state === undefined && cookie === undefined ? await start() : null;
    const useState = state ?? first?.state;
    const useCookie = cookie === null ? undefined : cookie ?? first?.cookie;
    const useCode = code ?? makeCode(profile);
    const query = new URLSearchParams({ code: useCode, state: useState ?? '' }).toString();
    return getRaw(`/api/v1/auth/google/callback?${query}${extra}`, { cookie: useCookie });
  }

  const loginResult = (res) => {
    assert.equal(res.status, 302, `預期轉址，實際 ${res.status}\n伺服器日誌：${ctx.server.logs().slice(-1500)}`);
    const location = new URL(res.headers.get('location'), ctx.server.baseUrl);
    return { path: location.pathname, error: location.searchParams.get('google_error'), hash: new URLSearchParams(location.hash.slice(1)) };
  };

  const expectError = (res, code) => {
    const result = loginResult(res);
    assert.equal(result.path, '/auth.html');
    assert.equal(result.error, code, `預期錯誤碼 ${code}，實際 ${result.error}`);
    assert.equal(result.hash.get('google_token'), null);
  };

  const countUsers = async () => Number((await ctx.db.query('SELECT count(*) FROM users')).rows[0].count);

  describe('GET /api/v1/auth/providers 與開始登入', () => {
    it('providers 回報 Google 已啟用', async () => {
      const res = await ctx.api.get('/api/v1/auth/providers');
      assert.equal(res.status, 200);
      assert.equal(res.body.data.google, true);
    });

    it('開始登入：轉址到 Google，帶正確的參數，並設定 state Cookie', async () => {
      const { location, state, setCookie } = await start();
      assert.equal(location.origin, 'https://accounts.google.com');
      assert.equal(location.searchParams.get('client_id'), CLIENT_ID);
      assert.equal(location.searchParams.get('redirect_uri'), `${ctx.server.baseUrl}/api/v1/auth/google/callback`);
      assert.equal(location.searchParams.get('response_type'), 'code');
      assert.deepEqual(location.searchParams.get('scope').split(' ').sort(), ['email', 'openid', 'profile']);
      assert.ok(state && state.length >= 32, 'state 要夠長的隨機字串');

      assert.match(setCookie, new RegExp(`^picshare_google_state=${state};`));
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /SameSite=Lax/i);
      assert.match(setCookie, /Path=\/api\/v1\/auth\/google/);
      assert.match(setCookie, /Max-Age=600/i);
    });

    it('每次開始登入的 state 都不一樣', async () => {
      assert.notEqual((await start()).state, (await start()).state);
    });
  });

  describe('GET /api/v1/auth/google/callback', () => {
    it('第一次登入：建立使用者與身分紀錄，轉回登入頁並帶 token 與暱稱（放在 # 後面）', async () => {
      const profile = profileOf({ name: '小明', email: 'First.Login@Example.test' });
      const res = await callback({ profile });
      const result = loginResult(res);
      assert.equal(result.path, '/auth.html');
      assert.equal(result.error, null);
      assert.equal(result.hash.get('google_name'), '小明');
      const token = result.hash.get('google_token');
      assert.ok(token);

      const { rows } = await ctx.db.query(
        `SELECT u.id, u.name, u.email, u.password, u.role, u.signup_method, u.is_banned,
                i.provider, i.provider_user_id
         FROM users u JOIN user_identities i ON i.user_id = u.id WHERE i.provider_user_id = $1`,
        [profile.sub]
      );
      assert.equal(rows.length, 1);
      assert.equal(rows[0].name, '小明');
      assert.equal(rows[0].email, 'first.login@example.test');
      assert.equal(rows[0].password, null);
      assert.equal(rows[0].role, 'USER');
      assert.equal(rows[0].signup_method, 'google');
      assert.equal(rows[0].is_banned, false);
      assert.equal(rows[0].provider, 'google');

      // 沒有密碼的使用者拿這個 token 也能通過登入檢查
      const me = await ctx.api.get('/api/v1/users/me', { token });
      assert.equal(me.status, 200);
      assert.equal(me.body.data.user.id, rows[0].id);
    });

    it('state Cookie 用過就清掉', async () => {
      const res = await callback({ profile: profileOf() });
      const setCookie = res.headers.get('set-cookie');
      assert.match(setCookie, /^picshare_google_state=;/);
      assert.match(setCookie, /Expires=Thu, 01 Jan 1970/);
    });

    it('同一個 Google 帳號再登入：還是同一個使用者，不會重複建立，Google 那邊改了 Email 也一樣', async () => {
      const profile = profileOf();
      const first = loginResult(await callback({ profile }));
      const before = await countUsers();

      const second = loginResult(await callback({ profile: { ...profile, email: 'changed-email@example.test', name: 'New Name' } }));
      assert.equal(await countUsers(), before);

      const idOf = async (token) => (await ctx.api.get('/api/v1/users/me', { token })).body.data.user.id;
      assert.equal(await idOf(second.hash.get('google_token')), await idOf(first.hash.get('google_token')));
      const { rows } = await ctx.db.query('SELECT email FROM users u JOIN user_identities i ON i.user_id = u.id WHERE i.provider_user_id = $1', [profile.sub]);
      assert.equal(rows[0].email, profile.email.toLowerCase());
    });

    it('同時有兩個請求用同一個 Google 帳號第一次登入：只建立一個使用者，兩邊都登入成功', async () => {
      const profile = profileOf();
      const [a, b] = await Promise.all([callback({ profile }), callback({ profile })]);
      assert.ok(loginResult(a).hash.get('google_token'));
      assert.ok(loginResult(b).hash.get('google_token'));
      const { rows } = await ctx.db.query('SELECT count(*)::int AS n FROM user_identities WHERE provider_user_id = $1', [profile.sub]);
      assert.equal(rows[0].n, 1);
    });

    it('暱稱處理：拿掉 < >、超過上限的截短、沒有名字就用 Email @ 前面的部分', async () => {
      const messy = profileOf({ name: `<b>${'長'.repeat(80)}</b>` });
      await callback({ profile: messy });
      const messyName = (await ctx.db.query('SELECT u.name FROM users u JOIN user_identities i ON i.user_id = u.id WHERE i.provider_user_id = $1', [messy.sub])).rows[0].name;
      assert.ok(messyName.length > 0 && messyName.length <= 50);
      assert.ok(!/[<>]/.test(messyName));

      const noName = profileOf({ name: undefined, email: 'no.name+tag@example.test' });
      await callback({ profile: noName });
      const fallback = (await ctx.db.query('SELECT u.name FROM users u JOIN user_identities i ON i.user_id = u.id WHERE i.provider_user_id = $1', [noName.sub])).rows[0].name;
      assert.equal(fallback, 'no.name+tag');
    });

    it('這個 Email 已經用密碼註冊 → GOOGLE_EMAIL_EXISTS，不自動合併，也不建立新使用者', async () => {
      const existing = await ctx.f.createUser();
      const before = await countUsers();

      const res = await callback({ profile: profileOf({ email: existing.email.toUpperCase() }) });
      expectError(res, 'GOOGLE_EMAIL_EXISTS');
      assert.equal(await countUsers(), before);

      const { rows } = await ctx.db.query('SELECT count(*)::int AS n FROM user_identities WHERE user_id = $1', [existing.id]);
      assert.equal(rows[0].n, 0);
      // 原本的密碼登入不受影響
      assert.equal((await ctx.api.post('/api/v1/auth/login', { json: { email: existing.email, password: PASSWORD } })).status, 200);
    });

    it('Google 說這個 Email 沒驗證過 → GOOGLE_EMAIL_NOT_VERIFIED，不建立使用者', async () => {
      const before = await countUsers();
      expectError(await callback({ profile: profileOf({ email_verified: false }) }), 'GOOGLE_EMAIL_NOT_VERIFIED');
      expectError(await callback({ profile: profileOf({ email_verified: undefined }) }), 'GOOGLE_EMAIL_NOT_VERIFIED');
      assert.equal(await countUsers(), before);
    });

    it('被停權的使用者用 Google 登入 → ACCOUNT_BANNED，不給 token', async () => {
      const profile = profileOf();
      await callback({ profile });
      await ctx.db.query(`UPDATE users SET is_banned = true WHERE id = (SELECT user_id FROM user_identities WHERE provider_user_id = $1)`, [profile.sub]);
      expectError(await callback({ profile }), 'ACCOUNT_BANNED');
    });

    it('資料不完整（沒有 sub、Email 格式不對）→ GOOGLE_LOGIN_FAILED', async () => {
      const before = await countUsers();
      expectError(await callback({ profile: profileOf({ sub: '' }) }), 'GOOGLE_LOGIN_FAILED');
      expectError(await callback({ profile: profileOf({ email: 'not-an-email' }) }), 'GOOGLE_LOGIN_FAILED');
      expectError(await callback({ profile: profileOf({ email: undefined }) }), 'GOOGLE_LOGIN_FAILED');
      assert.equal(await countUsers(), before);
    });

    it('ID token 是發給別的應用程式的（aud 不符）→ GOOGLE_LOGIN_FAILED', async () => {
      const before = await countUsers();
      expectError(await callback({ profile: profileOf({ aud: 'someone-else' }) }), 'GOOGLE_LOGIN_FAILED');
      assert.equal(await countUsers(), before);
    });

    it('Google 不認這個授權碼 → GOOGLE_LOGIN_FAILED', async () => {
      expectError(await callback({ code: 'garbage-code' }), 'GOOGLE_LOGIN_FAILED');
      assert.ok(ctx.server.logs().includes('Google 登入驗證失敗'));
    });
  });

  describe('state 檢查（擋登入 CSRF）', () => {
    it('state 和 Cookie 對不上 → GOOGLE_LOGIN_FAILED，不建立使用者', async () => {
      const before = await countUsers();
      const { cookie } = await start();
      expectError(await callback({ profile: profileOf(), state: 'attacker-chosen-state', cookie }), 'GOOGLE_LOGIN_FAILED');
      assert.equal(await countUsers(), before);
    });

    it('沒有 state Cookie（例如攻擊者的連結被別的瀏覽器開啟）→ GOOGLE_LOGIN_FAILED', async () => {
      const before = await countUsers();
      const { state } = await start();
      expectError(await callback({ profile: profileOf(), state, cookie: null }), 'GOOGLE_LOGIN_FAILED');
      assert.equal(await countUsers(), before);
    });

    it('沒帶 state 或 code → GOOGLE_LOGIN_FAILED', async () => {
      const { cookie } = await start();
      expectError(await getRaw('/api/v1/auth/google/callback', { cookie }), 'GOOGLE_LOGIN_FAILED');
      expectError(await getRaw(`/api/v1/auth/google/callback?state=${cookie.split('=')[1]}`, { cookie }), 'GOOGLE_LOGIN_FAILED');
    });

    it('state 重複帶多個（陣列）不會讓伺服器出錯 → GOOGLE_LOGIN_FAILED', async () => {
      const { state, cookie } = await start();
      const code = makeCode(profileOf());
      const res = await getRaw(`/api/v1/auth/google/callback?code=${code}&state=${state}&state=${state}`, { cookie });
      expectError(res, 'GOOGLE_LOGIN_FAILED');
    });

    it('使用者在 Google 按「取消」→ GOOGLE_LOGIN_CANCELLED；其他錯誤 → GOOGLE_LOGIN_FAILED', async () => {
      const { cookie, state } = await start();
      expectError(await getRaw(`/api/v1/auth/google/callback?error=access_denied&state=${state}`, { cookie }), 'GOOGLE_LOGIN_CANCELLED');
      expectError(await getRaw(`/api/v1/auth/google/callback?error=server_error&state=${state}`, { cookie }), 'GOOGLE_LOGIN_FAILED');
    });
  });

  describe('Google 註冊的使用者與既有功能', () => {
    it('沒有密碼的帳號不能用密碼登入：回和「帳號不存在」一樣的錯誤，不是 500', async () => {
      const profile = profileOf();
      await callback({ profile });
      assertApiError(await ctx.api.post('/api/v1/auth/login', { json: { email: profile.email, password: PASSWORD } }), 400, 'INVALID_CREDENTIALS');
    });

    it('刪除使用者時，身分紀錄一併刪除', async () => {
      const profile = profileOf();
      await callback({ profile });
      await ctx.db.query(`DELETE FROM users WHERE email = $1`, [profile.email]);
      const { rows } = await ctx.db.query('SELECT count(*)::int AS n FROM user_identities WHERE provider_user_id = $1', [profile.sub]);
      assert.equal(rows[0].n, 0);
    });
  });

  describe('限流', () => {
    it('超過次數 → 轉回登入頁並帶 TOO_MANY_ATTEMPTS（整頁跳轉用，不回 JSON）', async () => {
      const limited = await startServer({ ...GOOGLE_ENV, GOOGLE_AUTH_REQUESTS_PER_15_MIN: '3' });
      try {
        let last;
        for (let i = 0; i < 4; i++) {
          last = await fetch(`${limited.baseUrl}/api/v1/auth/google`, { redirect: 'manual' });
        }
        assert.equal(last.status, 302);
        assert.equal(new URL(last.headers.get('location'), limited.baseUrl).pathname, '/auth.html');
        assert.equal(new URL(last.headers.get('location'), limited.baseUrl).searchParams.get('google_error'), 'TOO_MANY_ATTEMPTS');
      } finally {
        await limited.stop();
      }
    });
  });

  describe('沒有設定 Google 的時候', () => {
    let off;
    before(async () => {
      off = await startServer({ GOOGLE_AUTH_CLIENT_ID: '', GOOGLE_AUTH_CLIENT_SECRET: '' });
    });
    after(() => off.stop());

    it('providers 回報沒有啟用，開始登入與回呼都轉回登入頁並帶 GOOGLE_LOGIN_DISABLED', async () => {
      const api = createClient(off.baseUrl);
      assert.equal((await api.get('/api/v1/auth/providers')).body.data.google, false);

      for (const urlPath of ['/api/v1/auth/google', '/api/v1/auth/google/callback?code=x&state=y']) {
        const res = await fetch(`${off.baseUrl}${urlPath}`, { redirect: 'manual' });
        assert.equal(res.status, 302);
        assert.equal(new URL(res.headers.get('location'), off.baseUrl).searchParams.get('google_error'), 'GOOGLE_LOGIN_DISABLED');
      }
    });
  });
});

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, assertApiError } = require('../helpers/context');
const { PASSWORD } = require('../helpers/factories');

describe('帳號與登入', () => {
  let ctx;

  before(async () => {
    ctx = await setup();
  });
  after(() => ctx.teardown());

  describe('POST /api/v1/auth/register', () => {
    const valid = (email) => ({ name: '測試者', email, password: PASSWORD, confirm_password: PASSWORD });

    it('註冊成功：Email 轉小寫、密碼只存雜湊、角色是 USER', async () => {
      const res = await ctx.api.post('/api/v1/auth/register', { json: valid('New.User@Example.test') });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.user.name, '測試者');

      const { rows } = await ctx.db.query(`SELECT email, password, role, is_banned FROM users WHERE id = $1`, [res.body.data.user.id]);
      assert.equal(rows[0].email, 'new.user@example.test');
      assert.notEqual(rows[0].password, PASSWORD);
      assert.match(rows[0].password, /^\$2[aby]\$/);
      assert.equal(rows[0].role, 'USER');
      assert.equal(rows[0].is_banned, false);
    });

    it('Email 重複（不分大小寫）→ 409 EMAIL_TAKEN', async () => {
      await ctx.api.post('/api/v1/auth/register', { json: valid('dup@example.test') });
      const res = await ctx.api.post('/api/v1/auth/register', { json: valid('DUP@example.test') });
      assertApiError(res, 409, 'EMAIL_TAKEN');
    });

    it('欄位不合格 → 400 INVALID_FIELDS', async () => {
      const bads = [
        { ...valid('a1@example.test'), name: '' },
        { ...valid('a2@example.test'), name: '<b>x</b>' },
        { ...valid('not-an-email') },
        { ...valid('a3@example.test'), password: 'short1', confirm_password: 'short1' },
        { ...valid('a4@example.test'), password: 'onlyletters', confirm_password: 'onlyletters' }
      ];
      for (const json of bads) {
        assertApiError(await ctx.api.post('/api/v1/auth/register', { json }), 400, 'INVALID_FIELDS');
      }
    });

    it('兩次密碼不一致 → 400 PASSWORD_MISMATCH', async () => {
      const res = await ctx.api.post('/api/v1/auth/register', {
        json: { ...valid('mismatch@example.test'), confirm_password: 'Different123' }
      });
      assertApiError(res, 400, 'PASSWORD_MISMATCH');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('登入成功回傳 token，用它可以讀自己的資料', async () => {
      const user = await ctx.f.createUser({ name: '小明' });
      const res = await ctx.api.post('/api/v1/auth/login', { json: { email: user.email.toUpperCase(), password: PASSWORD } });
      assert.equal(res.status, 200);
      assert.ok(res.body.data.token);

      const me = await ctx.api.get('/api/v1/users/me', { token: res.body.data.token });
      assert.equal(me.status, 200);
      assert.equal(me.body.data.user.id, user.id);
      assert.equal(me.body.data.user.name, '小明');
    });

    it('密碼錯誤或帳號不存在 → 同一個錯誤 INVALID_CREDENTIALS（不洩漏帳號是否存在）', async () => {
      const user = await ctx.f.createUser();
      assertApiError(await ctx.api.post('/api/v1/auth/login', { json: { email: user.email, password: 'Wrong1234' } }), 400, 'INVALID_CREDENTIALS');
      assertApiError(await ctx.api.post('/api/v1/auth/login', { json: { email: 'nobody@example.test', password: PASSWORD } }), 400, 'INVALID_CREDENTIALS');
    });

    it('被停權的帳號不能登入 → 403 ACCOUNT_BANNED', async () => {
      const banned = await ctx.f.createUser({ isBanned: true });
      assertApiError(await ctx.api.post('/api/v1/auth/login', { json: { email: banned.email, password: PASSWORD } }), 403, 'ACCOUNT_BANNED');
    });
  });

  describe('需要登入的 API', () => {
    it('沒帶 token → 401 UNAUTHORIZED；亂填的 token → 401 TOKEN_INVALID', async () => {
      assertApiError(await ctx.api.get('/api/v1/users/me'), 401, 'UNAUTHORIZED');
      assertApiError(await ctx.api.get('/api/v1/users/me', { token: 'not.a.token' }), 401, 'TOKEN_INVALID');
    });

    it('改過密碼後，舊的 token 立刻失效', async () => {
      const user = await ctx.f.createUser();
      const token = await ctx.login(user);
      const change = await ctx.api.patch('/api/v1/users/me/password', {
        token,
        json: { old_password: PASSWORD, new_password: 'NewPassw0rd', confirm_password: 'NewPassw0rd' }
      });
      assert.equal(change.status, 200, JSON.stringify(change.body));

      assertApiError(await ctx.api.get('/api/v1/users/me', { token }), 401, 'TOKEN_INVALID');
    });

    it('管理後台 API：一般使用者 → 403 FORBIDDEN', async () => {
      const user = await ctx.f.createUser();
      const token = await ctx.login(user);
      assertApiError(await ctx.api.get('/api/v1/admin/users', { token }), 403, 'FORBIDDEN');
    });
  });
});

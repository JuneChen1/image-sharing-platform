// 每個 API 測試檔的共同準備：清空測試資料庫、啟動伺服器、建立客戶端與資料工廠。
// 用法：
//   const ctx = await setup();            // 放在 before
//   ... ctx.api / ctx.f / ctx.db / ctx.login(user) / ctx.server ...
//   await ctx.teardown();                 // 放在 after
const assert = require('node:assert/strict');
const { connect, resetData } = require('./db');
const { startServer } = require('./server');
const { createClient } = require('./client');
const { createFactories } = require('./factories');

async function setup({ env, reset = true, db: existingDb } = {}) {
  const db = existingDb || (await connect());
  if (reset) await resetData(db);

  const server = await startServer(env);
  const api = createClient(server.baseUrl);
  const f = createFactories(db);

  // 用 API 登入，回傳 token
  async function login(user) {
    const response = await api.post('/api/v1/auth/login', {
      json: { email: user.email, password: user.password }
    });
    assert.equal(response.status, 200, `登入失敗：${JSON.stringify(response.body)}`);
    return response.body.data.token;
  }

  return {
    db,
    server,
    api,
    f,
    login,
    async teardown({ keepDb = false } = {}) {
      // 不論停伺服器有沒有出錯，資料庫連線一定要關，不然測試程式不會結束
      try {
        await server.stop();
      } finally {
        if (!keepDb) await db.end();
      }
    }
  };
}

// 檢查 API 錯誤回應：HTTP 狀態碼與錯誤碼
function assertApiError(response, status, code) {
  assert.equal(
    response.status,
    status,
    `預期 HTTP ${status}，實際 ${response.status}：${JSON.stringify(response.body)}`
  );
  assert.equal(response.body?.code, code, `預期錯誤碼 ${code}，實際 ${response.body?.code}`);
}

module.exports = { setup, assertApiError };

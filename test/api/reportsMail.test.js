const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { connect, resetData } = require('../helpers/db');
const { setup } = require('../helpers/context');

// 寄信通知管理者是背景作業：寄信失敗或沒設定收件人，都不能影響檢舉本身的結果
describe('檢舉的通知信', () => {
  let db;
  const contexts = [];

  before(async () => {
    db = await connect();
    await resetData(db);
  });
  after(async () => {
    for (const ctx of contexts) await ctx.teardown({ keepDb: true });
    await db.end();
  });

  async function reportOnce(env) {
    const ctx = await setup({ env, reset: false, db });
    contexts.push(ctx);
    const owner = await ctx.f.createUser();
    const reporter = await ctx.f.createUser();
    const photo = await ctx.f.createPhoto(owner);
    const res = await ctx.api.post(`/api/v1/shared-photos/${photo.id}/reports`, {
      token: await ctx.login(reporter),
      json: { reason: 'copyright', detail: '測試' }
    });
    return { ctx, res, photo };
  }

  it('SMTP 連不上（寄信失敗）：檢舉仍然成功並寫入，失敗只記日誌，伺服器不會崩潰', async () => {
    const { ctx, res, photo } = await reportOnce({
      REPORT_NOTIFY_EMAIL: 'a@example.test, b@example.test',
      MAIL_HOST: '127.0.0.1',
      MAIL_PORT: '1'
    });

    assert.equal(res.status, 201);
    const { rows } = await db.query(`SELECT 1 FROM photo_reports WHERE shared_photo_id = $1`, [photo.id]);
    assert.equal(rows.length, 1);

    assert.ok(await ctx.server.waitForLog('寄送舉報通知信失敗'), `日誌沒有出現寄信失敗的紀錄：\n${ctx.server.logs()}`);
    assert.equal((await fetch(`${ctx.server.baseUrl}/health`)).status, 200, '伺服器還活著');
  });

  it('沒有設定 REPORT_NOTIFY_EMAIL：檢舉仍然成功，只在日誌留一行提醒', async () => {
    const { ctx, res } = await reportOnce({ REPORT_NOTIFY_EMAIL: '' });

    assert.equal(res.status, 201);
    assert.ok(await ctx.server.waitForLog('REPORT_NOTIFY_EMAIL 未設定'), ctx.server.logs());
    assert.ok(!ctx.server.logs().includes('寄送舉報通知信失敗'), '沒有收件人就不會嘗試寄信');
  });
});

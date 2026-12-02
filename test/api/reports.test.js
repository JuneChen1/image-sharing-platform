const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { setup, assertApiError } = require('../helpers/context');

describe('POST /api/v1/shared-photos/:id/reports（檢舉照片）', () => {
  let ctx;

  before(async () => {
    ctx = await setup();
  });
  after(() => ctx.teardown());

  const reportUrl = (photoId) => `/api/v1/shared-photos/${photoId}/reports`;
  const reportsOf = async (photoId) =>
    (await ctx.db.query(`SELECT * FROM photo_reports WHERE shared_photo_id = $1`, [photoId])).rows;

  // 每個測試用自己的使用者與照片，流量限制（依使用者計算）才不會互相影響
  async function scenario() {
    const owner = await ctx.f.createUser();
    const reporter = await ctx.f.createUser();
    const photo = await ctx.f.createPhoto(owner);
    return { owner, reporter, photo, token: await ctx.login(reporter) };
  }

  it('沒登入 → 401', async () => {
    const { photo } = await scenario();
    assertApiError(await ctx.api.post(reportUrl(photo.id), { json: { reason: 'other' } }), 401, 'UNAUTHORIZED');
  });

  it('id 格式錯誤 → 400；照片不存在 → 404', async () => {
    const { token } = await scenario();
    assertApiError(await ctx.api.post(reportUrl('abc'), { token, json: { reason: 'other' } }), 400, 'INVALID_ID');
    assertApiError(await ctx.api.post(reportUrl(crypto.randomUUID()), { token, json: { reason: 'other' } }), 404, 'NOT_FOUND');
  });

  it('原因不合格 → 400 INVALID_REPORT_REASON（沒填、不在清單、陣列、整個沒送 body）', async () => {
    const { photo, token } = await scenario();
    for (const json of [{}, { reason: 'spam' }, { reason: ['copyright'] }]) {
      assertApiError(await ctx.api.post(reportUrl(photo.id), { token, json }), 400, 'INVALID_REPORT_REASON');
    }
    assertApiError(await ctx.api.post(reportUrl(photo.id), { token }), 400, 'INVALID_REPORT_REASON');
    assert.equal((await reportsOf(photo.id)).length, 0, '失敗的請求不會寫入資料');
  });

  it('說明不合格 → 400 INVALID_REPORT_DETAIL（超過 500 字、含 < >、不是字串）', async () => {
    const { photo, token } = await scenario();
    for (const detail of ['字'.repeat(501), '<script>x</script>', 123]) {
      assertApiError(await ctx.api.post(reportUrl(photo.id), { token, json: { reason: 'other', detail } }), 400, 'INVALID_REPORT_DETAIL');
    }
  });

  it('不能檢舉自己的照片 → 403', async () => {
    const { owner, photo } = await scenario();
    const ownerToken = await ctx.login(owner);
    assertApiError(await ctx.api.post(reportUrl(photo.id), { token: ownerToken, json: { reason: 'other' } }), 403, 'CANNOT_REPORT_OWN_PHOTO');
  });

  it('成功 → 201：寫入一筆、狀態 open、說明會 trim；回應不含檢舉者資料', async () => {
    const { photo, reporter, token } = await scenario();
    const res = await ctx.api.post(reportUrl(photo.id), { token, json: { reason: 'copyright', detail: '  這是我的作品  ' } });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.reason, 'copyright');
    assert.ok(!('reporter' in res.body.data) && !('reporter_id' in res.body.data));

    const rows = await reportsOf(photo.id);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].detail, '這是我的作品');
    assert.equal(rows[0].status, 'open');
    assert.equal(rows[0].reporter_id, reporter.id);
  });

  it('說明可以不填（存成 NULL）', async () => {
    const { photo, token } = await scenario();
    const res = await ctx.api.post(reportUrl(photo.id), { token, json: { reason: 'other', detail: '   ' } });
    assert.equal(res.status, 201);
    assert.equal((await reportsOf(photo.id))[0].detail, null);
  });

  it('同一人重複檢舉同一張 → 409，沒有新增；別人、或同一人檢舉另一張都可以', async () => {
    const { owner, photo, token } = await scenario();
    assert.equal((await ctx.api.post(reportUrl(photo.id), { token, json: { reason: 'other' } })).status, 201);
    assertApiError(await ctx.api.post(reportUrl(photo.id), { token, json: { reason: 'copyright' } }), 409, 'ALREADY_REPORTED');
    assert.equal((await reportsOf(photo.id)).length, 1);

    const another = await ctx.f.createUser();
    assert.equal((await ctx.api.post(reportUrl(photo.id), { token: await ctx.login(another), json: { reason: 'other' } })).status, 201);

    const otherPhoto = await ctx.f.createPhoto(owner);
    assert.equal((await ctx.api.post(reportUrl(otherPhoto.id), { token, json: { reason: 'other' } })).status, 201);
  });

  it('同一人同時送兩次：只會成功一筆（一個 201、一個 409）', async () => {
    const { photo, token } = await scenario();
    const [a, b] = await Promise.all([
      ctx.api.post(reportUrl(photo.id), { token, json: { reason: 'copyright' } }),
      ctx.api.post(reportUrl(photo.id), { token, json: { reason: 'copyright' } })
    ]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    assert.equal((await reportsOf(photo.id)).length, 1);
  });

  it('流量限制：每人每小時 10 次（失敗的也算），第 11 次 → 429；不影響別人', async () => {
    const { photo, token } = await scenario();
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await ctx.api.post(reportUrl(photo.id), { token, json: {} })).status);
    }
    assert.deepEqual(statuses.slice(0, 10), Array(10).fill(400));
    assert.equal(statuses[10], 429);

    const other = await scenario();
    assert.equal((await ctx.api.post(reportUrl(other.photo.id), { token: other.token, json: { reason: 'other' } })).status, 201);
  });

  it('照片被刪除時，它的檢舉一起消失（資料庫連帶刪除）', async () => {
    const { photo, token } = await scenario();
    await ctx.api.post(reportUrl(photo.id), { token, json: { reason: 'other' } });
    await ctx.db.query(`DELETE FROM shared_photos WHERE id = $1`, [photo.id]);
    assert.equal((await reportsOf(photo.id)).length, 0);
  });
});

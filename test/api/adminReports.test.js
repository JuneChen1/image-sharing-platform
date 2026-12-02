const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { setup, assertApiError } = require('../helpers/context');
const { resetData } = require('../helpers/db');

describe('後台：檢舉管理與下架', () => {
  let ctx;
  let admin;
  let adminToken;

  before(async () => {
    ctx = await setup();
    admin = await ctx.f.createUser({ role: 'ADMIN' });
    adminToken = await ctx.login(admin);
  });
  after(() => ctx.teardown());

  // 每個測試開始前清掉檢舉、照片與稽核紀錄（保留管理者帳號），讓清單只有這個測試自己的資料
  beforeEach(async () => {
    await ctx.db.query(`TRUNCATE photo_reports, shared_photo_categories, favorites, shared_photos, deleted_shared_photos CASCADE`);
  });

  const list = (query = '') => ctx.api.get(`/api/v1/admin/reports${query}`, { token: adminToken });

  async function reportedPhoto(reports, options) {
    const owner = await ctx.f.createUser();
    const photo = await ctx.f.createPhoto(owner, options);
    for (const [reason, detail, status] of reports) {
      const reporter = await ctx.f.createUser();
      await ctx.f.createReport(photo, reporter, { reason, detail, status });
      photo.lastReporter = reporter;
    }
    photo.owner = owner;
    return photo;
  }

  describe('GET /api/v1/admin/reports', () => {
    it('沒登入 401、一般使用者 403', async () => {
      assertApiError(await ctx.api.get('/api/v1/admin/reports'), 401, 'UNAUTHORIZED');
      const user = await ctx.f.createUser();
      assertApiError(await ctx.api.get('/api/v1/admin/reports', { token: await ctx.login(user) }), 403, 'FORBIDDEN');
    });

    it('沒有待處理的檢舉 → 空清單', async () => {
      const res = await list();
      assert.equal(res.status, 200);
      assert.deepEqual(res.body.data.photos, []);
      assert.equal(res.body.data.pagination.total, 0);
    });

    it('一列是一張被檢舉的照片：次數、每筆檢舉（含檢舉者名稱）、上傳者與來源資料', async () => {
      const photo = await reportedPhoto(
        [['copyright', '第一個說明', 'open'], ['inappropriate', null, 'open']],
        { isOriginal: false, originUrl: 'https://example.test/source', note: '備註' }
      );

      const res = await list();
      assert.equal(res.status, 200);
      assert.equal(res.body.data.photos.length, 1);

      const item = res.body.data.photos[0];
      assert.equal(item.id, photo.id);
      assert.equal(item.open_count, 2);
      assert.equal(item.reports.length, 2);
      assert.equal(item.user_id, photo.owner.id);
      assert.equal(item.user_name, photo.owner.name);
      assert.equal(item.source_type, 'upload');
      assert.equal(item.is_original, false);
      assert.equal(item.origin_url, 'https://example.test/source');
      assert.equal(item.note, '備註');
      assert.ok(item.image_url.startsWith('/uploads/'));

      const withDetail = item.reports.find((r) => r.reason === 'copyright');
      assert.equal(withDetail.detail, '第一個說明');
      assert.ok(withDetail.reporter_name && withDetail.reporter_id);
      assert.equal(item.reports.find((r) => r.reason === 'inappropriate').detail, null);
    });

    it('回應不洩漏任何 Email', async () => {
      await reportedPhoto([['other', 'x', 'open']]);
      const text = JSON.stringify((await list()).body);
      assert.ok(!text.includes('@example.test'));
    });

    it('排序：被檢舉次數多的在前；已駁回的檢舉不算、只有已駁回的照片不出現', async () => {
      const few = await reportedPhoto([['other', 'a', 'open']]);
      const many = await reportedPhoto([['other', 'a', 'open'], ['other', 'b', 'open'], ['other', 'c', 'open']]);
      const dismissedOnly = await reportedPhoto([['other', 'd', 'dismissed']]);
      const mixed = await reportedPhoto([['other', 'e', 'open'], ['other', 'f', 'dismissed']]);

      const photos = (await list()).body.data.photos;
      assert.deepEqual(photos.map((p) => p.id), [many.id, ...photos.slice(1).map((p) => p.id)]);
      assert.ok(!photos.some((p) => p.id === dismissedOnly.id));
      assert.equal(photos.find((p) => p.id === mixed.id).open_count, 1);
      assert.equal(photos.find((p) => p.id === many.id).open_count, 3);
      assert.ok(photos.some((p) => p.id === few.id));
    });

    it('分頁與參數檢查', async () => {
      for (let i = 0; i < 3; i++) await reportedPhoto([['other', null, 'open']]);

      const page1 = (await list('?limit=2&page=1')).body.data;
      assert.equal(page1.photos.length, 2);
      assert.deepEqual(page1.pagination, { page: 1, limit: 2, total: 3, total_pages: 2 });
      assert.equal((await list('?limit=2&page=2')).body.data.photos.length, 1);
      assert.equal((await list('?limit=2&page=99')).body.data.photos.length, 0);

      for (const bad of ['?page=0', '?limit=0', '?limit=101', '?limit=abc', '?page=-1']) {
        assertApiError(await list(bad), 400, 'INVALID_FIELDS');
      }
    });
  });

  describe('PATCH /api/v1/admin/shared-photos/:id/reports/dismiss（駁回）', () => {
    const dismiss = (id, token = adminToken) =>
      ctx.api.patch(`/api/v1/admin/shared-photos/${id}/reports/dismiss`, { token });

    it('權限與參數：401、403、id 格式錯 400、照片不存在 404', async () => {
      const photo = await reportedPhoto([['other', null, 'open']]);
      assertApiError(
        await ctx.api.patch(`/api/v1/admin/shared-photos/${photo.id}/reports/dismiss`),
        401,
        'UNAUTHORIZED'
      );
      const user = await ctx.f.createUser();
      assertApiError(await dismiss(photo.id, await ctx.login(user)), 403, 'FORBIDDEN');
      assertApiError(await dismiss('abc'), 400, 'INVALID_FIELDS');
      assertApiError(await dismiss(crypto.randomUUID()), 404, 'NOT_FOUND');
    });

    it('一次駁回這張照片所有待處理的檢舉：紀錄保留、狀態變 dismissed、照片還在、別張不受影響', async () => {
      const target = await reportedPhoto([['other', 'a', 'open'], ['copyright', 'b', 'open']]);
      const untouched = await reportedPhoto([['other', 'c', 'open']]);

      const res = await dismiss(target.id);
      assert.equal(res.status, 200);
      assert.equal(res.body.data.dismissed, 2);

      const rows = (await ctx.db.query(`SELECT status FROM photo_reports WHERE shared_photo_id = $1`, [target.id])).rows;
      assert.deepEqual(rows.map((r) => r.status), ['dismissed', 'dismissed']);
      assert.equal((await ctx.db.query(`SELECT 1 FROM shared_photos WHERE id = $1`, [target.id])).rows.length, 1);
      assert.equal((await ctx.db.query(`SELECT 1 FROM photo_reports WHERE shared_photo_id = $1 AND status = 'open'`, [untouched.id])).rows.length, 1);

      const photos = (await list()).body.data.photos;
      assert.deepEqual(photos.map((p) => p.id), [untouched.id]);
    });

    it('再駁回一次 → 404（已經沒有待處理的了）', async () => {
      const photo = await reportedPhoto([['other', null, 'open']]);
      assert.equal((await dismiss(photo.id)).status, 200);
      assertApiError(await dismiss(photo.id), 404, 'NOT_FOUND');
    });

    it('駁回後有新的人檢舉，這張照片會重新出現，只算新的那筆', async () => {
      const photo = await reportedPhoto([['other', 'old', 'open']]);
      await dismiss(photo.id);

      const newcomer = await ctx.f.createUser();
      await ctx.f.createReport(photo, newcomer, { reason: 'copyright', detail: 'new' });

      const item = (await list()).body.data.photos[0];
      assert.equal(item.id, photo.id);
      assert.equal(item.open_count, 1);
      assert.equal(item.reports[0].detail, 'new');
    });

    it('被駁回的檢舉者不能再檢舉同一張（唯一約束仍有紀錄）', async () => {
      const photo = await reportedPhoto([['other', null, 'open']]);
      await dismiss(photo.id);

      const res = await ctx.api.post(`/api/v1/shared-photos/${photo.id}/reports`, {
        token: await ctx.login(photo.lastReporter),
        json: { reason: 'other' }
      });
      assertApiError(res, 409, 'ALREADY_REPORTED');
    });
  });

  describe('DELETE /api/v1/admin/shared-photos/:id（下架）', () => {
    const takedown = (id, reason) =>
      ctx.api.delete(`/api/v1/admin/shared-photos/${id}`, { token: adminToken, json: { reason } });
    const auditOf = async (reason) =>
      (await ctx.db.query(`SELECT * FROM deleted_shared_photos WHERE reason = $1`, [reason])).rows[0];

    it('下架：照片、它的檢舉一起消失；稽核紀錄記下被檢舉次數（含已駁回）與原因種類（去重排序）', async () => {
      const photo = await reportedPhoto([
        ['other', null, 'open'],
        ['copyright', null, 'open'],
        ['copyright', null, 'dismissed']
      ]);

      assert.equal((await takedown(photo.id, '侵權下架')).status, 200);

      assert.equal((await ctx.db.query(`SELECT 1 FROM shared_photos WHERE id = $1`, [photo.id])).rows.length, 0);
      assert.equal((await ctx.db.query(`SELECT 1 FROM photo_reports WHERE shared_photo_id = $1`, [photo.id])).rows.length, 0);
      assert.deepEqual((await list()).body.data.photos, []);

      const audit = await auditOf('侵權下架');
      assert.equal(audit.report_count, 3);
      assert.equal(audit.report_reasons, 'copyright, other');
      assert.equal(audit.source_type, 'upload');
      assert.equal(audit.original_sharer_id, photo.owner.id);
      assert.equal(audit.deleted_by_admin_id, admin.id);
    });

    it('沒被檢舉過的照片下架：次數 0、原因種類 NULL（可以分辨是管理者自己發現的）', async () => {
      const owner = await ctx.f.createUser();
      const photo = await ctx.f.createPhoto(owner);
      assert.equal((await takedown(photo.id, '自己發現')).status, 200);

      const audit = await auditOf('自己發現');
      assert.equal(audit.report_count, 0);
      assert.equal(audit.report_reasons, null);
    });

    it('照片不存在 → 404；id 格式錯 → 400；一般使用者 → 403', async () => {
      assertApiError(await takedown(crypto.randomUUID(), 'x'), 404, 'NOT_FOUND');
      assertApiError(await takedown('abc', 'x'), 400, 'INVALID_FIELDS');
      const user = await ctx.f.createUser();
      const res = await ctx.api.delete(`/api/v1/admin/shared-photos/${crypto.randomUUID()}`, { token: await ctx.login(user), json: {} });
      assertApiError(res, 403, 'FORBIDDEN');
    });

    it('匯出 CSV：有 report_count、report_reasons 兩欄，內容正確', async () => {
      const photo = await reportedPhoto([['copyright', null, 'open'], ['other', null, 'open']]);
      await takedown(photo.id, 'csv 測試');

      const res = await ctx.api.get('/api/v1/admin/deleted-shared-photos/export', { token: adminToken });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type'), /text\/csv/);

      const csv = res.buffer.toString('utf8').replace(/^﻿/, '');
      const [header, ...lines] = csv.split('\n');
      const columns = header.split(',');
      assert.equal(columns.indexOf('report_count'), columns.indexOf('reason') + 1);
      assert.equal(columns.indexOf('report_reasons'), columns.indexOf('reason') + 2);

      const line = lines.find((l) => l.includes('csv 測試'));
      assert.ok(line.includes(',2,"copyright, other"'), line);
    });
  });
});

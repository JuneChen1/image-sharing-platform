const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { connect, resetData } = require('../helpers/db');
const { setup, assertApiError } = require('../helpers/context');
const images = require('../helpers/images');

// 組出上傳用的 multipart 表單。file 傳 null 就是不附檔案
function buildForm({ file, filename = 'photo.jpg', type = 'image/jpeg', fields = {}, categories = ['cat'] } = {}) {
  const form = new FormData();
  if (file) form.append('image', new Blob([file], { type }), filename);
  const all = { isOriginal: 'true', ...fields };
  for (const [key, value] of Object.entries(all)) {
    if (value !== undefined) form.append(key, value);
  }
  categories.forEach((name) => form.append('customCategories', name));
  return form;
}

const keyOf = (imageUrl) => imageUrl.replace(/^\/uploads\//, '');

describe('上傳圖片與讀取', () => {
  let ctx;
  const upload = (token, options) =>
    ctx.api.post('/api/v1/shared-photos/upload', { token, body: buildForm(options) });
  const photoCount = async () => (await ctx.db.query(`SELECT count(*)::int AS n FROM shared_photos`)).rows[0].n;
  const filesOnDisk = () =>
    fs.readdirSync(ctx.server.uploadsDir, { recursive: true }).filter((name) => String(name).endsWith('.webp'));

  before(async () => {
    ctx = await setup();
  });
  after(() => ctx.teardown());

  async function loggedInUser() {
    const user = await ctx.f.createUser();
    return { user, token: await ctx.login(user) };
  }

  describe('POST /api/v1/shared-photos/upload', () => {
    it('沒登入 → 401', async () => {
      assertApiError(await upload(undefined, { file: await images.jpeg() }), 401, 'UNAUTHORIZED');
    });

    it('原創作品上傳成功：存成 WebP、回傳完整資料', async () => {
      const { user, token } = await loggedInUser();
      const res = await upload(token, {
        file: await images.jpeg(),
        fields: { isOriginal: 'true', note: '  我的照片  ' },
        categories: ['Cat', 'cat', 'Dog']
      });

      assert.equal(res.status, 201, JSON.stringify(res.body));
      const photo = res.body.data;
      assert.equal(photo.source_type, 'upload');
      assert.equal(photo.is_original, true);
      assert.equal(photo.user_id, user.id);
      assert.equal(photo.note, '我的照片');
      assert.ok(photo.image_url.startsWith(`/uploads/${user.id}/`) && photo.image_url.endsWith('.webp'));
      assert.deepEqual(photo.categories.map((c) => c.toLowerCase()).sort(), ['cat', 'dog']);

      const file = path.join(ctx.server.uploadsDir, keyOf(photo.image_url));
      assert.equal((await sharp(fs.readFileSync(file)).metadata()).format, 'webp');
    });

    it('依檔案內容判斷格式：JPEG、PNG、WebP 都能上傳（和副檔名、Content-Type 無關）', async () => {
      const { token } = await loggedInUser();
      for (const [name, file] of [['jpg', await images.jpeg()], ['png', await images.png()], ['webp', await images.webp()]]) {
        const res = await upload(token, { file, filename: `x.${name}`, type: 'application/octet-stream' });
        assert.equal(res.status, 201, `${name}：${JSON.stringify(res.body)}`);
      }
    });

    it('隱私：EXIF（拍攝裝置、GPS 位置）會被移除，方向標記會先轉正', async () => {
      const { token } = await loggedInUser();
      // 原圖 200x100、帶旋轉標記 6，轉正後應該是 100x200
      const original = await images.jpegWithExif(200, 100);
      const fixture = await sharp(original).metadata();
      assert.ok(fixture.exif, '測試圖本身要帶 EXIF，下面的檢查才有意義');
      assert.equal(fixture.orientation, 6);

      const res = await upload(token, { file: original });
      assert.equal(res.status, 201);
      const meta = await sharp(fs.readFileSync(path.join(ctx.server.uploadsDir, keyOf(res.body.data.image_url)))).metadata();
      assert.equal(meta.exif, undefined, 'EXIF 要被清掉');
      assert.deepEqual([meta.width, meta.height], [100, 200]);
    });

    it('太大的圖會縮小：長邊最多 4096 像素', async () => {
      const { token } = await loggedInUser();
      const res = await upload(token, { file: await images.jpeg(5000, 1000) });
      assert.equal(res.status, 201);
      const meta = await sharp(fs.readFileSync(path.join(ctx.server.uploadsDir, keyOf(res.body.data.image_url)))).metadata();
      assert.equal(meta.width, 4096);
      assert.ok(meta.height <= 820 && meta.height >= 818, `高度 ${meta.height}`);
    });

    it('檔案驗證：沒附檔案、不是圖片、SVG、超過 5 MB、像素炸彈，都被擋下且不留任何東西', async () => {
      const { token } = await loggedInUser();
      const photosBefore = await photoCount();
      const filesBefore = filesOnDisk().length;

      assertApiError(await upload(token, { file: null }), 400, 'FILE_REQUIRED');
      assertApiError(await upload(token, { file: Buffer.from('只是文字，不是圖片'), filename: 'fake.jpg' }), 400, 'INVALID_FILE_TYPE');
      assertApiError(await upload(token, { file: images.svg(), filename: 'x.svg', type: 'image/svg+xml' }), 400, 'INVALID_FILE_TYPE');
      assertApiError(
        await upload(token, { file: Buffer.alloc(5 * 1024 * 1024 + 1, 1), filename: 'big.png', type: 'image/png' }),
        413,
        'FILE_TOO_LARGE'
      );
      assertApiError(await upload(token, { file: await images.pixelBomb(), filename: 'bomb.png', type: 'image/png' }), 400, 'IMAGE_DIMENSIONS_TOO_LARGE');

      assert.equal(await photoCount(), photosBefore);
      assert.equal(filesOnDisk().length, filesBefore);
    });

    it('非原創：來源連結必填、只收 https；原創的連結選填', async () => {
      const { token } = await loggedInUser();
      const file = await images.jpeg();

      assertApiError(await upload(token, { file, fields: { isOriginal: 'false' } }), 400, 'ORIGIN_URL_REQUIRED');
      assertApiError(await upload(token, { file, fields: { isOriginal: 'false', originUrl: 'http://example.test/x' } }), 400, 'INVALID_ORIGIN_URL');
      assertApiError(await upload(token, { file, fields: { isOriginal: 'true', originUrl: 'javascript:alert(1)' } }), 400, 'INVALID_ORIGIN_URL');

      const reposted = await upload(token, { file, fields: { isOriginal: 'false', originUrl: 'https://example.test/source' } });
      assert.equal(reposted.status, 201);
      assert.equal(reposted.body.data.is_original, false);
      assert.equal(reposted.body.data.origin_url, 'https://example.test/source');

      const original = await upload(token, { file, fields: { isOriginal: 'true' } });
      assert.equal(original.status, 201);
      assert.equal(original.body.data.origin_url, null);
    });

    it('表單欄位驗證：isOriginal、備註、分類', async () => {
      const { token } = await loggedInUser();
      const file = await images.jpeg();

      assertApiError(await upload(token, { file, fields: { isOriginal: undefined } }), 400, 'INVALID_FIELDS');
      assertApiError(await upload(token, { file, fields: { isOriginal: 'maybe' } }), 400, 'INVALID_FIELDS');
      assertApiError(await upload(token, { file, fields: { note: '<script>' } }), 400, 'INVALID_NOTE');
      assertApiError(await upload(token, { file, fields: { note: '字'.repeat(501) } }), 400, 'INVALID_NOTE');
      assertApiError(await upload(token, { file, categories: [] }), 400, 'INVALID_CATEGORIES');
      assertApiError(await upload(token, { file, categories: ['<b>'] }), 400, 'INVALID_CATEGORIES');
      assertApiError(await upload(token, { file, categories: Array.from({ length: 11 }, (_, i) => `c${i}`) }), 400, 'INVALID_CATEGORIES');
    });
  });

  describe('GET /uploads/:userId/:file（讀取圖片）', () => {
    async function uploaded() {
      const { user, token } = await loggedInUser();
      const res = await upload(token, { file: await images.jpeg() });
      return { user, token, photo: res.body.data };
    }

    it('回傳 WebP，並帶短快取與 ETag（下架後舊副本最多留一天）', async () => {
      const { photo } = await uploaded();
      const res = await ctx.api.get(photo.image_url);

      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'image/webp');
      assert.match(res.headers.get('cache-control'), /max-age=3600/);
      assert.match(res.headers.get('cache-control'), /s-maxage=86400/);
      assert.ok(res.headers.get('etag'));
      assert.equal((await sharp(res.buffer).metadata()).format, 'webp');
    });

    it('帶 If-None-Match 且沒變 → 304，不重送內容', async () => {
      const { photo } = await uploaded();
      const first = await ctx.api.get(photo.image_url);
      // fetch 在有 If-None-Match 時會自動加上 Cache-Control: no-cache，Express 就不會判定為「沒變」，
      // 所以自己帶瀏覽器重新整理時會送的 max-age=0
      const second = await ctx.api.get(photo.image_url, {
        headers: { 'If-None-Match': first.headers.get('etag'), 'Cache-Control': 'max-age=0' }
      });
      assert.equal(second.status, 304);
      assert.equal(second.buffer.length, 0);
    });

    it('不存在的檔案、格式不對的路徑 → 404（不會讀到別的檔案）', async () => {
      const { user } = await uploaded();
      assert.equal((await ctx.api.get(`/uploads/${user.id}/00000000-0000-4000-8000-000000000000.webp`)).status, 404);
      assert.equal((await ctx.api.get('/uploads/abc/def.webp')).status, 404);
      assert.equal((await ctx.api.get(`/uploads/${user.id}/..%2F..%2Fapp.js`)).status, 404);
    });
  });

  describe('取消分享與刪除帳號時，實體檔案一起刪除', () => {
    it('取消分享：只有自己能刪；刪除後檔案不在、網址 404', async () => {
      const { token } = await loggedInUser();
      const { token: strangerToken } = await loggedInUser();
      const photo = (await upload(token, { file: await images.jpeg() })).body.data;
      const filePath = path.join(ctx.server.uploadsDir, keyOf(photo.image_url));
      assert.ok(fs.existsSync(filePath));

      assertApiError(await ctx.api.delete(`/api/v1/shared-photos/${photo.id}`, { token: strangerToken }), 404, 'NOT_FOUND');
      assert.ok(fs.existsSync(filePath), '別人刪不掉');

      assert.equal((await ctx.api.delete(`/api/v1/shared-photos/${photo.id}`, { token })).status, 200);
      assert.equal(fs.existsSync(filePath), false);
      assert.equal((await ctx.api.get(photo.image_url)).status, 404);
    });

    it('管理者下架：檔案一起刪除', async () => {
      const { token } = await loggedInUser();
      const admin = await ctx.f.createUser({ role: 'ADMIN' });
      const photo = (await upload(token, { file: await images.jpeg() })).body.data;
      const filePath = path.join(ctx.server.uploadsDir, keyOf(photo.image_url));

      const res = await ctx.api.delete(`/api/v1/admin/shared-photos/${photo.id}`, { token: await ctx.login(admin), json: { reason: '測試' } });
      assert.equal(res.status, 200);
      assert.equal(fs.existsSync(filePath), false);
    });

    it('刪除帳號：照片、檔案、收藏紀錄全部清掉', async () => {
      const { user, token } = await loggedInUser();
      const photo = (await upload(token, { file: await images.jpeg() })).body.data;
      const filePath = path.join(ctx.server.uploadsDir, keyOf(photo.image_url));

      const res = await ctx.api.delete('/api/v1/users/me', { token, json: { password: user.password } });
      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.equal(fs.existsSync(filePath), false);
      assert.equal((await ctx.db.query(`SELECT 1 FROM shared_photos WHERE id = $1`, [photo.id])).rows.length, 0);
      assert.equal((await ctx.db.query(`SELECT 1 FROM users WHERE id = $1`, [user.id])).rows.length, 0);
    });
  });
});

// 上限是環境變數，要測「超過會被擋」就另外啟動伺服器、把上限調小
describe('上傳數量上限', () => {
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

  async function serverWith(env) {
    const ctx = await setup({ env, reset: false, db });
    contexts.push(ctx);
    const user = await ctx.f.createUser();
    return { ctx, user, token: await ctx.login(user) };
  }
  const send = (ctx, token) =>
    images.jpeg().then((file) => ctx.api.post('/api/v1/shared-photos/upload', { token, body: buildForm({ file }) }));

  it('每人 24 小時內的張數：超過 → 429 UPLOAD_DAILY_LIMIT_REACHED', async () => {
    const { ctx, token } = await serverWith({ UPLOAD_DAILY_LIMIT: '2' });
    assert.equal((await send(ctx, token)).status, 201);
    assert.equal((await send(ctx, token)).status, 201);
    assertApiError(await send(ctx, token), 429, 'UPLOAD_DAILY_LIMIT_REACHED');
  });

  it('每人保留的總張數：超過 → 400 UPLOAD_TOTAL_LIMIT_REACHED（取消分享後可再上傳）', async () => {
    const { ctx, user, token } = await serverWith({ UPLOAD_TOTAL_LIMIT: '2' });
    const first = await ctx.f.createPhoto(user);
    await ctx.f.createPhoto(user);

    assertApiError(await send(ctx, token), 400, 'UPLOAD_TOTAL_LIMIT_REACHED');

    await ctx.db.query(`DELETE FROM shared_photos WHERE id = $1`, [first.id]);
    assert.equal((await send(ctx, token)).status, 201);
  });

  it('每小時的請求次數（含失敗的）：超過 → 429 TOO_MANY_REQUESTS，不影響別的使用者', async () => {
    const { ctx, token } = await serverWith({ UPLOAD_REQUESTS_PER_HOUR: '3' });
    const statuses = [];
    for (let i = 0; i < 4; i++) {
      statuses.push((await ctx.api.post('/api/v1/shared-photos/upload', { token, body: buildForm({ file: null }) })).status);
    }
    assert.deepEqual(statuses, [400, 400, 400, 429]);

    const other = await ctx.f.createUser();
    assert.equal((await send(ctx, await ctx.login(other))).status, 201);
  });
});

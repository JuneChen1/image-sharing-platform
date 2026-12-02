const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { setup, assertApiError } = require('../helpers/context');

describe('PATCH /api/v1/shared-photos/:id（編輯自己的照片）', () => {
  let ctx;

  before(async () => {
    ctx = await setup();
  });
  after(() => ctx.teardown());

  const patch = (photoId, token, json) => ctx.api.patch(`/api/v1/shared-photos/${photoId}`, { token, json });
  const row = async (photoId) =>
    (await ctx.db.query(`SELECT note, origin_url, is_original, created_at FROM shared_photos WHERE id = $1`, [photoId])).rows[0];

  // 每個測試各自的擁有者與照片（流量限制依使用者計算）
  async function scenario(photoOptions = { categories: ['cat', 'dog'] }) {
    const owner = await ctx.f.createUser();
    const photo = await ctx.f.createPhoto(owner, photoOptions);
    return { owner, photo, token: await ctx.login(owner) };
  }

  describe('權限與參數', () => {
    it('沒登入 → 401；id 格式錯 → 400；照片不存在 → 404', async () => {
      const { photo, token } = await scenario();
      assertApiError(await ctx.api.patch(`/api/v1/shared-photos/${photo.id}`, { json: { note: 'x' } }), 401, 'UNAUTHORIZED');
      assertApiError(await patch('abc', token, { note: 'x' }), 400, 'INVALID_ID');
      assertApiError(await patch(crypto.randomUUID(), token, { note: 'x' }), 404, 'NOT_FOUND');
    });

    it('別人的照片 → 404，而且完全沒被改', async () => {
      const { photo } = await scenario({ categories: ['cat'], note: '原本' });
      const stranger = await ctx.f.createUser();
      const res = await patch(photo.id, await ctx.login(stranger), { note: 'hack', customCategories: ['x'] });
      assertApiError(res, 404, 'NOT_FOUND');
      assert.equal((await row(photo.id)).note, '原本');
      assert.deepEqual(await ctx.f.categoriesOf(photo.id), ['cat']);
    });

    it('什麼欄位都沒送、或只送不開放修改的欄位（isOriginal）→ 400 NOTHING_TO_UPDATE', async () => {
      const { photo, token } = await scenario();
      assertApiError(await patch(photo.id, token, {}), 400, 'NOTHING_TO_UPDATE');
      assertApiError(await patch(photo.id, token, { isOriginal: false }), 400, 'NOTHING_TO_UPDATE');
    });

    it('isOriginal 搭配其他欄位送，也會被忽略（著作權聲明不開放修改）', async () => {
      const { photo, token } = await scenario({ isOriginal: true });
      const res = await patch(photo.id, token, { note: 'hi', isOriginal: false });
      assert.equal(res.status, 200);
      assert.equal((await row(photo.id)).is_original, true);
    });
  });

  describe('分類', () => {
    it('整批取代：trim、不分大小寫去重、沿用既有分類；回傳完整的照片資料', async () => {
      const { photo, token } = await scenario({ categories: ['cat', 'Dog'] });
      const res = await patch(photo.id, token, { customCategories: ['DOG', 'bird', 'BIRD', '  fish  '] });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.id, photo.id);
      assert.ok(res.body.data.user_name);
      assert.deepEqual(res.body.data.categories.map((c) => c.toLowerCase()).sort(), ['bird', 'dog', 'fish']);
      assert.deepEqual(await ctx.f.categoriesOf(photo.id), ['bird', 'dog', 'fish']);
      assert.equal((await ctx.db.query(`SELECT 1 FROM categories WHERE lower(name) = 'dog'`)).rows.length, 1, '沒有重複建立 dog');
    });

    it('被拿掉的分類留在 categories 表，但分類列表只列有照片的，所以不會顯示', async () => {
      const { photo, token } = await scenario({ categories: ['oldcat'] });
      await patch(photo.id, token, { customCategories: ['newcat'] });

      assert.equal((await ctx.db.query(`SELECT 1 FROM categories WHERE name = 'oldcat'`)).rows.length, 1);
      const names = (await ctx.api.get('/api/v1/categories')).body.data.map((c) => c.name.toLowerCase());
      assert.ok(names.includes('newcat'));
      assert.ok(!names.includes('oldcat'));
    });

    it('首頁依分類篩選：新分類找得到、舊分類找不到', async () => {
      const { photo, token } = await scenario({ categories: ['before'] });
      await patch(photo.id, token, { customCategories: ['after'] });

      const has = async (category) =>
        (await ctx.api.get(`/api/v1/shared-photos?category=${category}&limit=100`)).body.data.some((p) => p.id === photo.id);
      assert.equal(await has('after'), true);
      assert.equal(await has('before'), false);
    });

    it('不合格 → 400 INVALID_CATEGORIES，而且不會改到分類', async () => {
      const { photo, token } = await scenario({ categories: ['keep'] });
      const bads = [
        'keep', // 不是陣列
        [],
        ['   '],
        Array.from({ length: 11 }, (_, i) => `n${i}`),
        ['<b>x</b>'],
        ['字'.repeat(101)],
        [123]
      ];
      for (const customCategories of bads) {
        assertApiError(await patch(photo.id, token, { customCategories }), 400, 'INVALID_CATEGORIES');
      }
      assert.deepEqual(await ctx.f.categoriesOf(photo.id), ['keep']);
    });

    it('不影響別人的收藏與分享時間', async () => {
      const { photo, token } = await scenario({ categories: ['a'] });
      const fan = await ctx.f.createUser();
      await ctx.f.createFavorite(fan, photo);
      const before = (await row(photo.id)).created_at.toISOString();

      const res = await patch(photo.id, token, { customCategories: ['b'] });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.favorites_count, 1);
      assert.equal((await ctx.db.query(`SELECT 1 FROM favorites WHERE shared_photo_id = $1`, [photo.id])).rows.length, 1);
      assert.equal((await row(photo.id)).created_at.toISOString(), before);
    });

    it('同時改兩次：都成功，最後是其中一組完整的分類（不會混在一起）', async () => {
      const { photo, token } = await scenario({ categories: ['start'] });
      const [a, b] = await Promise.all([
        patch(photo.id, token, { customCategories: ['x1', 'x2'] }),
        patch(photo.id, token, { customCategories: ['y1', 'y2', 'y3'] })
      ]);
      assert.equal(a.status, 200);
      assert.equal(b.status, 200);

      const final = (await ctx.f.categoriesOf(photo.id)).join();
      assert.ok(final === 'x1,x2' || final === 'y1,y2,y3', final);
    });
  });

  describe('備註', () => {
    it('只改備註：會 trim，分類不變；回應帶新備註', async () => {
      const { photo, token } = await scenario({ categories: ['cat'] });
      const res = await patch(photo.id, token, { note: '  這是備註  ' });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.note, '這是備註');
      assert.equal((await row(photo.id)).note, '這是備註');
      assert.deepEqual(await ctx.f.categoriesOf(photo.id), ['cat']);
    });

    it('空字串或 null → 清掉備註（NULL）', async () => {
      const { photo, token } = await scenario({ note: '舊的' });
      assert.equal((await patch(photo.id, token, { note: '' })).status, 200);
      assert.equal((await row(photo.id)).note, null);

      await patch(photo.id, token, { note: '又寫' });
      assert.equal((await patch(photo.id, token, { note: null })).status, 200);
      assert.equal((await row(photo.id)).note, null);
    });

    it('不合格（超過 500 字、含 < >、不是字串）→ 400 INVALID_NOTE，備註不變', async () => {
      const { photo, token } = await scenario({ note: '原本' });
      for (const note of ['字'.repeat(501), '<b>x</b>', 123]) {
        assertApiError(await patch(photo.id, token, { note }), 400, 'INVALID_NOTE');
      }
      assert.equal((await row(photo.id)).note, '原本');
    });
  });

  describe('來源連結', () => {
    it('原創作品：可以加上、也可以清掉', async () => {
      const { photo, token } = await scenario({ isOriginal: true });
      const added = await patch(photo.id, token, { originUrl: 'https://example.test/me' });
      assert.equal(added.status, 200);
      assert.equal(added.body.data.origin_url, 'https://example.test/me');

      assert.equal((await patch(photo.id, token, { originUrl: '' })).status, 200);
      assert.equal((await row(photo.id)).origin_url, null);
    });

    it('非原創：可以換成新的 https 連結，但不能清掉（ORIGIN_URL_REQUIRED）', async () => {
      const { photo, token } = await scenario({ isOriginal: false, originUrl: 'https://example.test/src' });
      assertApiError(await patch(photo.id, token, { originUrl: '' }), 400, 'ORIGIN_URL_REQUIRED');
      assertApiError(await patch(photo.id, token, { originUrl: null }), 400, 'ORIGIN_URL_REQUIRED');
      assert.equal((await row(photo.id)).origin_url, 'https://example.test/src');

      assert.equal((await patch(photo.id, token, { originUrl: 'https://example.test/new' })).status, 200);
      assert.equal((await row(photo.id)).origin_url, 'https://example.test/new');
      assert.equal((await row(photo.id)).is_original, false);
    });

    it('只收 https 網址（擋 http、javascript:、帶帳號密碼、不是字串）', async () => {
      const { photo, token } = await scenario({ isOriginal: true });
      for (const originUrl of ['http://example.test/x', 'javascript:alert(1)', 'https://u:pw@example.test/', 'abc']) {
        assertApiError(await patch(photo.id, token, { originUrl }), 400, 'INVALID_ORIGIN_URL');
      }
      assertApiError(await patch(photo.id, token, { originUrl: 123 }), 400, 'INVALID_FIELDS');
      assert.equal((await row(photo.id)).origin_url, null);
    });
  });

  describe('整個請求要嘛全成功、要嘛都不改', () => {
    it('分類、備註、連結一次改', async () => {
      const { photo, token } = await scenario({ categories: ['cat'] });
      const res = await patch(photo.id, token, { customCategories: ['bird', 'fish'], note: '一次改三個', originUrl: 'https://example.test/all' });
      assert.equal(res.status, 200);

      const saved = await row(photo.id);
      assert.equal(saved.note, '一次改三個');
      assert.equal(saved.origin_url, 'https://example.test/all');
      assert.deepEqual(await ctx.f.categoriesOf(photo.id), ['bird', 'fish']);
    });

    it('分類合法但備註不合法 → 整個被拒絕，分類也不會被改', async () => {
      const { photo, token } = await scenario({ categories: ['keep'] });
      assertApiError(await patch(photo.id, token, { customCategories: ['changed'], note: '<' }), 400, 'INVALID_NOTE');
      assert.deepEqual(await ctx.f.categoriesOf(photo.id), ['keep']);
    });
  });

  describe('Unsplash 來源的照片', () => {
    it('只能改分類；改備註或連結 → 400 INVALID_FIELDS', async () => {
      const { photo, token } = await scenario({ source: 'unsplash', categories: ['cat'] });
      assertApiError(await patch(photo.id, token, { note: 'x' }), 400, 'INVALID_FIELDS');
      assertApiError(await patch(photo.id, token, { originUrl: 'https://example.test/x' }), 400, 'INVALID_FIELDS');

      assert.equal((await patch(photo.id, token, { customCategories: ['bird'] })).status, 200);
      assert.deepEqual(await ctx.f.categoriesOf(photo.id), ['bird']);
    });
  });

  it('流量限制：每人每小時 30 次（失敗的也算），第 31 次 → 429；不影響別人', async () => {
    const { photo, token } = await scenario();
    const statuses = [];
    for (let i = 0; i < 31; i++) statuses.push((await patch(photo.id, token, {})).status);
    assert.deepEqual(statuses.slice(0, 30), Array(30).fill(400));
    assert.equal(statuses[30], 429);

    const other = await scenario();
    assert.equal((await patch(other.photo.id, other.token, { note: 'ok' })).status, 200);
  });
});

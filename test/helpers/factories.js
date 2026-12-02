// 直接寫資料庫來準備測試資料（比走 API 快，也不會吃到註冊的流量限制）
const crypto = require('crypto');
const bcrypt = require('bcrypt');

const PASSWORD = 'Test1234pass';
// 雜湊只算一次（cost 4 夠快，測試用不需要強度）
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);

function createFactories(db) {
  let counter = 0;
  const unique = () => `${Date.now().toString(36)}${(counter++).toString(36)}${crypto.randomBytes(2).toString('hex')}`;

  async function createUser({ name, role = 'USER', isBanned = false } = {}) {
    const id = unique();
    const email = `user-${id}@example.test`;
    const userName = name || `user-${id}`;
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password, role, is_banned) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [userName, email, PASSWORD_HASH, role, isBanned]
    );
    return { id: rows[0].id, name: userName, email, password: PASSWORD, role };
  }

  // 整批取代一張照片的分類（名稱不分大小寫，categories.name 是 citext）
  async function setCategories(photoId, names) {
    await db.query(`DELETE FROM shared_photo_categories WHERE shared_photo_id = $1`, [photoId]);
    if (names.length === 0) return;
    await db.query(
      `INSERT INTO categories (name) SELECT unnest($1::text[]) ON CONFLICT (name) DO NOTHING`,
      [names]
    );
    await db.query(
      `INSERT INTO shared_photo_categories (shared_photo_id, category_id)
       SELECT $1, id FROM categories WHERE name = ANY($2::text[])`,
      [photoId, names]
    );
  }

  // 一張分享的照片。上傳來源會給假的 file_key（格式合法但沒有實體檔案）
  async function createPhoto(owner, options = {}) {
    const {
      source = 'upload',
      isOriginal = true,
      originUrl = null,
      note = null,
      categories = []
    } = options;

    let rows;
    if (source === 'unsplash') {
      ({ rows } = await db.query(
        `INSERT INTO shared_photos (user_id, source_type, unsplash_id, unsplash_page_url, photographer_name, photographer_url, image_url)
         VALUES ($1, 'unsplash', $2, 'https://unsplash.com/photos/x', 'Photographer', 'https://unsplash.com/@p', 'https://images.unsplash.com/x')
         RETURNING id`,
        [owner.id, unique()]
      ));
    } else {
      const key = `${owner.id}/${crypto.randomUUID()}.webp`;
      ({ rows } = await db.query(
        `INSERT INTO shared_photos (user_id, source_type, file_key, image_url, is_original, origin_url, note)
         VALUES ($1, 'upload', $2, $3, $4, $5, $6) RETURNING id`,
        [owner.id, key, `/uploads/${key}`, isOriginal, originUrl, note]
      ));
    }

    const photo = { id: rows[0].id, ownerId: owner.id };
    await setCategories(photo.id, categories);
    return photo;
  }

  async function createReport(photo, reporter, { reason = 'other', detail = null, status = 'open' } = {}) {
    const { rows } = await db.query(
      `INSERT INTO photo_reports (shared_photo_id, reporter_id, reason, detail, status) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [photo.id, reporter.id, reason, detail, status]
    );
    return { id: rows[0].id };
  }

  // 使用者把照片放進自己的收藏庫
  async function createFavorite(user, photo) {
    const collection = await db.query(
      `INSERT INTO collections (name, user_id) VALUES ($1, $2) RETURNING id`,
      [`collection-${unique()}`, user.id]
    );
    await db.query(
      `INSERT INTO favorites (user_id, collection_id, shared_photo_id) VALUES ($1, $2, $3)`,
      [user.id, collection.rows[0].id, photo.id]
    );
  }

  // 資料庫裡某張照片的分類名稱（小寫、排序）
  async function categoriesOf(photoId) {
    const { rows } = await db.query(
      `SELECT lower(c.name) AS name FROM shared_photo_categories spc
       JOIN categories c ON c.id = spc.category_id
       WHERE spc.shared_photo_id = $1 ORDER BY lower(c.name)`,
      [photoId]
    );
    return rows.map((row) => row.name);
  }

  return { createUser, createPhoto, createReport, createFavorite, setCategories, categoriesOf };
}

module.exports = { createFactories, PASSWORD };

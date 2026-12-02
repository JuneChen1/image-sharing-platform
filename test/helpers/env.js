// 測試用的環境與安全檢查。
// 測試會清空資料表，所以只允許連到「本機」而且「名稱以 _test 結尾」的資料庫，
// 其他一律直接丟錯，避免誤把開發或線上的資料清掉
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
require('dotenv').config({ path: path.join(ROOT, '.env'), quiet: true });

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

// 檢查通過回傳資料庫名稱；不安全就丟錯（錯誤訊息不含連線字串，避免洩漏密碼）
function assertSafeTestDatabase(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('測試資料庫的連線字串格式不正確');
  }

  const dbName = decodeURIComponent(url.pathname.slice(1));
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      `拒絕執行：測試只能連到本機的資料庫（目前的主機是 ${url.hostname}）`
    );
  }
  if (!/^[A-Za-z0-9_]+_test$/.test(dbName)) {
    throw new Error(`拒絕執行：測試資料庫的名稱必須以 _test 結尾（目前是 ${dbName}）`);
  }
  return dbName;
}

// 測試資料庫的連線字串：優先用 TEST_DATABASE_URL；沒有就拿 DATABASE_URL，把資料庫名稱改成「原名稱_test」
function getTestDatabaseUrl() {
  let raw = process.env.TEST_DATABASE_URL;

  if (!raw) {
    if (!process.env.DATABASE_URL) {
      throw new Error('找不到資料庫設定：請在 .env 設定 DATABASE_URL 或 TEST_DATABASE_URL');
    }
    const url = new URL(process.env.DATABASE_URL);
    const name = decodeURIComponent(url.pathname.slice(1));
    url.pathname = `/${encodeURIComponent(name.endsWith('_test') ? name : `${name}_test`)}`;
    raw = url.toString();
  }

  assertSafeTestDatabase(raw);
  return raw;
}

module.exports = { ROOT, assertSafeTestDatabase, getTestDatabaseUrl };

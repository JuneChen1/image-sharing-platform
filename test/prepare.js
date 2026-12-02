// 準備測試資料庫：不存在就建立，再套用所有遷移。npm test 會先執行這支。
// 只會動「本機」且「名稱以 _test 結尾」的資料庫（見 helpers/env.js），不會碰開發或線上的資料庫
const { Client } = require('pg');
const { getTestDatabaseUrl, assertSafeTestDatabase } = require('./helpers/env');
const { withRetry } = require('./helpers/db');

async function ensureDatabase(testUrl) {
  const dbName = assertSafeTestDatabase(testUrl); // 名稱已確認只含英數字與底線，可以安全地放進 SQL

  // 連到同一台伺服器的 postgres 資料庫來建立
  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';
  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const { rows } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (rows.length === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`);
      console.log(`已建立測試資料庫 ${dbName}`);
    }
  } finally {
    await client.end();
  }
}

async function runMigrations(testUrl) {
  // data-source.js 在載入時讀 DATABASE_URL，所以要先指到測試資料庫
  process.env.DATABASE_URL = testUrl;
  process.env.DATABASE_SSL = 'false';
  const { dataSource } = require('../db/data-source');

  await dataSource.initialize();
  try {
    const executed = await dataSource.runMigrations();
    if (executed.length > 0) console.log(`已套用 ${executed.length} 個遷移到測試資料庫`);
  } finally {
    await dataSource.destroy();
  }
}

(async () => {
  const testUrl = getTestDatabaseUrl();
  await withRetry(() => ensureDatabase(testUrl));
  await withRetry(() => runMigrations(testUrl));
  console.log('測試資料庫就緒');
})().catch((error) => {
  console.error(`測試資料庫準備失敗：${error.message}`);
  process.exit(1);
});

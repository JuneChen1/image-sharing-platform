// 測試資料庫的連線與清空
const { Client } = require('pg');
const { getTestDatabaseUrl } = require('./env');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Windows 的應用程式控制偶爾會擋下 PostgreSQL 載入 uuid-ossp.dll（重試一次就好），所以這類錯誤多試幾次
async function withRetry(task, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      await sleep(300);
    }
  }
  throw lastError;
}

async function connect() {
  const client = new Client({ connectionString: getTestDatabaseUrl() });
  await client.connect();
  return client;
}

// 清空所有資料表（遷移紀錄表除外），讓每個測試檔從乾淨的資料庫開始
async function resetData(client) {
  const { rows } = await client.query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'migrations'`
  );
  if (rows.length === 0) return;

  const tables = rows.map((row) => `"${row.tablename}"`).join(', ');
  await client.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

module.exports = { connect, resetData, withRetry };

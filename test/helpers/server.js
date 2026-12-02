// 在測試用的資料庫上啟動一個真的伺服器（子行程），測試用 HTTP 去打它，等於是黑箱的端對端測試。
// 每個測試檔各自啟動一個，這樣記憶體裡的流量限制（rate limit）不會互相影響
const { spawn } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { ROOT, getTestDatabaseUrl } = require('./env');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

// extraEnv 可以覆寫預設的環境變數。預設值的原則：
// 資料庫指到測試資料庫、圖片存在暫存資料夾、不寄真的信、不呼叫 Unsplash、不碰 S3
async function startServer(extraEnv = {}) {
  const port = await getFreePort();
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'picshare-test-uploads-'));
  const logs = [];

  const env = {
    ...process.env,
    PORT: String(port),
    DATABASE_URL: getTestDatabaseUrl(),
    DATABASE_SSL: 'false',
    JWT_SECRET: 'test-only-jwt-secret',
    JWT_EXPIRES_DAY: '1d',
    FRONTEND_URL: `http://127.0.0.1:${port}`,
    TRUST_PROXY: '0',
    STORAGE_DRIVER: 'local',
    UPLOADS_DIR: uploadsDir,
    S3_BUCKET: '',
    AWS_PROFILE: '',
    UNSPLASH_ACCESS_KEY: '',
    REPORT_NOTIFY_EMAIL: '',
    MAIL_HOST: '127.0.0.1',
    MAIL_PORT: '1',
    MAIL_USER: 'test',
    MAIL_PASS: 'test',
    MAIL_FROM: 'PicShare Test <test@example.test>',
    UPLOAD_REQUESTS_PER_HOUR: '1000',
    UPLOAD_DAILY_LIMIT: '1000',
    UPLOAD_TOTAL_LIMIT: '1000',
    ...extraEnv
  };

  const child = spawn(process.execPath, ['app.js'], { cwd: ROOT, env });
  child.stdout.on('data', (chunk) => logs.push(chunk.toString()));
  child.stderr.on('data', (chunk) => logs.push(chunk.toString()));

  let exited = false;
  child.once('exit', () => {
    exited = true;
  });

  const baseUrl = `http://127.0.0.1:${port}`;

  // 等到 /health 回應才算啟動完成（它會對資料庫跑 SELECT 1）
  const deadline = Date.now() + 30000;
  for (;;) {
    if (exited) throw new Error(`伺服器啟動失敗：\n${logs.join('')}`);
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) break;
    } catch {
      // 還沒開始監聽，繼續等
    }
    if (Date.now() > deadline) {
      child.kill();
      throw new Error(`伺服器 30 秒內沒有啟動：\n${logs.join('')}`);
    }
    await sleep(200);
  }

  return {
    baseUrl,
    port,
    uploadsDir,
    logs: () => logs.join(''),
    // 等到日誌出現某段文字（背景作業，例如寄信失敗只會記日誌），逾時回傳 false
    async waitForLog(text, timeoutMs = 5000) {
      const until = Date.now() + timeoutMs;
      while (Date.now() < until) {
        if (logs.join('').includes(text)) return true;
        await sleep(100);
      }
      return false;
    },
    async stop() {
      if (!exited) {
        child.kill();
        await new Promise((resolve) => {
          if (exited) return resolve();
          child.once('exit', resolve);
          setTimeout(resolve, 3000);
        });
      }
      // 清暫存資料夾是盡力而為：Windows 上檔案還被占用時會 EPERM／EBUSY，留下一個暫存資料夾不算測試失敗
      try {
        fs.rmSync(uploadsDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      } catch {
        // 忽略
      }
    }
  };
}

module.exports = { startServer };

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { QueryFailedError } = require('typeorm');
const { toSafeLog } = require('../../utils/safeLog');

const root = path.join(__dirname, '../..');
const EMAIL = 'fake.person@example.test';
const HASH = '$2b$10$FAKEHASHFAKEHASHFAKEHA';

describe('toSafeLog：寫日誌前整理錯誤', () => {
  it('資料庫錯誤：不印查詢參數與 detail，保留訊息、錯誤碼、SQL 與堆疊', () => {
    const driverError = Object.assign(new Error('duplicate key value violates unique constraint'), {
      code: '23505',
      detail: `Key (email)=(${EMAIL}) already exists.`
    });
    const error = new QueryFailedError(
      'INSERT INTO "users"("name", "email", "password") VALUES ($1, $2, $3)',
      ['小明', EMAIL, HASH],
      driverError
    );

    const out = toSafeLog(error);

    for (const secret of [EMAIL, HASH, '小明']) {
      assert.ok(!out.includes(secret), `日誌不該出現 ${secret}`);
    }
    assert.match(out, /duplicate key value violates unique constraint/);
    assert.match(out, /code: 23505/);
    assert.match(out, /query: INSERT INTO "users"/);
    assert.match(out, /\n\s+at /);
  });

  it('寄信錯誤：訊息裡的 Email 遮掉，收件人清單不印', () => {
    const error = Object.assign(
      new Error(`Can't send mail - all recipients were rejected: 550 <${EMAIL}> rejected`),
      { code: 'EENVELOPE', rejected: [EMAIL], response: `550 <${EMAIL}> rejected` }
    );

    const out = toSafeLog(error);

    assert.ok(!out.includes(EMAIL));
    assert.match(out, /550 <\[email\]> rejected/);
    assert.match(out, /code: EENVELOPE/);
  });

  it('不是 Error 的值也可以處理', () => {
    assert.equal(toSafeLog(`找不到 ${EMAIL}`), '找不到 [email]');
    assert.equal(toSafeLog(undefined), 'undefined');
    assert.equal(toSafeLog(null), 'null');
  });

  it('很長又沒有 @ 的訊息不會讓比對卡住', () => {
    const started = Date.now();
    toSafeLog(new Error('a'.repeat(100000)));
    assert.ok(Date.now() - started < 3000);
  });

  it('後端程式沒有把錯誤物件直接交給 console', () => {
    const files = ['app.js'];
    for (const dir of ['controllers', 'middlewares', 'routes', 'utils']) {
      for (const name of fs.readdirSync(path.join(root, dir), { recursive: true })) {
        if (name.endsWith('.js')) files.push(path.join(dir, name));
      }
    }
    // 最後一個參數是 error、err、xxxError 這類變數本身（沒有包在 toSafeLog 裡）
    const raw = /console\.(?:log|warn|error|info)\((?:[^;]*?,\s*)?(?:err|error|\w+Error)\s*\);/g;

    // 比對規則本身要抓得到常見寫法，不然沒抓到東西不代表沒問題
    for (const sample of ['console.error(err);', "console.error('失敗：', mailError);"]) {
      assert.equal([...sample.matchAll(raw)].length, 1, sample);
    }
    assert.equal([...'console.error(toSafeLog(err));'.matchAll(raw)].length, 0);

    const found = [];
    for (const file of files) {
      const code = fs.readFileSync(path.join(root, file), 'utf8');
      for (const match of code.matchAll(raw)) found.push(`${file}：${match[0]}`);
    }
    assert.deepEqual(found, [], '請改成 toSafeLog(error)');
  });
});

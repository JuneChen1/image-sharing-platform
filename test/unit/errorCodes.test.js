const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { spawnSync } = require('child_process');
const errors = require('../../config/errors');
const appError = require('../../utils/appError');

const ROOT = path.join(__dirname, '..', '..');

describe('錯誤碼', () => {
  it('config/errors.js ↔ 前端中英字典 ↔ 程式碼用到的碼都一致（同 npm run check:errors）', () => {
    const result = spawnSync(process.execPath, ['scripts/checkErrorCodes.js'], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  });

  it('appError：帶出設定檔的狀態碼與訊息，可以覆寫', () => {
    const error = appError('EMAIL_TAKEN');
    assert.equal(error.statusCode, errors.EMAIL_TAKEN.status);
    assert.equal(error.message, errors.EMAIL_TAKEN.message);
    assert.equal(error.errorCode, 'EMAIL_TAKEN');
    assert.equal(error.isOperational, true);

    assert.equal(appError('NOT_FOUND', { status: 410 }).statusCode, 410);
    assert.equal(appError('NOT_FOUND', { message: '自訂' }).message, '自訂');
  });

  it('appError：用到沒定義的錯誤碼會直接丟錯，而不是默默變成 500', () => {
    assert.throws(() => appError('NO_SUCH_CODE'), /未定義的錯誤碼/);
  });
});

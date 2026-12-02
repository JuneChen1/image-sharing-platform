const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { assertSafeTestDatabase } = require('../helpers/env');

// 測試會清空資料表，所以防護本身也要有測試：只能連本機、名稱以 _test 結尾的資料庫
describe('測試資料庫的安全防護', () => {
  it('本機 + _test 結尾 → 通過，回傳資料庫名稱', () => {
    assert.equal(assertSafeTestDatabase('postgres://u:p@localhost:5432/picshare_test'), 'picshare_test');
    assert.equal(assertSafeTestDatabase('postgresql://u:p@127.0.0.1/app_test'), 'app_test');
    assert.equal(assertSafeTestDatabase('postgres://u:p@[::1]:5432/x_test'), 'x_test');
  });

  it('不是本機（例如 RDS）→ 拒絕，而且錯誤訊息不含帳號密碼', () => {
    assert.throws(
      () => assertSafeTestDatabase('postgres://admin:secret-pw@mydb.abc.ap-northeast-1.rds.amazonaws.com:5432/picshare_test'),
      (error) => {
        assert.match(error.message, /只能連到本機/);
        assert.ok(!error.message.includes('secret-pw'));
        return true;
      }
    );
  });

  it('名稱不是以 _test 結尾（例如開發或正式的資料庫）→ 拒絕', () => {
    for (const name of ['postgres', 'picshare', 'picshare_prod', 'test', 'picshare_testing']) {
      assert.throws(() => assertSafeTestDatabase(`postgres://u:p@localhost:5432/${name}`), /_test/, name);
    }
  });

  it('名稱含特殊字元 → 拒絕（建立資料庫時會把名稱放進 SQL）', () => {
    assert.throws(() => assertSafeTestDatabase('postgres://u:p@localhost:5432/a%22%3B%20DROP_test'), /_test/);
  });

  it('連線字串格式不對 → 拒絕', () => {
    assert.throws(() => assertSafeTestDatabase('not a url'), /格式/);
  });
});

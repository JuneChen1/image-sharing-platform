const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { getPasswordVersion, signAuthToken } = require('../../utils/tokenUtils');

describe('utils/tokenUtils', () => {
  let savedSecret;
  let savedExpires;

  beforeEach(() => {
    savedSecret = process.env.JWT_SECRET;
    savedExpires = process.env.JWT_EXPIRES_DAY;
    process.env.JWT_SECRET = 'unit-test-secret';
    process.env.JWT_EXPIRES_DAY = '1h';
  });

  afterEach(() => {
    if (savedSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = savedSecret;
    if (savedExpires === undefined) delete process.env.JWT_EXPIRES_DAY;
    else process.env.JWT_EXPIRES_DAY = savedExpires;
  });

  describe('getPasswordVersion', () => {
    it('回傳 16 碼的十六進位字串', () => {
      assert.match(getPasswordVersion('hash-a'), /^[0-9a-f]{16}$/);
    });

    it('密碼雜湊不同，指紋就不同（改密碼後舊 token 會失效）', () => {
      assert.notEqual(getPasswordVersion('hash-a'), getPasswordVersion('hash-b'));
    });

    it('沒有密碼（null、undefined）時不會出錯，而且指紋固定', () => {
      const fromNull = getPasswordVersion(null);
      assert.match(fromNull, /^[0-9a-f]{16}$/);
      assert.equal(getPasswordVersion(undefined), fromNull);
      assert.equal(getPasswordVersion(''), fromNull);
    });

    it('沒有密碼的指紋，不會跟任何真的密碼雜湊的指紋相同', () => {
      assert.notEqual(getPasswordVersion(null), getPasswordVersion('hash-a'));
    });
  });

  describe('signAuthToken', () => {
    it('有密碼的使用者：token 帶 id、role 與密碼指紋', () => {
      const token = signAuthToken({ id: 'u1', role: 'USER', password: 'hash-a' });
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      assert.equal(decoded.id, 'u1');
      assert.equal(decoded.role, 'USER');
      assert.equal(decoded.pv, getPasswordVersion('hash-a'));
    });

    it('沒有密碼的使用者也能簽發 token，指紋與空密碼一致', () => {
      const token = signAuthToken({ id: 'u2', role: 'USER', password: null });
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      assert.equal(decoded.id, 'u2');
      assert.equal(decoded.pv, getPasswordVersion(null));
    });
  });
});

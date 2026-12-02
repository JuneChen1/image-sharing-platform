const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidString,
  isSafeText,
  isHttpsUrl,
  isValidUUID,
  isValidEmail,
  isValidPassword,
  isPositiveInteger,
  verifyCustomCategories,
  verifyUnsplashImageId
} = require('../../utils/validUtils');

describe('validUtils', () => {
  it('isValidString：只接受有內容的字串', () => {
    assert.equal(isValidString('a'), true);
    assert.equal(isValidString('  a '), true);
    for (const value of ['', '   ', null, undefined, 123, [], {}]) {
      assert.equal(isValidString(value), false, String(value));
    }
  });

  it('isSafeText：限長、不可含 < >、先 trim 再算長度', () => {
    assert.equal(isSafeText('貓', 5), true);
    assert.equal(isSafeText('  abc  ', 3), true);
    assert.equal(isSafeText('abcd', 3), false);
    assert.equal(isSafeText('a<b', 10), false);
    assert.equal(isSafeText('a>b', 10), false);
    assert.equal(isSafeText('   ', 10), false);
    assert.equal(isSafeText(42, 10), false);
  });

  it('isHttpsUrl：只接受 https，不接受帳號密碼，限制長度', () => {
    assert.equal(isHttpsUrl('https://example.com/a?b=1', 2048), true);
    assert.equal(isHttpsUrl('http://example.com', 2048), false);
    assert.equal(isHttpsUrl('javascript:alert(1)', 2048), false);
    assert.equal(isHttpsUrl('data:text/html,hi', 2048), false);
    assert.equal(isHttpsUrl('https://user:pass@example.com', 2048), false);
    assert.equal(isHttpsUrl('not a url', 2048), false);
    assert.equal(isHttpsUrl('https://example.com/' + 'a'.repeat(100), 50), false);
    assert.equal(isHttpsUrl(null, 2048), false);
  });

  it('isValidUUID', () => {
    assert.equal(isValidUUID('123e4567-e89b-42d3-a456-426614174000'), true);
    assert.equal(isValidUUID('123E4567-E89B-42D3-A456-426614174000'), true);
    for (const value of ['abc', '', null, undefined, '123e4567e89b42d3a456426614174000', 5]) {
      assert.equal(isValidUUID(value), false, String(value));
    }
  });

  it('isValidEmail', () => {
    assert.equal(isValidEmail('a@example.com'), true);
    assert.equal(isValidEmail('a.b+c@sub.example.co'), true);
    for (const value of ['a@b', 'a@', '@example.com', 'a b@example.com', '', null, 'a@example.com'.padStart(120, 'x')]) {
      assert.equal(isValidEmail(value), false, String(value));
    }
  });

  it('isValidPassword：至少 8 字、要有英文與數字、不超過 72 bytes', () => {
    assert.equal(isValidPassword('Abcdef12'), true);
    assert.equal(isValidPassword('abcdefgh'), false); // 沒有數字
    assert.equal(isValidPassword('12345678'), false); // 沒有英文
    assert.equal(isValidPassword('Abc1'), false); // 太短
    assert.equal(isValidPassword('a1'.repeat(36)), true); // 72 bytes
    assert.equal(isValidPassword('a1'.repeat(37)), false); // 74 bytes
    assert.equal(isValidPassword(`密碼${'a1'.repeat(30)}`), true);
    assert.equal(isValidPassword(`${'密'.repeat(24)}a1`), false); // 只有 26 個字，但是 74 bytes
    assert.equal(isValidPassword(null), false);
  });

  it('isPositiveInteger', () => {
    assert.equal(isPositiveInteger(1), true);
    for (const value of [0, -1, 1.5, NaN, Infinity, '1', null]) {
      assert.equal(isPositiveInteger(value), false, String(value));
    }
  });

  it('verifyCustomCategories：陣列、1～10 個、每個都是安全文字', () => {
    assert.equal(verifyCustomCategories(['cat']), true);
    assert.equal(verifyCustomCategories(Array.from({ length: 10 }, (_, i) => `c${i}`)), true);
    assert.equal(verifyCustomCategories(Array.from({ length: 11 }, (_, i) => `c${i}`)), false);
    assert.equal(verifyCustomCategories([]), false);
    assert.equal(verifyCustomCategories('cat'), false);
    assert.equal(verifyCustomCategories(['a<b']), false);
    assert.equal(verifyCustomCategories(['x'.repeat(101)]), false);
    assert.equal(verifyCustomCategories([123]), false);
  });

  it('verifyUnsplashImageId', () => {
    assert.equal(verifyUnsplashImageId('abcDEF_12-3'), true);
    assert.equal(verifyUnsplashImageId('abc'), false);
    assert.equal(verifyUnsplashImageId('a'.repeat(21)), false);
    assert.equal(verifyUnsplashImageId('abc def ghi'), false);
  });
});

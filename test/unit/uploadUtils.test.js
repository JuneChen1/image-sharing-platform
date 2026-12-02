const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  parseUploadFields,
  parseCategories,
  parseOriginUrl,
  parseNote
} = require('../../utils/uploadUtils');

// 驗證失敗會丟 appError，檢查它的錯誤碼
const throwsCode = (fn, code) =>
  assert.throws(fn, (error) => {
    assert.equal(error.errorCode, code);
    return true;
  });

describe('uploadUtils.parseCategories', () => {
  it('trim、不分大小寫去重（保留第一次出現的寫法）', () => {
    assert.deepEqual(parseCategories(['  Cat ', 'cat', 'DOG']), ['Cat', 'DOG']);
  });

  it('multipart 只送一個時是字串，也要能處理', () => {
    assert.deepEqual(parseCategories('cat'), ['cat']);
  });

  it('不合格：沒有、空白、超過 10 個（去重後）、含 < >、太長、不是字串', () => {
    throwsCode(() => parseCategories(undefined), 'INVALID_CATEGORIES');
    throwsCode(() => parseCategories([]), 'INVALID_CATEGORIES');
    throwsCode(() => parseCategories(['   ']), 'INVALID_CATEGORIES');
    throwsCode(() => parseCategories(Array.from({ length: 11 }, (_, i) => `c${i}`)), 'INVALID_CATEGORIES');
    throwsCode(() => parseCategories(['<b>']), 'INVALID_CATEGORIES');
    throwsCode(() => parseCategories(['x'.repeat(101)]), 'INVALID_CATEGORIES');
    throwsCode(() => parseCategories([1]), 'INVALID_CATEGORIES');
  });

  it('大小寫不同的重複不會算成不同的分類（所以 11 個裡有重複可以過）', () => {
    const names = [...Array.from({ length: 9 }, (_, i) => `c${i}`), 'Z', 'z'];
    assert.equal(parseCategories(names).length, 10);
  });
});

describe('uploadUtils.parseNote', () => {
  it('沒填、空白、null 都是 null；有填就 trim', () => {
    assert.equal(parseNote(undefined), null);
    assert.equal(parseNote(''), null);
    assert.equal(parseNote('   '), null);
    assert.equal(parseNote('  備註  '), '備註');
  });

  it('不合格：超過 500 字、含 < >、不是字串', () => {
    assert.equal(parseNote('字'.repeat(500)).length, 500);
    throwsCode(() => parseNote('字'.repeat(501)), 'INVALID_NOTE');
    throwsCode(() => parseNote('<script>'), 'INVALID_NOTE');
    throwsCode(() => parseNote(123), 'INVALID_NOTE');
    throwsCode(() => parseNote(null), 'INVALID_NOTE');
  });
});

describe('uploadUtils.parseOriginUrl', () => {
  it('原創：連結選填，沒填是 null', () => {
    assert.equal(parseOriginUrl(undefined, true), null);
    assert.equal(parseOriginUrl('  ', true), null);
    assert.equal(parseOriginUrl(' https://example.com/me ', true), 'https://example.com/me');
  });

  it('非原創：連結必填', () => {
    throwsCode(() => parseOriginUrl(undefined, false), 'ORIGIN_URL_REQUIRED');
    throwsCode(() => parseOriginUrl('', false), 'ORIGIN_URL_REQUIRED');
    assert.equal(parseOriginUrl('https://example.com/src', false), 'https://example.com/src');
  });

  it('有填就要是合格的 https 網址', () => {
    for (const bad of ['http://example.com', 'javascript:alert(1)', 'https://u:p@example.com', 'abc']) {
      throwsCode(() => parseOriginUrl(bad, true), 'INVALID_ORIGIN_URL');
    }
    throwsCode(() => parseOriginUrl(123, true), 'INVALID_FIELDS');
  });
});

describe('uploadUtils.parseUploadFields', () => {
  it('整理出完整的欄位', () => {
    const fields = parseUploadFields({
      customCategories: ['Cat', 'cat', 'Dog'],
      isOriginal: 'false',
      originUrl: 'https://example.com/s',
      note: ' hi '
    });
    assert.deepEqual(fields, {
      customCategories: ['Cat', 'Dog'],
      isOriginal: false,
      originUrl: 'https://example.com/s',
      note: 'hi'
    });
  });

  it('isOriginal 只接受 "true" 或 "false"', () => {
    for (const value of [true, 'yes', '1', undefined, '']) {
      throwsCode(() => parseUploadFields({ customCategories: ['a'], isOriginal: value }), 'INVALID_FIELDS');
    }
  });
});

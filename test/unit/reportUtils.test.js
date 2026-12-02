const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parseReportFields } = require('../../utils/reportUtils');

const throwsCode = (fn, code) =>
  assert.throws(fn, (error) => {
    assert.equal(error.errorCode, code);
    return true;
  });

describe('reportUtils.parseReportFields', () => {
  it('三種原因都接受，說明沒填是 null', () => {
    for (const reason of ['copyright', 'inappropriate', 'other']) {
      assert.deepEqual(parseReportFields({ reason }), { reason, detail: null });
    }
  });

  it('說明會 trim；空白或 null 當作沒填', () => {
    assert.equal(parseReportFields({ reason: 'other', detail: '  這是說明  ' }).detail, '這是說明');
    assert.equal(parseReportFields({ reason: 'other', detail: '   ' }).detail, null);
    assert.equal(parseReportFields({ reason: 'other', detail: null }).detail, null);
  });

  it('原因不在清單內（含陣列、物件、沒填）→ INVALID_REPORT_REASON', () => {
    for (const reason of ['spam', '', undefined, null, ['copyright'], { a: 1 }, 1]) {
      throwsCode(() => parseReportFields({ reason }), 'INVALID_REPORT_REASON');
    }
  });

  it('說明不合格（超過 500 字、含 < >、不是字串）→ INVALID_REPORT_DETAIL', () => {
    assert.equal(parseReportFields({ reason: 'other', detail: '字'.repeat(500) }).detail.length, 500);
    throwsCode(() => parseReportFields({ reason: 'other', detail: '字'.repeat(501) }), 'INVALID_REPORT_DETAIL');
    throwsCode(() => parseReportFields({ reason: 'other', detail: '<img src=x>' }), 'INVALID_REPORT_DETAIL');
    throwsCode(() => parseReportFields({ reason: 'other', detail: 123 }), 'INVALID_REPORT_DETAIL');
  });
});

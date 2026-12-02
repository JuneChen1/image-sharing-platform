const appError = require('./appError');
const { isSafeText } = require('./validUtils');
const { reportReasons, reportDetailMaxLength } = require('../config/constants');

// 原因：只接受固定清單裡的字串（陣列、物件等其他型別 includes 都會是 false）
function parseReason(value) {
  if (!reportReasons.includes(value)) throw appError('INVALID_REPORT_REASON');
  return value;
}

// 說明：選填，沒填或空字串當作沒有說明（存成 NULL）；有填就比照備註，限長且不可含 < >
function parseDetail(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw appError('INVALID_REPORT_DETAIL');

  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (!isSafeText(trimmed, reportDetailMaxLength)) {
    throw appError('INVALID_REPORT_DETAIL');
  }
  return trimmed;
}

// 驗證並整理舉報表單（req.body）；任何一項不合格就丟 appError
function parseReportFields(body) {
  return {
    reason: parseReason(body.reason),
    detail: parseDetail(body.detail)
  };
}

module.exports = { parseReportFields };

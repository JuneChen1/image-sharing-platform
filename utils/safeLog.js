// 寫進日誌前整理錯誤。不能直接 console.error(error)：
// 資料庫錯誤帶有查詢參數（姓名、Email、密碼雜湊），寄信錯誤帶有收件人

// 長度有上限，避免很長又沒有 @ 的字串讓比對變得很慢
const EMAIL_PATTERN =
  /[^\s<>()"',:;=]{1,64}@[^\s<>()"',:;=]{1,255}\.[A-Za-z]{2,}/g;

const maskEmails = (text) => text.replace(EMAIL_PATTERN, '[email]');

// 只留除錯需要的欄位（白名單），其他屬性一律不印：套件之後多帶了新屬性也不會跟著漏出去
function toSafeLog(error) {
  if (!(error instanceof Error)) return maskEmails(String(error));

  const lines = [error.stack || `${error.name}: ${error.message}`];
  if (error.code) lines.push(`code: ${error.code}`);
  // SQL 本身只有 $1、$2 這些佔位符，沒有實際的值
  if (error.query) lines.push(`query: ${error.query}`);

  return maskEmails(lines.join('\n'));
}

module.exports = { toSafeLog };

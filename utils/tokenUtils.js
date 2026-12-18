const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// 密碼指紋（password version）：用 JWT_SECRET 對目前的密碼雜湊做 HMAC，取前 16 碼。
// 改密碼或重設密碼後雜湊會變，指紋跟著變，所以舊的登入 token 會全部失效；
// 只用第三方登入（如 Google）註冊的使用者沒有密碼（NULL），固定用空字串計算，
function getPasswordVersion(passwordHash) {
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(passwordHash ?? '')
    .digest('hex')
    .slice(0, 16);
}

function signAuthToken({ id, role, password }) {
  return jwt.sign(
    { id, role, pv: getPasswordVersion(password) },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_DAY }
  );
}

// 刪除帳號的確認連結（寄到使用者信箱）：沒有密碼的帳號沒辦法用密碼確認，改成證明「能收這個信箱的信」。
// 簽章密鑰和登入、重設密碼的都不同（用途不同的 token 不能互相拿來用），15 分鐘內有效
const DELETE_ACCOUNT_PURPOSE = 'delete-account';

function getDeleteAccountSecret() {
  return crypto
    .createHash('sha256')
    .update(`${process.env.JWT_SECRET}:${DELETE_ACCOUNT_PURPOSE}`)
    .digest('hex');
}

function signDeleteAccountToken(userId) {
  return jwt.sign(
    { id: userId, purpose: DELETE_ACCOUNT_PURPOSE },
    getDeleteAccountSecret(),
    { expiresIn: '15m' }
  );
}

// token 必須有效、沒過期，而且是「這個使用者」的刪除確認（不能拿別人的連結刪自己的帳號）
function isValidDeleteAccountToken(token, userId) {
  if (typeof token !== 'string') return false;

  try {
    const decoded = jwt.verify(token, getDeleteAccountSecret());
    return decoded.purpose === DELETE_ACCOUNT_PURPOSE && decoded.id === userId;
  } catch {
    return false;
  }
}

module.exports = {
  getPasswordVersion,
  signAuthToken,
  signDeleteAccountToken,
  isValidDeleteAccountToken
};

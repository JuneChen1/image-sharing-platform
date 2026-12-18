const { rateLimit } = require('express-rate-limit');
const errors = require('../config/errors');
const errorBody = require('../utils/errorBody');
const { uploadRequestsPerHourDefault } = require('../config/constants');
const { getPositiveIntEnv } = require('../utils/env');

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ipv6Subnet: 56,
  statusCode: errors.TOO_MANY_REQUESTS.status,
  message: errorBody('TOO_MANY_REQUESTS')
});

const shareLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ipv6Subnet: 56,
  statusCode: errors.TOO_MANY_REQUESTS.status,
  message: errorBody('TOO_MANY_REQUESTS')
});

// 上傳圖片：每個使用者每小時的請求次數（含失敗的），保護伺服器的 CPU 與記憶體（sharp 處理圖片很吃資源）。
// 和「每天最多幾張」是兩回事：那個在控制器裡查資料庫。放在 isAuth 之後，所以用使用者 id 計數
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: getPositiveIntEnv(
    'UPLOAD_REQUESTS_PER_HOUR',
    uploadRequestsPerHourDefault
  ),
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  statusCode: errors.TOO_MANY_REQUESTS.status,
  message: errorBody('TOO_MANY_REQUESTS')
});

// 舉報：每個使用者每小時最多 10 次（含失敗的），避免用舉報洗版或洗管理者的信箱。
// 放在 isAuth 之後，所以用使用者 id 計數
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  statusCode: errors.TOO_MANY_REQUESTS.status,
  message: errorBody('TOO_MANY_REQUESTS')
});

// 編輯分享的照片（改分類）：每個使用者每小時最多 30 次（含失敗的），每次都會寫資料庫。
// 放在 isAuth 之後，所以用使用者 id 計數
const editLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  statusCode: errors.TOO_MANY_REQUESTS.status,
  message: errorBody('TOO_MANY_REQUESTS')
});

// 帳號相關的限流依用途拆開，避免登入、註冊、改密碼共用同一個計數器
function createAuthLimiter({
  windowMs,
  limit,
  skipSuccessfulRequests = false
}) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ipv6Subnet: 56,
    statusCode: errors.TOO_MANY_ATTEMPTS.status,
    message: errorBody('TOO_MANY_ATTEMPTS')
  });
}

const loginLimiter = createAuthLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true
});

const registerLimiter = createAuthLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 10
});

const passwordResetLimiter = createAuthLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5
});

// 寄刪除帳號確認信：每個 IP 每小時最多 5 封（含失敗的），避免被拿來洗使用者的信箱或寄信額度
const deleteRequestLimiter = createAuthLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5
});

const accountLimiter = createAuthLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true
});

// Google 登入是整頁跳轉，被限流時回 JSON 會讓使用者看到一頁原始文字，所以改成轉回登入頁並帶錯誤碼。
// 開始與回呼兩條路由共用這個計數器（一次登入各算一次）。
// 上限可以用 GOOGLE_AUTH_REQUESTS_PER_15_MIN 調整（測試要連續登入很多次時用），預設 20
const googleAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: getPositiveIntEnv('GOOGLE_AUTH_REQUESTS_PER_15_MIN', 20),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ipv6Subnet: 56,
  handler: (req, res) => {
    res.redirect('/auth.html?google_error=TOO_MANY_ATTEMPTS');
  }
});

module.exports = {
  globalLimiter,
  shareLimiter,
  uploadLimiter,
  reportLimiter,
  editLimiter,
  loginLimiter,
  registerLimiter,
  passwordResetLimiter,
  accountLimiter,
  deleteRequestLimiter,
  googleAuthLimiter
};

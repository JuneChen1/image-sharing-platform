const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const { nameMaxLength } = require('../config/constants');

// Google 登入（OAuth 2.0 授權碼流程，伺服器端轉址）用到的工具。
// 流程：/auth/google 產生 state 放進短效 Cookie 並轉址到 Google →
// Google 登入後帶著 code 與 state 轉回 /auth/google/callback → 比對 state、用 code 換 ID token、驗證 ID token

const GOOGLE_PROVIDER = 'google';
const STATE_COOKIE = 'picshare_google_state';
// Cookie 只在 Google 登入的這兩條路由會被帶上
const STATE_COOKIE_PATH = '/api/v1/auth/google';
const STATE_MAX_AGE_MS = 10 * 60 * 1000;
const CALLBACK_PATH = '/api/v1/auth/google/callback';

function getFrontendOrigin() {
  try {
    return new URL(process.env.FRONTEND_URL).origin;
  } catch {
    return null;
  }
}

// 要有 Client ID、Client Secret 和 FRONTEND_URL（用來組回呼網址）才啟用
function isGoogleAuthEnabled() {
  return Boolean(
    process.env.GOOGLE_AUTH_CLIENT_ID &&
      process.env.GOOGLE_AUTH_CLIENT_SECRET &&
      getFrontendOrigin()
  );
}

// 必須和 Google Cloud Console 用戶端的「已授權的重新導向 URI」一字不差
function getRedirectUri() {
  return `${getFrontendOrigin()}${CALLBACK_PATH}`;
}

function createClient() {
  return new OAuth2Client({
    clientId: process.env.GOOGLE_AUTH_CLIENT_ID,
    clientSecret: process.env.GOOGLE_AUTH_CLIENT_SECRET,
    redirectUri: getRedirectUri()
  });
}

function generateState() {
  return crypto.randomBytes(32).toString('base64url');
}

function getStateCookieOptions() {
  return {
    httpOnly: true,
    // Lax：Google 轉回我們時是「從別的網站過來的頁面跳轉」，Strict 的 Cookie 這時不會被帶上
    sameSite: 'lax',
    secure: getFrontendOrigin()?.startsWith('https:') ?? false,
    path: STATE_COOKIE_PATH
  };
}

function buildAuthUrl(state) {
  return createClient().generateAuthUrl({
    scope: ['openid', 'email', 'profile'],
    state,
    // 每次都讓使用者選要用哪個 Google 帳號，不要默默用瀏覽器目前登入的那個
    prompt: 'select_account'
  });
}

// 用授權碼向 Google 換 ID token 並驗證（簽章、發行者、有效期限、受眾必須是我們的 Client ID），
// 回傳 ID token 裡的資料（sub、email、email_verified、name）；任何一步失敗都會丟錯
async function fetchProfileFromCode(code) {
  const client = createClient();
  const { tokens } = await client.getToken(code);
  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: process.env.GOOGLE_AUTH_CLIENT_ID
  });
  return ticket.getPayload();
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (typeof header !== 'string') return null;

  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      return part.slice(index + 1).trim();
    }
  }
  return null;
}

function isSameState(expected, actual) {
  if (typeof expected !== 'string' || typeof actual !== 'string') return false;

  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// 從 Google 的資料決定網站上的暱稱：拿掉 < >（網站不允許）與控制字元，
// 超過長度上限就截短（不切斷表情符號等），沒有名字就用 Email @ 前面的部分
function buildDisplayName(profile, email) {
  const clean = (text) =>
    String(text ?? '')
      .replace(/[<>\u0000-\u001f\u007f]/g, '')
      .trim();

  const candidate = clean(profile.name) || clean(email.split('@')[0]);

  let result = '';
  for (const char of candidate) {
    if (result.length + char.length > nameMaxLength) break;
    result += char;
  }
  return result.trim();
}

module.exports = {
  GOOGLE_PROVIDER,
  STATE_COOKIE,
  STATE_COOKIE_PATH,
  STATE_MAX_AGE_MS,
  isGoogleAuthEnabled,
  getRedirectUri,
  generateState,
  getStateCookieOptions,
  buildAuthUrl,
  fetchProfileFromCode,
  readCookie,
  isSameState,
  buildDisplayName
};

const errors = require('../config/errors');
const { emailMaxLength } = require('../config/constants');
const { isValidEmail } = require('../utils/validUtils');
const { toSafeLog } = require('../utils/safeLog');
const { dataSource } = require('../db/data-source');
const { signAuthToken } = require('../utils/tokenUtils');
const googleAuth = require('../utils/googleAuth');

// Google 登入是整頁跳轉，不是 fetch：成功或失敗都轉回登入頁，不回 JSON。
// 成功：token 與暱稱放在網址 # 後面（瀏覽器不會把 # 後面的內容送給伺服器，也不會進日誌）；
// 失敗：錯誤碼放在 ?google_error=，前端依 i18n 字典顯示。頁面怎麼處理這兩種參數是前端的事
const LOGIN_PAGE = '/auth.html';

function redirectWithError(res, code) {
  if (!errors[code]) throw new Error(`未定義的錯誤碼：${code}`);
  res.redirect(`${LOGIN_PAGE}?google_error=${code}`);
}

function redirectWithToken(res, user) {
  const token = signAuthToken(user);
  res.redirect(
    `${LOGIN_PAGE}#google_token=${encodeURIComponent(token)}&google_name=${encodeURIComponent(user.name)}`
  );
}

// 給前端決定要不要顯示「用 Google 登入」按鈕
const getProviders = (req, res) => {
  res.status(200).json({
    status: 'success',
    data: { google: googleAuth.isGoogleAuthEnabled() }
  });
};

const startGoogleLogin = (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!googleAuth.isGoogleAuthEnabled())
    return redirectWithError(res, 'GOOGLE_LOGIN_DISABLED');

  const state = googleAuth.generateState();
  res.cookie(googleAuth.STATE_COOKIE, state, {
    ...googleAuth.getStateCookieOptions(),
    maxAge: googleAuth.STATE_MAX_AGE_MS
  });
  res.redirect(googleAuth.buildAuthUrl(state));
};

// 找到這個 Google 帳號對應的使用者；沒有就回傳 null
async function findUserByGoogleSub(sub) {
  const identity = await dataSource.getRepository('UserIdentities').findOne({
    where: { provider: googleAuth.GOOGLE_PROVIDER, provider_user_id: sub },
    relations: { user: true }
  });
  return identity ? identity.user : null;
}

// 第一次用 Google 登入：同時建立使用者與身分紀錄，放在同一個交易裡，不會只建到一半
async function createGoogleUser({ sub, email, name }) {
  return dataSource.transaction(async (manager) => {
    const user = await manager.getRepository('Users').save({
      name,
      email,
      signup_method: 'google',
      role: 'USER'
    });
    await manager.getRepository('UserIdentities').save({
      provider: googleAuth.GOOGLE_PROVIDER,
      provider_user_id: sub,
      user: { id: user.id }
    });
    return user;
  });
}

const googleCallback = async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!googleAuth.isGoogleAuthEnabled())
    return redirectWithError(res, 'GOOGLE_LOGIN_DISABLED');

  // state 只能用一次：不論後面成功或失敗，先把 Cookie 清掉
  const savedState = googleAuth.readCookie(req, googleAuth.STATE_COOKIE);
  res.clearCookie(googleAuth.STATE_COOKIE, googleAuth.getStateCookieOptions());

  const { code, state, error: oauthError } = req.query;

  if (typeof oauthError === 'string')
    return redirectWithError(
      res,
      oauthError === 'access_denied'
        ? 'GOOGLE_LOGIN_CANCELLED'
        : 'GOOGLE_LOGIN_FAILED'
    );

  if (typeof code !== 'string' || !googleAuth.isSameState(savedState, state))
    return redirectWithError(res, 'GOOGLE_LOGIN_FAILED');

  try {
    let profile;
    try {
      profile = await googleAuth.fetchProfileFromCode(code);
    } catch (googleError) {
      console.error('Google 登入驗證失敗：', toSafeLog(googleError));
      return redirectWithError(res, 'GOOGLE_LOGIN_FAILED');
    }

    if (!profile || typeof profile.sub !== 'string' || !profile.sub)
      return redirectWithError(res, 'GOOGLE_LOGIN_FAILED');

    // Google 自己沒驗證過的 Email 不能信：否則有人可以用別人的 Email 建帳號
    if (profile.email_verified !== true)
      return redirectWithError(res, 'GOOGLE_EMAIL_NOT_VERIFIED');

    const email =
      typeof profile.email === 'string'
        ? profile.email.trim().toLowerCase()
        : '';
    if (!isValidEmail(email) || email.length > emailMaxLength)
      return redirectWithError(res, 'GOOGLE_LOGIN_FAILED');

    let user = await findUserByGoogleSub(profile.sub);

    if (!user) {
      // 第一版不自動合併：這個 Email 已經有人用密碼註冊，就請對方改用密碼登入。
      // 這裡不會洩漏「某 Email 有沒有註冊」給第三者，因為走到這一步代表來的人已經用 Google 證明他擁有這個 Email
      const existing = await dataSource
        .getRepository('Users')
        .findOneBy({ email });
      if (existing) return redirectWithError(res, 'GOOGLE_EMAIL_EXISTS');

      try {
        user = await createGoogleUser({
          sub: profile.sub,
          email,
          name: googleAuth.buildDisplayName(profile, email)
        });
      } catch (createError) {
        if (createError.code !== '23505') throw createError;

        // 同時有兩個請求在建立：Email 撞到別人，或同一個 Google 帳號被另一個請求先建好了
        user = await findUserByGoogleSub(profile.sub);
        if (!user) return redirectWithError(res, 'GOOGLE_EMAIL_EXISTS');
      }
    }

    if (user.is_banned) return redirectWithError(res, 'ACCOUNT_BANNED');

    redirectWithToken(res, user);
  } catch (error) {
    next(error);
  }
};

module.exports = { getProviders, startGoogleLogin, googleCallback };

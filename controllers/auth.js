const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const {
  isValidString,
  isSafeText,
  isValidEmail,
  isValidPassword
} = require('../utils/validUtils');
const { nameMaxLength } = require('../config/constants');
const appError = require('../utils/appError');
const { toSafeLog } = require('../utils/safeLog');
const { dataSource } = require('../db/data-source');
const { sendResetPasswordEmail, pickMailLang } = require('../utils/mailer');
const { signAuthToken } = require('../utils/tokenUtils');

function getResetPasswordSecret() {
  return (
    process.env.RESET_PASSWORD_SECRET ||
    crypto
      .createHash('sha256')
      .update(`${process.env.JWT_SECRET}:reset-password`)
      .digest('hex')
  );
}

const register = async (req, res, next) => {
  try {
    const { name, email, password, confirm_password } = req.body;
    if (
      !isSafeText(name, nameMaxLength) ||
      !isValidEmail(email) ||
      !isValidPassword(password) ||
      !isValidPassword(confirm_password)
    )
      return next(appError('INVALID_FIELDS'));

    if (password !== confirm_password)
      return next(appError('PASSWORD_MISMATCH'));

    const userRepo = dataSource.getRepository('Users');
    const existing = await userRepo.findOneBy({
      email: email.trim().toLowerCase()
    });
    if (existing) return next(appError('EMAIL_TAKEN'));

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await userRepo.save({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      role: 'USER'
    });

    res.status(200).json({
      status: 'success',
      data: {
        user: {
          id: user.id,
          name: user.name
        }
      }
    });
  } catch (error) {
    if (error.code === '23505') return next(appError('EMAIL_TAKEN'));

    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!isValidEmail(email) || !isValidString(password))
      return next(appError('INVALID_FIELDS'));

    const userRepo = dataSource.getRepository('Users');
    const user = await userRepo.findOneBy({
      email: email.trim().toLowerCase()
    });
    // 只用 Google 註冊的帳號沒有密碼：和「使用者不存在」回一樣的錯誤，不透露這個 Email 的註冊方式
    if (!user || !user.password) return next(appError('INVALID_CREDENTIALS'));

    const isMach = await bcrypt.compare(password, user.password);
    if (!isMach) return next(appError('INVALID_CREDENTIALS'));

    if (user.is_banned) return next(appError('ACCOUNT_BANNED'));

    const token = signAuthToken(user);

    res.status(200).json({
      status: 'success',
      data: {
        token,
        user: {
          name: user.name
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const logout = (req, res) => {
  res.status(200).json({
    status: 'success',
    message: '登出成功'
  });
};

const forgotPassword = async (req, res, next) => {
  const { email } = req.body;
  if (!isValidEmail(email)) return next(appError('INVALID_FIELDS'));
  try {
    const userRepo = dataSource.getRepository('Users');
    const user = await userRepo.findOneBy({
      email: email.trim().toLowerCase()
    });

    // 只用 Google 註冊的帳號沒有密碼，不能用「忘記密碼」替自己加上密碼（第一版 Google 帳號只用 Google 登入）；
    // 回應和一般情況一模一樣，不透露這個 Email 的註冊方式
    if (user && user.password) {
      const resetToken = jwt.sign(
        { id: user.id, purpose: 'reset-password' },
        getResetPasswordSecret(),
        { expiresIn: process.env.RESET_PASSWORD_EXPIRES || '15m' }
      );
      const resetUrl = `${process.env.FRONTEND_URL}/reset-password.html?token=${resetToken}`;

      try {
        await sendResetPasswordEmail(user.email, resetUrl, pickMailLang(req));
      } catch (mailError) {
        console.error('寄送重設密碼信件失敗：', toSafeLog(mailError));
      }
    }

    res.status(200).json({
      status: 'success',
      message: '若此 Email 已註冊，重設密碼信件已發送至您的信箱，請前往收信。'
    });
  } catch (error) {
    next(error);
  }
};

const resetPassword = async (req, res, next) => {
  const { token, new_password, confirm_password } = req.body;
  if (
    !isValidString(token) ||
    !isValidPassword(new_password) ||
    !isValidPassword(confirm_password)
  )
    return next(appError('INVALID_FIELDS'));

  if (new_password !== confirm_password)
    return next(appError('PASSWORD_MISMATCH'));

  let decoded;
  try {
    decoded = jwt.verify(token, getResetPasswordSecret());
  } catch (error) {
    return next(appError('RESET_LINK_INVALID'));
  }

  try {
    if (decoded.purpose !== 'reset-password')
      return next(appError('RESET_LINK_INVALID'));

    const userRepo = dataSource.getRepository('Users');
    const user = await userRepo.findOneBy({ id: decoded.id });
    if (!user || !user.password) return next(appError('RESET_LINK_INVALID'));

    const updatedAtSeconds = Math.floor(
      new Date(user.updated_at).getTime() / 1000
    );
    if (decoded.iat <= updatedAtSeconds)
      return next(appError('RESET_LINK_INVALID'));

    const hashedPassword = await bcrypt.hash(new_password, 10);
    await userRepo.save({ ...user, password: hashedPassword });

    res.status(200).json({
      status: 'success',
      message: '密碼重設成功，請重新登入'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  logout,
  forgotPassword,
  resetPassword
};

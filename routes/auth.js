const express = require('express');
const authController = require('../controllers/auth');
const googleAuthController = require('../controllers/googleAuth');
const {
  loginLimiter,
  registerLimiter,
  passwordResetLimiter,
  googleAuthLimiter
} = require('../middlewares/limiter');
const router = express.Router();

// 前端用來決定要不要顯示第三方登入的按鈕
router.get('/providers', googleAuthController.getProviders);
router.get('/google', googleAuthLimiter, googleAuthController.startGoogleLogin);
router.get(
  '/google/callback',
  googleAuthLimiter,
  googleAuthController.googleCallback
);

router.post('/register', registerLimiter, authController.register);
router.post('/login', loginLimiter, authController.login);
router.post('/logout', authController.logout);
router.post(
  '/forgot-password',
  passwordResetLimiter,
  authController.forgotPassword
);
router.post(
  '/reset-password',
  passwordResetLimiter,
  authController.resetPassword
);

module.exports = router;

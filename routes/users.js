const express = require('express');
const userController = require('../controllers/users');
const isAuth = require('../middlewares/isAuth');
const optionalAuth = require('../middlewares/optionalAuth');
const {
  accountLimiter,
  deleteRequestLimiter
} = require('../middlewares/limiter');
const router = express.Router();

router.get('/:userId/shared-photos', optionalAuth, userController.getPhotos);

router.use(isAuth);

router.get('/me', userController.getMe);
router.patch('/me/password', accountLimiter, userController.updatePassword);
router.post(
  '/me/delete-request',
  deleteRequestLimiter,
  userController.requestDeleteAccount
);
router.delete('/me', accountLimiter, userController.deleteMe);
router.patch('/me', userController.updateMe);

module.exports = router;

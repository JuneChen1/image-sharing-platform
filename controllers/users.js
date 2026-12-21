const bcrypt = require('bcrypt');
const { In } = require('typeorm');
const {
  isSafeText,
  isValidString,
  isValidPassword,
  isValidUUID,
  isPositiveInteger
} = require('../utils/validUtils');
const { nameMaxLength } = require('../config/constants');
const appError = require('../utils/appError');
const {
  signAuthToken,
  signDeleteAccountToken,
  isValidDeleteAccountToken
} = require('../utils/tokenUtils');
const { sendDeleteAccountEmail, pickMailLang } = require('../utils/mailer');
const { toSafeLog } = require('../utils/safeLog');
const {
  attachCategories,
  attachFavoritesCount,
  attachIsCollected
} = require('../utils/sharedPhotosUtils');
const storage = require('../utils/storage');
const { dataSource } = require('../db/data-source');

const userController = {
  getMe(req, res, next) {
    try {
      const { id, name, email, role, password } = req.user;

      res.status(200).json({
        status: 'success',
        data: {
          // has_password：前端用來判斷能不能修改密碼、刪除帳號要用什麼確認（只回布林值，不回雜湊）
          user: { id, name, email, role, has_password: Boolean(password) }
        }
      });
    } catch (error) {
      next(error);
    }
  },

  async updateMe(req, res, next) {
    try {
      const { name, email } = req.body;

      if (email !== undefined) return next(appError('EMAIL_IMMUTABLE'));

      if (name === undefined) return next(appError('NOTHING_TO_UPDATE'));

      if (!isSafeText(name, nameMaxLength))
        return next(appError('INVALID_FIELDS'));

      const userRepo = dataSource.getRepository('Users');
      const updateUser = await userRepo.save({
        ...req.user,
        name: name.trim()
      });

      res.status(200).json({
        status: 'success',
        data: {
          user: {
            id: updateUser.id,
            name: updateUser.name,
            email: updateUser.email
          }
        }
      });
    } catch (error) {
      next(error);
    }
  },

  async updatePassword(req, res, next) {
    try {
      // 只用 Google 註冊的帳號沒有密碼，沒有「舊密碼」可以比對
      if (!req.user.password) return next(appError('PASSWORD_NOT_SET'));

      const { old_password, new_password, confirm_password } = req.body;

      if (
        !isValidPassword(old_password) ||
        !isValidPassword(new_password) ||
        !isValidPassword(confirm_password)
      )
        return next(appError('INVALID_FIELDS'));

      if (new_password !== confirm_password)
        return next(appError('PASSWORD_MISMATCH'));

      const isMatch = await bcrypt.compare(old_password, req.user.password);
      if (!isMatch) return next(appError('OLD_PASSWORD_WRONG'));

      if (old_password === new_password)
        return next(appError('NEW_PASSWORD_SAME_AS_OLD'));

      const hashedPassword = await bcrypt.hash(new_password, 10);
      const userRepo = dataSource.getRepository('Users');
      await userRepo.save({ ...req.user, password: hashedPassword });

      const token = signAuthToken({ ...req.user, password: hashedPassword });

      res.status(200).json({
        status: 'success',
        message: '密碼更新成功',
        data: { token }
      });
    } catch (error) {
      next(error);
    }
  },
  // 第三方登入方式要刪除帳號：寄一封確認信到信箱，點信裡的連結並按「確認刪除」才會真的刪。
  // 這一步只寄信，不刪任何東西。連結用 # 帶 token（瀏覽器不會把 # 後面的內容送給伺服器，也不會進日誌）
  async requestDeleteAccount(req, res, next) {
    try {
      if (req.user.role === 'ADMIN')
        return next(appError('CANNOT_DELETE_ADMIN'));

      // 有密碼的帳號用密碼確認，不需要寄信
      if (req.user.password) return next(appError('DELETE_REQUIRES_PASSWORD'));

      // 連結要靠 FRONTEND_URL 組出來；沒設定就沒辦法寄出有用的信
      if (!process.env.FRONTEND_URL) {
        console.error('寄送刪除帳號確認信失敗：FRONTEND_URL 未設定');
        return next(appError('MAIL_SEND_FAILED'));
      }

      const baseUrl = process.env.FRONTEND_URL.replace(/\/+$/, '');
      const token = signDeleteAccountToken(req.user.id);
      const confirmUrl = `${baseUrl}/profile.html#delete_token=${token}`;

      try {
        await sendDeleteAccountEmail(req.user.email, confirmUrl, pickMailLang(req));
      } catch (mailError) {
        console.error('寄送刪除帳號確認信失敗：', toSafeLog(mailError));
        return next(appError('MAIL_SEND_FAILED'));
      }

      res.status(200).json({
        status: 'success',
        message: '確認信已寄出，請到信箱收信'
      });
    } catch (error) {
      next(error);
    }
  },

  async deleteMe(req, res, next) {
    try {
      if (req.user.role === 'ADMIN')
        return next(appError('CANNOT_DELETE_ADMIN'));

      const { password, delete_token } = req.body;

      if (req.user.password) {
        if (!isValidPassword(password)) return next(appError('INVALID_FIELDS'));

        const isMatch = await bcrypt.compare(password, req.user.password);
        if (!isMatch) return next(appError('PASSWORD_WRONG'));
      } else {
        // 第三方登入的帳號：用寄到自己信箱的確認連結裡的 token 確認（見 requestDeleteAccount）
        if (!isValidString(delete_token))
          return next(appError('INVALID_FIELDS'));

        if (!isValidDeleteAccountToken(delete_token, req.user.id))
          return next(appError('DELETE_LINK_INVALID'));
      }

      const userId = req.user.id;

      // 刪帳號前先記下這個人所有上傳檔案的 key，資料庫刪成功之後再清實體檔案
      let fileKeys = [];
      await dataSource.transaction(async (manager) => {
        const ownPhotos = await manager.getRepository('SharedPhotos').find({
          where: { user: { id: userId } },
          select: { id: true, file_key: true }
        });
        fileKeys = ownPhotos.map((photo) => photo.file_key);

        if (ownPhotos.length > 0) {
          const ownPhotoIds = ownPhotos.map((photo) => photo.id);
          await manager
            .getRepository('SharedPhotoCategories')
            .delete({ sharedPhotos: { id: In(ownPhotoIds) } });

          // 刪除"其他使用者"收藏此作者分享的照片的紀錄
          await manager
            .getRepository('Favorites')
            .delete({ sharedPhotos: { id: In(ownPhotoIds) } });
        }

        await manager
          .getRepository('Favorites')
          .delete({ user: { id: userId } });
        await manager
          .getRepository('Collections')
          .delete({ user: { id: userId } });
        await manager
          .getRepository('SharedPhotos')
          .delete({ user: { id: userId } });
        await manager.getRepository('Users').delete({ id: userId });
      });

      await storage.removeMany(fileKeys);

      res.status(200).json({
        status: 'success',
        message: '帳號已刪除'
      });
    } catch (error) {
      next(error);
    }
  },

  async getPhotos(req, res, next) {
    try {
      const { userId } = req.params;
      if (!isValidUUID(userId)) return next(appError('INVALID_FIELDS'));

      const usersRepo = dataSource.getRepository('Users');
      const user = await usersRepo.findOneBy({ id: userId });
      if (!user) return next(appError('USER_NOT_FOUND'));

      const pageNumber =
        req.query.page === undefined ? 1 : Number(req.query.page);
      const limitNumber =
        req.query.limit === undefined ? 20 : Number(req.query.limit);

      if (!isPositiveInteger(pageNumber) || !isPositiveInteger(limitNumber)) {
        return next(appError('INVALID_PAGINATION'));
      }

      if (limitNumber > 100) {
        return next(appError('LIMIT_TOO_LARGE'));
      }

      const skip = (pageNumber - 1) * limitNumber;
      const take = limitNumber;

      const sharePhotosRepo = dataSource.getRepository('SharedPhotos');
      const [rawData, total] = await sharePhotosRepo.findAndCount({
        where: { user: { id: userId } },
        skip,
        take,
        order: { created_at: 'DESC' }
      });

      const dataWithCategories = await attachCategories(rawData);
      const dataWithCount = await attachFavoritesCount(dataWithCategories);
      const data = await attachIsCollected(dataWithCount, req.user?.id);

      res.status(200).json({
        status: 'success',
        data,
        pagination: { page: pageNumber, limit: limitNumber, total },
        user: { id: user.id, name: user.name }
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = userController;

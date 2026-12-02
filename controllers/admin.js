const { ILike } = require('typeorm');
const {
  isValidString,
  isPositiveInteger,
  isValidUUID
} = require('../utils/validUtils');
const appError = require('../utils/appError');
const { getRateLimit } = require('../utils/unsplashApiUtils');
const { escapeLike } = require('../utils/sqlUtils');
const storage = require('../utils/storage');
const { dataSource } = require('../db/data-source');

const adminController = {
  async getUsers(req, res, next) {
    try {
      const { keyword, banned, page, limit } = req.query;

      if (keyword !== undefined && typeof keyword !== 'string')
        return next(appError('INVALID_FIELDS'));

      if (banned !== undefined && banned !== 'true' && banned !== 'false')
        return next(appError('INVALID_FIELDS'));

      const pageNum = page !== undefined ? Number(page) : 1;
      const limitNum = limit !== undefined ? Number(limit) : 20;
      if (
        !isPositiveInteger(pageNum) ||
        !isPositiveInteger(limitNum) ||
        limitNum > 100
      )
        return next(appError('INVALID_FIELDS'));

      const userRepo = dataSource.getRepository('Users');
      const where = {};
      if (keyword !== undefined && isValidString(keyword))
        where.name = ILike(`%${escapeLike(keyword.trim())}%`);
      if (banned !== undefined) where.is_banned = banned === 'true';

      const [users, total] = await userRepo.findAndCount({
        where,
        order: { name: 'ASC' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum
      });

      res.status(200).json({
        status: 'success',
        data: {
          users: users.map((user) => ({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            created_at: user.created_at,
            is_banned: user.is_banned
          })),
          pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            total_pages: Math.ceil(total / limitNum)
          }
        }
      });
    } catch (error) {
      next(error);
    }
  },

  async banUser(req, res, next) {
    try {
      const { id } = req.params;
      if (!isValidUUID(id)) return next(appError('INVALID_FIELDS'));

      if (id === req.user.id) return next(appError('CANNOT_BAN_SELF'));

      const userRepo = dataSource.getRepository('Users');
      const user = await userRepo.findOneBy({ id });

      if (!user) return next(appError('USER_NOT_FOUND'));
      if (user.role === 'ADMIN') return next(appError('CANNOT_BAN_ADMIN'));

      await userRepo.update(id, { is_banned: true });

      res.status(200).json({
        status: 'success',
        data: {
          user: { id: user.id, name: user.name, is_banned: true }
        }
      });
    } catch (error) {
      next(error);
    }
  },

  async unbanUser(req, res, next) {
    try {
      const { id } = req.params;
      if (!isValidUUID(id)) return next(appError('INVALID_FIELDS'));

      const userRepo = dataSource.getRepository('Users');
      const user = await userRepo.findOneBy({ id });
      if (!user) return next(appError('USER_NOT_FOUND'));

      await userRepo.update(id, { is_banned: false });

      res.status(200).json({
        status: 'success',
        data: {
          user: { id: user.id, name: user.name, is_banned: false }
        }
      });
    } catch (error) {
      next(error);
    }
  },

  async forceDeleteSharedPhoto(req, res, next) {
    try {
      const { id } = req.params;
      if (!isValidUUID(id)) return next(appError('INVALID_FIELDS'));

      const reason = isValidString(req.body.reason)
        ? req.body.reason.trim()
        : null;

      let deleted = false;
      let fileKey = null;
      await dataSource.transaction(async (manager) => {
        const photo = await manager.getRepository('SharedPhotos').findOne({
          where: { id },
          relations: { user: true }
        });

        if (!photo) return;
        fileKey = photo.file_key;

        // 檢舉紀錄會隨照片一起被資料庫刪除，所以要在刪除之前先統計，寫進稽核紀錄
        const [{ report_count: reportCount, report_reasons: reportReasons }] =
          await manager.query(
            `SELECT COUNT(*)::int AS report_count,
                    string_agg(DISTINCT reason, ', ' ORDER BY reason) AS report_reasons
             FROM photo_reports
             WHERE shared_photo_id = $1`,
            [id]
          );

        await manager
          .getRepository('SharedPhotoCategories')
          .delete({ sharedPhotos: { id } });
        await manager
          .getRepository('Favorites')
          .delete({ sharedPhotos: { id } });
        const result = await manager
          .getRepository('SharedPhotos')
          .delete({ id });
        deleted = result.affected > 0;

        if (deleted) {
          await manager.getRepository('DeletedSharedPhotos').save({
            // 來源類型一定要帶：上傳的照片沒有 Unsplash 欄位，不帶會吃到預設值 'unsplash' 而被 CHECK 擋下
            source_type: photo.source_type,
            unsplash_id: photo.unsplash_id,
            unsplash_page_url: photo.unsplash_page_url,
            photographer_name: photo.photographer_name,
            original_sharer_id: photo.user.id,
            original_sharer_name: photo.user.name,
            deleted_by_admin_id: req.user.id,
            deleted_by_admin_name: req.user.name,
            reason,
            report_count: reportCount,
            report_reasons: reportReasons
          });
        }
      });

      if (!deleted) return next(appError('NOT_FOUND'));

      // 稽核紀錄已寫入、照片已刪除之後，才清實體檔案（下架後圖片就真的不在了；Cloudflare 的快取副本最多再留 1 天）
      await storage.removeMany([fileKey]);

      res.status(200).json({ status: 'success', data: null });
    } catch (error) {
      next(error);
    }
  },

  async exportDeletedSharedPhotos(req, res, next) {
    try {
      const rows = await dataSource
        .getRepository('DeletedSharedPhotos')
        .find({ order: { deleted_at: 'DESC' } });

      const columns = [
        'source_type',
        'unsplash_id',
        'unsplash_page_url',
        'photographer_name',
        'original_sharer_id',
        'original_sharer_name',
        'deleted_by_admin_id',
        'deleted_by_admin_name',
        'reason',
        'report_count',
        'report_reasons',
        'deleted_at'
      ];

      const csvEscape = (value) => {
        const raw = value instanceof Date ? value.toISOString() : value;
        let str = raw === null || raw === undefined ? '' : String(raw);

        // 避免 Excel / Sheets 把開頭是 = + - @ 的內容當成公式執行
        if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;

        if (/[",\n]/.test(str)) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const lines = [columns.join(',')];
      rows.forEach((row) => {
        lines.push(columns.map((key) => csvEscape(row[key])).join(','));
      });

      const csv = '﻿' + lines.join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="deleted-shared-photos.csv"'
      );
      res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  },

  getUnsplashQuota(req, res) {
    res.status(200).json({ status: 'success', data: getRateLimit() });
  },

  // 待處理的舉報清單：一列是一張被舉報的照片（管理者的處理對象是整張照片），
  // 被舉報次數多的排前面，次數一樣就最近被舉報的在前。已駁回的舉報不會出現
  async getReports(req, res, next) {
    try {
      const { page, limit } = req.query;
      const pageNum = page !== undefined ? Number(page) : 1;
      const limitNum = limit !== undefined ? Number(limit) : 20;
      if (
        !isPositiveInteger(pageNum) ||
        !isPositiveInteger(limitNum) ||
        limitNum > 100
      )
        return next(appError('INVALID_FIELDS'));

      const [{ total }] = await dataSource.query(
        `SELECT COUNT(DISTINCT shared_photo_id)::int AS total
         FROM photo_reports
         WHERE status = 'open'`
      );

      const photos = await dataSource.query(
        `SELECT sp.id, sp.image_url, sp.source_type, sp.photographer_name,
                sp.is_original, sp.origin_url, sp.note, sp.created_at,
                u.id AS user_id, u.name AS user_name,
                g.open_count, g.latest_report_at
         FROM (
           SELECT shared_photo_id,
                  COUNT(*)::int AS open_count,
                  MAX(created_at) AS latest_report_at
           FROM photo_reports
           WHERE status = 'open'
           GROUP BY shared_photo_id
         ) g
         JOIN shared_photos sp ON sp.id = g.shared_photo_id
         JOIN users u ON u.id = sp.user_id
         ORDER BY g.open_count DESC, g.latest_report_at DESC, sp.id
         LIMIT $1 OFFSET $2`,
        [limitNum, (pageNum - 1) * limitNum]
      );

      // 這一頁每張照片的待處理舉報（含舉報者名稱，只有管理者看得到；不回傳舉報者的 Email）
      const reportsByPhoto = new Map();
      if (photos.length > 0) {
        const reports = await dataSource.query(
          `SELECT r.id, r.shared_photo_id, r.reason, r.detail, r.created_at,
                  ru.id AS reporter_id, ru.name AS reporter_name
           FROM photo_reports r
           JOIN users ru ON ru.id = r.reporter_id
           WHERE r.status = 'open' AND r.shared_photo_id = ANY($1::uuid[])
           ORDER BY r.created_at DESC`,
          [photos.map((photo) => photo.id)]
        );
        reports.forEach(({ shared_photo_id: photoId, ...report }) => {
          if (!reportsByPhoto.has(photoId)) reportsByPhoto.set(photoId, []);
          reportsByPhoto.get(photoId).push(report);
        });
      }

      res.status(200).json({
        status: 'success',
        data: {
          photos: photos.map((photo) => ({
            ...photo,
            reports: reportsByPhoto.get(photo.id) ?? []
          })),
          pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            total_pages: Math.ceil(total / limitNum)
          }
        }
      });
    } catch (error) {
      next(error);
    }
  },

  // 駁回一張照片的舉報：把這張照片所有待處理的舉報一次標成已駁回，照片維持分享中
  async dismissReports(req, res, next) {
    try {
      const { id } = req.params;
      if (!isValidUUID(id)) return next(appError('INVALID_FIELDS'));

      const result = await dataSource
        .getRepository('PhotoReports')
        .update(
          { sharedPhotos: { id }, status: 'open' },
          { status: 'dismissed' }
        );

      // 照片不存在、已被下架，或這張沒有待處理的舉報
      if (!result.affected) return next(appError('NOT_FOUND'));

      res
        .status(200)
        .json({ status: 'success', data: { dismissed: result.affected } });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = adminController;

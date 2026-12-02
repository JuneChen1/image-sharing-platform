const { dataSource } = require('../db/data-source');
const appError = require('../utils/appError');
const { isValidUUID } = require('../utils/validUtils');
const { parseReportFields } = require('../utils/reportUtils');

// 舉報一張分享的照片：登入的使用者才能舉報，不能舉報自己的，同一個人對同一張只能一次
const createReport = async (req, res, next) => {
  const { sharedId } = req.params;
  if (!isValidUUID(sharedId)) return next(appError('INVALID_ID'));

  try {
    const { reason, detail } = parseReportFields(req.body);

    const photo = await dataSource.getRepository('SharedPhotos').findOne({
      where: { id: sharedId },
      relations: { user: true }
    });
    if (!photo) return next(appError('NOT_FOUND'));
    if (photo.user.id === req.user.id) {
      return next(appError('CANNOT_REPORT_OWN_PHOTO'));
    }

    const reportRepo = dataSource.getRepository('PhotoReports');
    const existing = await reportRepo.findOneBy({
      sharedPhotos: { id: photo.id },
      reporter: { id: req.user.id }
    });
    if (existing) return next(appError('ALREADY_REPORTED'));

    const report = await reportRepo.save({
      sharedPhotos: { id: photo.id },
      reporter: { id: req.user.id },
      reason,
      detail
    });

    res.status(201).json({
      status: 'success',
      data: {
        id: report.id,
        reason: report.reason,
        created_at: report.created_at
      }
    });
  } catch (error) {
    if (error.code === '23505') return next(appError('ALREADY_REPORTED'));
    // 查完到寫入之間照片剛好被刪掉
    if (error.code === '23503') return next(appError('NOT_FOUND'));
    next(error);
  }
};

module.exports = { createReport };

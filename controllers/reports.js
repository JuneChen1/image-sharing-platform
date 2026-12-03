const { dataSource } = require('../db/data-source');
const appError = require('../utils/appError');
const { toSafeLog } = require('../utils/safeLog');
const { isValidUUID } = require('../utils/validUtils');
const { parseReportFields } = require('../utils/reportUtils');
const { getEmailListEnv } = require('../utils/env');
const { sendReportNotificationEmail } = require('../utils/mailer');

// 寄信通知管理者（收件人在 REPORT_NOTIFY_EMAIL，可填多個）。沒設定就只記日誌、不寄
async function notifyAdmins(report, photoId) {
  const recipients = getEmailListEnv('REPORT_NOTIFY_EMAIL');
  if (recipients.length === 0) {
    console.warn('REPORT_NOTIFY_EMAIL 未設定或沒有有效的信箱，略過舉報通知信');
    return;
  }

  const reportCount = await dataSource
    .getRepository('PhotoReports')
    .countBy({ sharedPhotos: { id: photoId } });

  await sendReportNotificationEmail({
    to: recipients,
    photoId,
    reason: report.reason,
    detail: report.detail,
    reportCount,
    reportedAt: report.created_at
  });
}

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

    // 回應送出之後才通知，不讓寄信拖慢舉報；寄信失敗只記日誌，不影響舉報的結果
    notifyAdmins(report, photo.id).catch((mailError) => {
      console.error('寄送舉報通知信失敗：', toSafeLog(mailError));
    });
  } catch (error) {
    if (error.code === '23505') return next(appError('ALREADY_REPORTED'));
    // 查完到寫入之間照片剛好被刪掉
    if (error.code === '23503') return next(appError('NOT_FOUND'));
    next(error);
  }
};

module.exports = { createReport };

const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT) || 587,
  secure: Number(process.env.MAIL_PORT) === 465,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS
  }
});

async function sendResetPasswordEmail(to, resetUrl) {
  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.MAIL_USER,
    to,
    subject: '重設密碼 - 圖個方便 | PicShare',
    html: `
      <p>您好，</p>
      <p>我們收到您重設密碼的請求，請點擊以下連結重設密碼（15 分鐘內有效）：</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>若您並未申請重設密碼，請忽略此信件，您的密碼不會有任何變動。</p>
    `
  });
}

async function sendDeleteAccountEmail(to, confirmUrl) {
  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.MAIL_USER,
    to,
    subject: '確認刪除帳號 - 圖個方便 | PicShare',
    html: `
      <p>您好，</p>
      <p>我們收到您刪除帳號的請求。請登入後點擊以下連結，並在頁面上按下「確認刪除」（15 分鐘內有效）：</p>
      <p><a href="${confirmUrl}">${confirmUrl}</a></p>
      <p>帳號刪除後，您的所有分享、收藏庫與收藏紀錄都會被永久刪除，無法復原。</p>
      <p>若您並未申請刪除帳號，請忽略此信件，您的帳號不會有任何變動。</p>
    `
  });
}

const REPORT_REASON_LABELS = {
  copyright: '侵權',
  inappropriate: '不當內容',
  other: '其他'
};

// 寄給管理者的舉報通知。說明欄是使用者輸入的文字，所以只用純文字（text）寄，不拼進 HTML；
// 主旨只放固定的原因名稱，不放使用者輸入。不放舉報者的資料，要查再到管理後台看
async function sendReportNotificationEmail({
  to,
  photoId,
  reason,
  detail,
  reportCount,
  reportedAt
}) {
  const baseUrl = (process.env.FRONTEND_URL || '').replace(/\/+$/, '');
  const label = REPORT_REASON_LABELS[reason] ?? reason;
  const time = new Date(reportedAt).toLocaleString('zh-TW', {
    timeZone: 'Asia/Taipei',
    hour12: false
  });

  const lines = [
    '收到一則新的照片檢舉。',
    '',
    baseUrl ? `照片：${baseUrl}/photos/${photoId}` : `照片 ID：${photoId}`,
    `原因：${label}`,
    `說明：${detail ?? '（未填寫）'}`,
    `檢舉時間：${time}（台北時間）`,
    `這張照片累計被檢舉：${reportCount} 次`
  ];
  if (baseUrl) lines.push('', `管理後台：${baseUrl}/admin.html`);

  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.MAIL_USER,
    to,
    subject: `[PicShare] 新的照片檢舉：${label}`,
    text: lines.join('\n')
  });
}

module.exports = {
  sendResetPasswordEmail,
  sendDeleteAccountEmail,
  sendReportNotificationEmail
};

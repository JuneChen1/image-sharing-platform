const { describe, it, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

// mailer 在載入時就建立 transporter，所以要在 require 之前把 nodemailer 換成假的，測試不會真的寄信
const sent = [];
require('nodemailer').createTransport = () => ({
  sendMail: async (options) => {
    sent.push(options);
  }
});

describe('mailer.sendReportNotificationEmail', () => {
  let sendReportNotificationEmail;

  before(() => {
    process.env.MAIL_FROM = 'PicShare <noreply@example.test>';
    ({ sendReportNotificationEmail } = require('../../utils/mailer'));
  });

  beforeEach(() => {
    sent.length = 0;
    process.env.FRONTEND_URL = 'https://picshare.example.test/';
  });

  const photoId = '123e4567-e89b-42d3-a456-426614174000';
  const base = { to: ['a@example.test', 'b@example.test'], photoId, reason: 'copyright', detail: '說明', reportCount: 3, reportedAt: new Date('2026-12-02T07:30:00Z') };

  it('收件人是陣列（多個信箱一封信寄出），寄件人用 MAIL_FROM', async () => {
    await sendReportNotificationEmail(base);
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].to, ['a@example.test', 'b@example.test']);
    assert.equal(sent[0].from, 'PicShare <noreply@example.test>');
  });

  it('主旨只有固定的原因名稱', async () => {
    await sendReportNotificationEmail(base);
    assert.equal(sent[0].subject, '[PicShare] 新的照片檢舉：侵權');

    await sendReportNotificationEmail({ ...base, reason: 'inappropriate', detail: '<script>x</script>' });
    assert.equal(sent[1].subject, '[PicShare] 新的照片檢舉：不當內容');
    assert.ok(!sent[1].subject.includes('script'));
  });

  it('內文有照片網址（網站網址結尾的斜線會去掉）、原因、說明、次數、台北時間、後台連結', async () => {
    await sendReportNotificationEmail(base);
    const { text } = sent[0];
    assert.ok(text.includes(`https://picshare.example.test/photos/${photoId}`));
    assert.ok(!text.includes('test//photos'));
    assert.ok(text.includes('原因：侵權'));
    assert.ok(text.includes('說明：說明'));
    assert.ok(text.includes('累計被檢舉：3 次'));
    assert.ok(text.includes('15:30'), '07:30 UTC 應該顯示成台北時間 15:30');
    assert.ok(text.includes('https://picshare.example.test/admin.html'));
  });

  it('只寄純文字：使用者輸入的說明不會被當成 HTML', async () => {
    const evil = '<img src=x onerror=alert(1)>';
    await sendReportNotificationEmail({ ...base, detail: evil });
    assert.equal(sent[0].html, undefined);
    assert.ok(sent[0].text.includes(evil), '原文照放在純文字裡');
  });

  it('沒填說明顯示「（未填寫）」；不含檢舉者資料', async () => {
    await sendReportNotificationEmail({ ...base, detail: null });
    assert.ok(sent[0].text.includes('說明：（未填寫）'));
    assert.ok(!/檢舉者|reporter/i.test(sent[0].text));
  });

  it('沒設定網站網址時只放照片 ID，不放後台連結', async () => {
    delete process.env.FRONTEND_URL;
    await sendReportNotificationEmail(base);
    assert.ok(sent[0].text.includes(`照片 ID：${photoId}`));
    assert.ok(!sent[0].text.includes('管理後台'));
  });
});

// 測試用的假 SMTP 伺服器：收下伺服器寄出的信但不真的寄，讓測試可以檢查「有沒有寄」「寄給誰」「信裡的連結」。
// 只實作 nodemailer 寄信會用到的最小指令（EHLO、AUTH PLAIN、MAIL FROM、RCPT TO、DATA、QUIT）
const net = require('net');

function decodeQuotedPrintable(text) {
  const bytes = [];
  const joined = text.replace(/=\r?\n/g, '');
  for (let i = 0; i < joined.length; i++) {
    const hex = joined.slice(i + 1, i + 3);
    if (joined[i] === '=' && /^[0-9A-F]{2}$/i.test(hex)) {
      bytes.push(parseInt(hex, 16));
      i += 2;
    } else {
      bytes.push(...Buffer.from(joined[i], 'utf8'));
    }
  }
  return Buffer.from(bytes).toString('utf8');
}

// 取出信件內文並解碼（單一內容、沒有附件的信）
function bodyOf(raw) {
  const split = raw.indexOf('\r\n\r\n');
  const headers = raw.slice(0, split).toLowerCase();
  const body = raw.slice(split + 4);
  if (headers.includes('content-transfer-encoding: base64')) {
    return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
  }
  if (headers.includes('content-transfer-encoding: quoted-printable')) {
    return decodeQuotedPrintable(body);
  }
  return body;
}

function startFakeSmtp() {
  const messages = [];

  const server = net.createServer((socket) => {
    let buffer = '';
    let inData = false;
    let recipients = [];
    socket.write('220 fake-smtp ready\r\n');

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      for (;;) {
        if (inData) {
          const end = buffer.indexOf('\r\n.\r\n');
          if (end === -1) return;
          // SMTP 的「點填充」：以 . 開頭的行傳輸時會多加一個 .，收信端要還原
          const raw = buffer.slice(0, end).replace(/^\.\./gm, '.');
          buffer = buffer.slice(end + 5);
          inData = false;
          messages.push({ to: recipients, raw, body: bodyOf(raw) });
          recipients = [];
          socket.write('250 queued\r\n');
          continue;
        }

        const newline = buffer.indexOf('\r\n');
        if (newline === -1) return;
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 2);
        const command = line.toUpperCase();

        if (command.startsWith('EHLO') || command.startsWith('HELO')) {
          socket.write('250-fake-smtp\r\n250-AUTH PLAIN\r\n250 8BITMIME\r\n');
        } else if (command.startsWith('AUTH')) {
          socket.write('235 authenticated\r\n');
        } else if (command.startsWith('RCPT TO')) {
          recipients.push(line.slice(line.indexOf(':') + 1).replace(/[<>\s]/g, '').toLowerCase());
          socket.write('250 ok\r\n');
        } else if (command === 'DATA') {
          inData = true;
          socket.write('354 go ahead\r\n');
        } else if (command === 'QUIT') {
          socket.write('221 bye\r\n');
          socket.end();
        } else {
          socket.write('250 ok\r\n');
        }
      }
    });
    socket.on('error', () => {});
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({
        port: server.address().port,
        messages,
        // 寄給某個 Email 的信
        sentTo: (email) => messages.filter((message) => message.to.includes(email.toLowerCase())),
        stop: () => new Promise((done) => {
          server.close(() => done());
          server.closeAllConnections?.();
        })
      });
    });
  });
}

module.exports = { startFakeSmtp };

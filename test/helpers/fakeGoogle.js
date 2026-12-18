// 測試用的「假 Google」：用 NODE_OPTIONS=--require 預先載入到被測的伺服器行程裡，
// 把 google-auth-library 向 Google 換 token、驗證 ID token 的兩個方法換成本機的假實作，
// 這樣測試不用真的連到 Google，正式程式碼也不需要為了測試留任何後門。
//
// 授權碼的格式：fake:<base64url 的 JSON>，JSON 就是「ID token 裡的資料」（sub、email、email_verified、name…）。
// 不是這個格式的碼視為 Google 拒絕（invalid_grant）
const { OAuth2Client } = require('google-auth-library');

const PREFIX = 'fake:';

OAuth2Client.prototype.getToken = async function getToken(code) {
  if (typeof code !== 'string' || !code.startsWith(PREFIX)) {
    throw new Error('invalid_grant');
  }
  return { tokens: { id_token: code } };
};

OAuth2Client.prototype.verifyIdToken = async function verifyIdToken({ idToken, audience }) {
  const payload = JSON.parse(Buffer.from(idToken.slice(PREFIX.length), 'base64url').toString('utf8'));
  // 和真的驗證一樣：受眾（aud）必須是我們的 Client ID
  if (payload.aud !== undefined && payload.aud !== audience) {
    throw new Error('Wrong recipient, payload audience != requiredAudience');
  }
  return { getPayload: () => payload };
};

module.exports = {
  makeCode: (profile) => `${PREFIX}${Buffer.from(JSON.stringify(profile)).toString('base64url')}`
};

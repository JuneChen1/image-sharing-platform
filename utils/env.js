const { isValidEmail } = require('./validUtils');

// UNSPLASH_ACCESS_KEY 是選填：沒設定時 Unsplash 功能停用（見 unsplashApiUtils.js），其他功能照常
const REQUIRED_ENVS = ['DATABASE_URL', 'JWT_SECRET', 'JWT_EXPIRES_DAY'];

function getMissingEnvs() {
  return REQUIRED_ENVS.filter((name) => !process.env[name]);
}

// 讀選填的正整數環境變數；沒設或不是正整數就用預設值（設錯時不要讓上限變成 0 或 NaN）
function getPositiveIntEnv(name, defaultValue) {
  const value = Number(process.env[name]);
  return Number.isSafeInteger(value) && value > 0 ? value : defaultValue;
}

// 讀選填的信箱清單環境變數：可以填多個，用逗號、分號或空白分隔；不分大小寫去重，
// 格式不對的略過並記日誌（不讓一個打錯的信箱讓整個設定失效）；沒設就回傳空陣列
function getEmailListEnv(name) {
  const raw = process.env[name];
  if (!raw) return [];

  const unique = new Map();
  raw
    .split(/[,;\s]+/)
    .filter(Boolean)
    .forEach((item) => {
      if (!isValidEmail(item)) {
        console.warn(`${name} 裡有格式不正確的信箱，已略過：${item}`);
        return;
      }
      const key = item.toLowerCase();
      if (!unique.has(key)) unique.set(key, item);
    });

  return [...unique.values()];
}

module.exports = { getMissingEnvs, getPositiveIntEnv, getEmailListEnv };

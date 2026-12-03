// 所有回應共用的安全標頭

// CSP：只允許從列出的來源載入資源。前端新增外部來源時，這裡要一起改
const contentSecurityPolicy = [
  "default-src 'self'",
  // jsdelivr：Bootstrap；cloudflareinsights：Cloudflare 自動注入的 Web Analytics 腳本
  "script-src 'self' https://cdn.jsdelivr.net https://static.cloudflareinsights.com",
  "style-src 'self' https://cdn.jsdelivr.net",
  // data:：Bootstrap CSS 內建的圖示；blob:：上傳前的預覽圖
  "img-src 'self' data: blob: https://images.unsplash.com https://plus.unsplash.com",
  "font-src 'self'",
  // Web Analytics 的數據回傳到本站自己的 /cdn-cgi/rum（由 Cloudflare 接收），'self' 就夠
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

const headers = {
  // 不在名單上的資源一律擋下。要先觀察新規則時，改用 Content-Security-Policy-Report-Only（只回報不阻擋）
  'Content-Security-Policy': contentSecurityPolicy,
  // 瀏覽器之後一律用 HTTPS 連本站。先設一天，穩定後再拉長；不加 includeSubDomains，避免影響其他子網域
  'Strict-Transport-Security': 'max-age=86400',
  // 不讓瀏覽器猜內容類型
  'X-Content-Type-Options': 'nosniff',
  // 不讓別的網站用 iframe 嵌入（防點擊劫持）
  'X-Frame-Options': 'DENY',
  // 連到外站時只帶網域，不帶路徑與查詢參數
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

function securityHeaders(req, res, next) {
  res.set(headers);
  next();
}

module.exports = securityHeaders;

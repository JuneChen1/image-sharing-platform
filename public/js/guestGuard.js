// 登入／註冊頁在 <head> 最前面引入：已經登入就在畫面繪出前直接導回首頁，
// 不會先閃出登入與註冊表單。用 replace，按上一頁才不會又被彈回這裡。
// 登入成功後的導向、被停權或 401 時（都已先清掉 session）的流程不受影響。
(function () {
  // 與 auth.js 的 TOKEN_KEY 一致
  const token = localStorage.getItem('picshare_token');
  if (!token) return;

  // 過期或壞掉的 token 視為沒登入（auth.js 載入時會清掉），否則過期的人直接開登入頁會被彈回首頁
  try {
    const payload = JSON.parse(
      atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))
    );
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now())
      return;
  } catch (error) {
    return;
  }

  window.location.replace('/');
})();

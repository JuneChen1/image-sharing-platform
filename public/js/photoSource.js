// 照片的「來源」（Unsplash 或使用者上傳）怎麼顯示：作者、致謝、下載連結。
// 首頁、使用者分享紀錄、收藏庫、照片詳情頁、管理後台共用。要先載入 escapeHtml.js 與 unsplashLink.js；
// 用到 i18n 的地方是被呼叫時才讀，所以放在 i18n.js 前後都可以
//
// 照片資料的來源欄位（後端 shared_photos）：
//   source_type：'unsplash' 或 'upload'
//   unsplash 來源：photographer_name、photographer_url、unsplash_page_url
//   upload 來源：is_original、origin_url（出處連結，非原創必填）、note（備註）；作者就是上傳的人（user_id、user_name）

const isUploadPhoto = (photo) => photo.source_type === 'upload';

// 顯示用的作者名稱：Unsplash 來源是攝影師，上傳來源是上傳的人
const photoAuthorName = (photo) =>
  (isUploadPhoto(photo) ? photo.user_name : photo.photographer_name) || '';

// 作者連結：Unsplash 來源連到攝影師的 Unsplash 頁面（帶 utm、另開分頁）；上傳來源連到站內上傳者的分享紀錄頁
const photoAuthorHref = (photo) =>
  isUploadPhoto(photo)
    ? `/user-shared-photos.html?userId=${encodeURIComponent(photo.user_id)}`
    : withUtm(photo.photographer_url);

const photoAuthorLinkAttrs = (photo) =>
  isUploadPhoto(photo) ? '' : 'target="_blank" rel="noopener"';

// 下載：Unsplash 來源連到 Unsplash 的照片頁（帶 utm）；上傳來源直接下載我們自己的檔案
const photoDownloadHref = (photo) =>
  isUploadPhoto(photo) ? photo.image_url : withUtm(photo.unsplash_page_url);

const photoDownloadAttrs = (photo) =>
  isUploadPhoto(photo) ? 'download' : 'target="_blank" rel="noopener"';

// 上傳照片的出處連結：使用者填的，一律另開分頁，並帶 noopener、noreferrer、nofollow
const originLinkAttrs = 'target="_blank" rel="noopener noreferrer nofollow"';

// 上傳照片是否有可以顯示的出處連結：非原創一定有（必填）；原創的有填才有（選填）
const hasOriginLink = (photo) => isUploadPhoto(photo) && Boolean(photo.origin_url);

// 出處連結顯示的文字：原創作品維持「原創作品」，非原創是「來源」
const originLinkLabel = (photo) =>
  i18n.t(photo.is_original ? 'common.originalWork' : 'common.source');

// 卡片作者下面那一行：Unsplash 來源是「來自 Unsplash」（API 規定要標示）；
// 上傳來源：有出處連結就顯示成連結（原創作品是「原創作品」、非原創是「來源」，樣式相同），
// 原創作品沒填連結時只有純文字「原創作品」
const photoSourceLineHTML = (photo) => {
  if (!isUploadPhoto(photo)) return unsplashCreditHTML();

  if (!hasOriginLink(photo)) {
    return `<span class="photo-credit-source photo-credit-plain">${escapeHtml(i18n.t('common.originalWork'))}</span>`;
  }

  return `<a href="${escapeHtml(photo.origin_url)}" ${originLinkAttrs} class="photo-credit-source"><svg class="photo-credit-icon" ${UNSPLASH_ICON_ATTRS}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span>${escapeHtml(originLinkLabel(photo))}</span><svg class="photo-credit-external" ${UNSPLASH_ICON_ATTRS}><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg></a>`;
};

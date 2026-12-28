const i18n = (function () {
  const STORAGE_KEY = 'picshare_lang';
  const DEFAULT_LANG = 'zh';

  // key 後綴 _one 表示 count === 1 時的單數形（中文不需要）
  const STRINGS = {
    zh: {
      'title.auth': '登入 / 註冊 | PicShare',
      'title.admin': '管理後台 | PicShare',
      'title.profile': '個人資料 | PicShare',
      'title.collections': '我的收藏庫 | PicShare',
      'title.changePassword': '修改密碼 | PicShare',
      'title.resetPassword': '重設密碼 | PicShare',
      'title.search': '搜尋 Unsplash 照片 | PicShare',
      'title.userPhotos': '使用者分享紀錄 | PicShare',
      'title.privacy': '隱私權政策 | PicShare',
      'title.terms': '使用者條款 | PicShare',
      'title.notFound': '找不到頁面 | PicShare',

      'common.cancel': '取消',
      'common.close': '關閉',
      'common.previous': '上一頁',
      'common.next': '下一頁',
      'common.paginationAria': '分頁導覽',
      'common.save': '儲存',
      'common.share': '分享',
      'common.shared': '已分享',
      'common.download': '下載',
      'common.search': '搜尋',
      'common.loading': '載入中...',
      'common.searching': '搜尋中...',
      'common.networkError': '連線錯誤，請確認伺服器是否啟動',
      'common.partialLoadFailed': '部分頁面內容載入失敗，請重新整理頁面',
      'common.confirmDelete': '確認刪除',
      'common.listSeparator': '、',
      'common.photoAlt': '{name} 的照片',
      'common.createFailed': '建立失敗',
      'common.deleteFailed': '刪除失敗',
      'common.removeFailed': '移除失敗',
      'common.noPhotoMatch': '找不到符合條件的照片',
      'common.actions': '操作',

      'password.label': '密碼',
      'password.old': '舊密碼',
      'password.new': '新密碼',
      'password.confirm': '確認新密碼',
      'password.hint': '至少 8 碼，需同時包含英文字母與數字',
      'password.rule': '密碼至少 8 碼，需同時包含英文字母與數字',
      'password.newRule': '新密碼至少 8 碼，需同時包含英文字母與數字',
      'password.mismatch': '兩次輸入的新密碼不一致',
      'password.backToLogin': '返回登入',
      'user.nickname': '暱稱',

      'nav.share': '分享圖片',
      'nav.findPhotos': '找圖片',
      'nav.login': '登入',
      'nav.register': '註冊',
      'nav.profile': '個人資料',
      'nav.collections': '我的收藏庫',
      'nav.mySharedPhotos': '我的分享紀錄',
      'nav.admin': '管理後台',
      'nav.logout': '登出',
      'nav.switchLang': '切換語言',
      'nav.switchLangAria': '切換語言',

      'footer.contact': '聯絡我們：',
      'footer.privacy': '隱私權政策',
      'footer.terms': '使用者條款',

      'share.title': '分享照片',
      'share.modeUpload': '上傳圖片',
      'share.modeUnsplash': '貼上 Unsplash 連結',
      'share.fileLabel': '圖片',
      'share.fileAria': '選擇圖片',
      'share.removeFile': '移除圖片',
      'share.dropHint': '拖放圖片到這裡，或點擊選擇檔案（支援 JPEG、PNG、WebP，最大 5 MB）',
      'share.dropActive': '放開以加入圖片',
      'share.fileSelected': '已選擇：{name}',
      'share.oneFileOnly': '一次只能上傳一張',
      'share.original': '這是我的原創作品',
      'share.originLabelRequired': '來源連結（必填）',
      'share.originLabelOptional': '作品集或其他連結（選填）',
      'share.declaration': '若這不是你的原創作品，請填寫來源連結，並確認你已獲得轉載作品著作權人的合法授權並標明出處。',
      'share.consent': '送出即表示你同意',
      'share.termsLink': '《使用者條款》',
      'share.consentEnd': '。',
      'share.noteLabel': '備註（選填）',
      'share.uploading': '上傳中...',
      'share.urlLabel': 'Unsplash 圖片網址',
      'share.urlPlaceholder': '例：https://unsplash.com/photos/xxx',
      'share.categoryLabel': '分類（以空白分隔）',
      'share.categoryPlaceholder': '例：貓 狗 鳥',
      'share.add': '新增',
      'share.removeCategory': '移除分類',
      'share.needCategory': '請至少選擇一個分類',
      'share.categoryInvalidChars': '分類不可包含 < 或 >',
      'share.categoryTooLong': '單一分類最多 {max} 個字',
      'share.categoryLimit': '最多只能新增 {max} 個分類',
      'share.sharing': '分享中...',
      'share.success': '分享成功！',
      'share.failed': '分享失敗',

      'lightbox.title': '照片預覽',
      'lightbox.removeFromCollection': '移出收藏',
      'lightbox.sharedBy': '分享者：',
      'lightbox.fromUnsplash': '來自',
      'common.fromUnsplash': '來自 Unsplash',
      'common.originalWork': '原創作品',
      'common.source': '來源',
      'lightbox.collect': '收藏',
      'lightbox.collectLogin': '登入後即可收藏',

      'collect.title': '加入收藏庫',
      'collect.newLabel': '建立新收藏庫',
      'collect.newPlaceholder': '輸入收藏庫名稱',
      'collect.createAndAdd': '建立並加入',
      'collect.empty': '尚未建立任何收藏庫',
      'collect.adding': '加入中...',
      'collect.added': '已加入收藏庫！',
      'collect.duplicate': '這張照片已經在這個收藏庫了',
      'collect.addFailed': '加入失敗',
      'collect.removing': '移出中...',
      'collect.removed': '已從收藏庫移出',
      'collect.removeHint': '從「{name}」移出',
      'collect.creating': '建立中...',

      'home.searchPlaceholder': '搜尋分享者或分類',
      'home.sortAria': '排序方式',
      'home.sortLatest': '最新',
      'home.sortPopular': '熱門',
      'home.allCategories': '全部',
      'home.empty': '目前尚無分享照片，敬請期待！',
      'home.unshare': '取消分享',
      'home.unshareConfirm': '確定要取消分享這張照片嗎？此動作無法復原。',
      'home.unsharing': '取消中...',
      'home.unshareFailed': '取消分享失敗',
      'home.savedByTitle': '{count} 人收藏，點擊收藏',
      'home.savedByCollectedTitle': '{count} 人收藏，你已收藏，點擊可加入其他收藏庫',
      'home.savedByLoginTitle': '{count} 人收藏，登入後即可收藏',

      'search.heading': '從 Unsplash 搜尋',
      'search.placeholder': '關鍵字，例：Long-tailed Tit',
      'search.keywordRequired': '請輸入搜尋關鍵字',
      'search.idleHint': '輸入關鍵字搜尋 Unsplash，找到喜歡的照片後就能分享到本站',
      'search.noResults': '找不到「{q}」的相關照片，換個關鍵字試試吧',

      'auth.login': '登入',
      'auth.register': '註冊',
      'auth.noAccount': '還沒有帳號？',
      'auth.haveAccount': '已經有帳號了？',
      'auth.forgotLink': '忘記密碼？',
      'auth.or': '或',
      'auth.googleLogin': '使用 Google 登入',
      'auth.googleRegister': '使用 Google 註冊',
      'auth.agreeRegister': '註冊即表示你同意',
      'auth.agreeGoogle': '使用 Google 登入即表示你同意',
      'auth.agreeAnd': '與',
      'auth.forgotHeading': '忘記密碼',
      'auth.forgotHint': '我們會寄送重設密碼連結到此信箱',
      'auth.sendReset': '寄送重設密碼信',
      'auth.resetEmailSent': '若此 Email 已註冊，重設密碼信件已發送至您的信箱，請前往收信。',
      'auth.remembered': '想起密碼了？',
      'auth.emailRequired': 'Email 為必填',
      'auth.invalidEmail': 'Email 格式不正確',
      'auth.passwordRequired': '密碼為必填',
      'auth.loggingIn': '登入中...',
      'auth.loginFailed': '登入失敗',
      'auth.nameRequired': '暱稱為必填',
      'auth.nameInvalidChars': '暱稱不可包含 < 或 >',
      'auth.confirmPassword': '確認密碼',
      'auth.passwordMismatch': '兩次輸入的密碼不一致',
      'auth.registering': '註冊中...',
      'auth.registerFailed': '註冊失敗',
      'auth.registerSuccess': '註冊成功',
      'auth.sending': '寄送中...',
      'auth.sendFailed': '寄送失敗，請稍後再試',

      'profile.heading': '個人資料',
      'profile.emailReadonly': 'Email 為唯讀欄位',
      'profile.nameEmpty': '暱稱不可為空',
      'profile.save': '儲存變更',
      'profile.changePassword': '修改密碼',
      'profile.dangerZone': '危險區域',
      'profile.deleteWarning': '刪除帳號後，你的所有分享、收藏庫、收藏紀錄將被永久刪除，此動作無法復原。',
      'profile.deleteAccount': '刪除帳號',
      'profile.confirmPassword': '請輸入密碼以確認',
      'profile.deleteMailInfo': '我們將寄送確認信至你的 Email，請在 15 分鐘內點擊信中連結，再按「確認刪除」即可刪除帳號。',
      'profile.deleteSendMail': '寄送確認信',
      'profile.deleteMailSent': '確認信已寄出，請到信箱收信（15 分鐘內有效）。',
      'profile.deleteMailConfirm': '按下「確認刪除」後，你的帳號與所有資料將永久刪除。',
      'profile.noPasswordNote': '此帳號使用 Google 登入，無需修改密碼。',
      'profile.loadFailed': '載入個人資料失敗',
      'profile.saving': '儲存中...',
      'profile.saveFailed': '儲存失敗，請稍後再試',
      'profile.saved': '儲存成功',
      'profile.enterPassword': '請輸入密碼',
      'profile.deleteConfirm': '確定要刪除帳號嗎？此動作無法復原，所有分享、收藏庫、收藏紀錄都會被永久刪除。',
      'profile.deleteFailed': '刪除失敗，請稍後再試',
      'profile.deleted': '帳號已刪除，即將跳轉至首頁...',

      'changePassword.heading': '修改密碼',
      'changePassword.submit': '更新密碼',
      'changePassword.back': '返回個人資料',
      'changePassword.needOld': '請輸入舊密碼',
      'changePassword.updating': '更新中...',
      'changePassword.updateFailed': '更新失敗，請稍後再試',
      'changePassword.updateSuccess': '密碼更新成功',

      'resetPassword.heading': '重設密碼',
      'resetPassword.submit': '重設密碼',
      'resetPassword.invalidLink': '連結無效，請重新申請忘記密碼',
      'resetPassword.resetting': '重設中...',
      'resetPassword.resetFailed': '重設失敗，請重新申請忘記密碼',
      'resetPassword.successRedirect': '密碼重設成功，請重新登入，即將跳轉至登入頁...',

      'collections.heading': '我的收藏庫',
      'collections.new': '新增收藏庫',
      'collections.nameRequired': '請輸入收藏庫名稱',
      'collections.nameInvalidChars': '收藏庫名稱不可包含 < 或 >',
      'common.breadcrumbHome': '首頁',
      'common.breadcrumbAria': '導覽路徑',
      'collections.rename': '編輯',
      'collections.renameTitle': '編輯收藏庫名稱',
      'collections.renameFailed': '更新名稱失敗',
      'collections.delete': '刪除此收藏庫',
      'collections.deleteKeepsPhotos': '照片不會被刪除，但收藏紀錄會一併移除。',
      'collections.create': '建立',
      'collections.noPhotos': '尚無照片',
      'collections.photoCount': '{count} 張照片',
      'collections.emptyList': '尚未建立任何收藏庫，點擊右上角「新增收藏庫」開始收藏照片吧！',
      'collections.emptyCollection': '這個收藏庫還沒有照片',
      'collections.loadFailed': '載入收藏庫失敗',
      'collections.loadPhotosFailed': '載入照片失敗',
      'collections.removePhoto': '從收藏庫移除',
      'collections.removeConfirm': '確定要從這個收藏庫移除這張照片嗎？',
      'collections.deleteConfirm': '確定要刪除收藏庫「{name}」嗎？此動作無法復原。',

      'userPhotos.heading': '使用者分享紀錄',
      'userPhotos.own': '我的分享紀錄',
      'userPhotos.other': '{name} 的分享紀錄',
      'notFound.heading': '找不到這個頁面',
      'notFound.message': '請確認網址是否正確，或該頁面可能已被移除。',
      'notFound.backHome': '回到首頁',
      'photo.heading': '照片詳情',
      'photo.breadcrumb': '照片',
      'photo.backHome': '回到首頁',
      'photo.notFound': '找不到這張照片，它可能已被取消分享。',
      'photo.unshared': '已取消分享，即將跳轉至首頁...',
      'photo.savedBy': '{count} 人收藏',
      'photo.sharedAt': '分享於 {date}',
      'photo.note': '備註',
      'photo.moreOptions': '更多選項',
      'photo.report': '檢舉',
      'photo.edit': '編輯資訊',
      'editPhoto.title': '編輯資訊',
      'editPhoto.save': '儲存',
      'editPhoto.saving': '儲存中...',
      'editPhoto.failed': '儲存失敗',
      'report.title': '檢舉這張照片',
      'report.reasonLabel': '檢舉原因',
      'report.reason.copyright': '侵權（侵害著作權或其他權利）',
      'report.reason.inappropriate': '不當內容（色情、暴力、違法等）',
      'report.reason.other': '其他',
      'report.detailLabel': '補充說明（選填）',
      'report.submit': '送出檢舉',
      'report.submitting': '送出中...',
      'report.success': '已收到你的檢舉，我們會盡快處理，謝謝你的協助。',
      'report.failed': '檢舉失敗',
      'userPhotos.missingUserId': '缺少使用者 ID，無法載入分享紀錄',
      'userPhotos.ownEmpty': '你還沒有分享過任何照片',
      'userPhotos.shareFirst': '分享第一張照片',
      'userPhotos.otherEmpty': '這位使用者還沒有分享過任何照片',

      'admin.heading': '管理後台',
      'admin.tabsAria': '管理後台頁籤',
      'admin.tabUsers': '使用者管理',
      'admin.tabPhotos': '照片管理',
      'admin.tabReports': '檢舉管理',
      'adminReports.colCount': '被檢舉次數',
      'adminReports.colReports': '檢舉內容',
      'adminReports.count': '{count} 次',
      'adminReports.latest': '最近：{date}',
      'adminReports.reason.copyright': '侵權',
      'adminReports.reason.inappropriate': '不當內容',
      'adminReports.reason.other': '其他',
      'adminReports.noDetail': '（未填寫說明）',
      'adminReports.takedown': '下架',
      'adminReports.dismiss': '駁回',
      'adminReports.dismissConfirm': '確定要駁回這張照片的檢舉嗎？照片會繼續保留。',
      'adminReports.dismissed': '已駁回檢舉',
      'adminReports.dismissFailed': '駁回失敗',
      'adminReports.loadFailed': '載入檢舉清單失敗',
      'adminReports.empty': '目前沒有待處理的檢舉',
      'adminReports.paginationAria': '檢舉分頁',
      'admin.usersKeyword': '搜尋暱稱',
      'admin.statusAll': '全部狀態',
      'admin.statusActive': '未停權',
      'admin.statusBanned': '已停權',
      'admin.colRole': '角色',
      'admin.colRegistered': '註冊時間',
      'admin.colStatus': '狀態',
      'admin.colPhoto': '照片',
      'admin.colCategories': '分類',
      'admin.colSharer': '分享者',
      'admin.colSharedAt': '分享時間',
      'admin.usersPaginationAria': '使用者分頁',
      'admin.photosPaginationAria': '照片分頁',
      'admin.photosKeyword': '搜尋分享者或分類名稱',
      'admin.allCategories': '全部分類',
      'admin.exportCsv': '匯出刪除紀錄 CSV',
      'admin.badgeBanned': '已停權',
      'admin.badgeActive': '正常',
      'admin.ban': '停權',
      'admin.unban': '解除停權',
      'admin.paginationInfo': '顯示 {start} - {end} 筆，共 {total} 筆',
      'admin.loadUsersFailed': '載入使用者失敗',
      'admin.noUsers': '找不到符合條件的使用者',
      'admin.banConfirm': '確定要停權這位使用者嗎？停權後對方將無法登入使用本站。',
      'admin.banFailed': '停權失敗',
      'admin.unbanFailed': '解除停權失敗',
      'admin.banned': '已停權該使用者',
      'admin.unbanned': '已解除停權',
      'admin.loadPhotosFailed': '載入照片失敗',
      'admin.exportFailed': '匯出失敗',
      'admin.forceDelete': '強制刪除',
      'admin.forceDeleteTitle': '強制刪除照片',
      'admin.forceDeleteReason': '刪除原因（選填）',
      'admin.forceDeleteReasonPlaceholder': '例如：版權檢舉、垃圾內容...',
      'admin.forceDeleteConfirm': '確定要強制刪除這張照片嗎？此動作無法復原，將一併移除相關的分類與收藏紀錄。',
      'admin.forceDeleteFailed': '強制刪除失敗',
      'admin.forceDeleted': '已強制刪除該照片',

      // 後端錯誤碼（對應 appError 的第三個參數）
      'error.INVALID_FIELDS': '欄位未填寫正確',
      'error.INVALID_NAME': '名稱格式錯誤',
      'error.NAME_TOO_LONG': '名稱不可超過 100 字',
      'error.INVALID_CATEGORIES': '分類格式錯誤',
      'error.INVALID_URL': '網址錯誤',
      'error.URL_REQUIRED': '網址為必填',
      'error.INVALID_ID': 'ID 格式錯誤',
      'error.INVALID_PHOTO_ID': 'photo id 格式錯誤',
      'error.INVALID_COLLECTION_ID': 'collection id 格式錯誤',
      'error.INVALID_UNSPLASH_ID': '無效的 unsplashId 格式',
      'error.INVALID_PAGE': '頁數只能是正整數',
      'error.INVALID_PAGINATION': '頁數(page)和每頁筆數(limit)只能是正整數',
      'error.LIMIT_TOO_LARGE': '每頁筆數(limit)不能大於100',
      'error.INVALID_SORT': '排序只能是 latest 或 popular',
      'error.SEARCH_KEYWORD_REQUIRED': '請輸入搜尋關鍵字',
      'error.NOTHING_TO_UPDATE': '沒有可更新的欄位',
      'error.PAYLOAD_TOO_LARGE': '傳送的內容太大，請縮小後再試',
      'error.EMAIL_IMMUTABLE': 'Email 不可修改',
      'error.EMAIL_TAKEN': 'Email 已被使用',
      'error.INVALID_CREDENTIALS': '使用者不存在或密碼輸入錯誤',
      'error.PASSWORD_MISMATCH': '兩次輸入的密碼不一致',
      'error.OLD_PASSWORD_WRONG': '舊密碼錯誤',
      'error.NEW_PASSWORD_SAME_AS_OLD': '新密碼不可與舊密碼相同',
      'error.PASSWORD_WRONG': '密碼錯誤',
      'error.RESET_LINK_INVALID': '重設連結無效或已過期',
      'error.PASSWORD_NOT_SET': '此帳號使用 Google 登入，無需修改密碼。',
      'error.DELETE_LINK_INVALID': '連結無效或已過期，請重新寄送確認信',
      'error.DELETE_REQUIRES_PASSWORD': '請輸入密碼以確認刪除帳號',
      'error.MAIL_SEND_FAILED': '確認信寄送失敗，請稍後再試',
      'error.GOOGLE_LOGIN_DISABLED': '目前沒有開放 Google 登入',
      'error.GOOGLE_LOGIN_FAILED': 'Google 登入失敗，請再試一次',
      'error.GOOGLE_LOGIN_CANCELLED': '你已取消 Google 登入',
      'error.GOOGLE_EMAIL_NOT_VERIFIED': '你的 Google 帳號 Email 尚未驗證，無法登入',
      'error.GOOGLE_EMAIL_EXISTS': '此 Email 已使用一般方式註冊，請改用密碼登入。',
      'error.UNAUTHORIZED': '請先登入',
      'error.TOKEN_INVALID': '登入狀態無效，請重新登入',
      'error.TOKEN_EXPIRED': '登入已過期，請重新登入',
      'error.ACCOUNT_BANNED': '您的帳號已被停權，如有疑問請聯絡管理者',
      'error.FORBIDDEN': '您沒有權限執行此操作',
      'error.CANNOT_BAN_SELF': '無法停權自己的帳號',
      'error.CANNOT_BAN_ADMIN': '無法停權管理者帳號',
      'error.CANNOT_DELETE_ADMIN': '不可刪除管理者帳號',
      'error.USER_NOT_FOUND': '查無此使用者',
      'error.NOT_FOUND': '查無此資料',
      'error.ROUTE_NOT_FOUND': '查無此頁面',
      'error.COLLECTION_LIMIT_REACHED': '最多只能有 10 個收藏庫',
      'error.COLLECTION_NAME_TAKEN': '已有同名的收藏庫',
      'error.ALREADY_IN_COLLECTION': '不可重複加入',
      'error.ALREADY_SHARED': '你已經分享過這張照片了',
      'error.FILE_REQUIRED': '請選擇要上傳的圖片',
      'error.FILE_TOO_LARGE': '圖片不可超過 5 MB',
      'error.INVALID_FILE_TYPE': '只能上傳 JPEG、PNG 或 WebP 圖片',
      'error.IMAGE_DIMENSIONS_TOO_LARGE': '圖片尺寸太大，請縮小後再上傳',
      'error.ORIGIN_URL_REQUIRED': '非原創作品請填寫來源連結',
      'error.INVALID_ORIGIN_URL': '來源連結必須是 https:// 開頭的有效網址',
      'error.INVALID_NOTE': '備註不可超過 500 字，且不可含 < >',
      'error.UPLOAD_DAILY_LIMIT_REACHED': '24 小時內的上傳數量已達上限，請稍後再試',
      'error.UPLOAD_TOTAL_LIMIT_REACHED': '你上傳的照片已達上限，請先刪除舊的再上傳',
      'error.INVALID_REPORT_REASON': '請選擇檢舉原因',
      'error.INVALID_REPORT_DETAIL': '說明不可超過 500 字，且不可含 < >',
      'error.CANNOT_REPORT_OWN_PHOTO': '不能檢舉自己的照片',
      'error.ALREADY_REPORTED': '你已經檢舉過這張照片了',
      'error.PHOTO_DATA_INCOMPLETE': '這張照片目前的資料不完整，暫時無法分享，請稍後再試',
      'error.UNSPLASH_PHOTO_NOT_FOUND': '找不到這張圖片',
      'error.UNSPLASH_BUSY': '圖片服務目前較忙碌，請稍後再試',
      'error.UNSPLASH_API_ERROR': '圖片服務發生錯誤，請稍後再試',
      'error.TOO_MANY_REQUESTS': '請求過於頻繁，請稍後再試',
      'error.TOO_MANY_ATTEMPTS': '嘗試次數過多，請稍後再試',
      'error.SERVER_ERROR': '伺服器發生錯誤，請稍後再試'
    },
    en: {
      'title.auth': 'Log in / Sign up | PicShare',
      'title.admin': 'Admin Panel | PicShare',
      'title.profile': 'Profile | PicShare',
      'title.collections': 'My Collections | PicShare',
      'title.changePassword': 'Change Password | PicShare',
      'title.resetPassword': 'Reset Password | PicShare',
      'title.search': 'Search Unsplash Photos | PicShare',
      'title.userPhotos': 'Shared Photos | PicShare',
      'title.privacy': 'Privacy Policy | PicShare',
      'title.terms': 'Terms of Use | PicShare',
      'title.notFound': 'Page Not Found | PicShare',

      'common.cancel': 'Cancel',
      'common.close': 'Close',
      'common.previous': 'Previous',
      'common.next': 'Next',
      'common.paginationAria': 'Page navigation',
      'common.save': 'Save',
      'common.share': 'Share',
      'common.shared': 'Shared',
      'common.download': 'Download',
      'common.search': 'Search',
      'common.loading': 'Loading...',
      'common.searching': 'Searching...',
      'common.networkError': 'Connection error. Please make sure the server is running.',
      'common.partialLoadFailed': 'Part of the page failed to load. Please refresh.',
      'common.confirmDelete': 'Confirm delete',
      'common.listSeparator': ', ',
      'common.photoAlt': 'Photo by {name}',
      'common.createFailed': 'Failed to create',
      'common.deleteFailed': 'Failed to delete',
      'common.removeFailed': 'Failed to remove',
      'common.noPhotoMatch': 'No photos match your search',
      'common.actions': 'Actions',

      'password.label': 'Password',
      'password.old': 'Current password',
      'password.new': 'New password',
      'password.confirm': 'Confirm new password',
      'password.hint': 'At least 8 characters, including both letters and numbers',
      'password.rule': 'Password must be at least 8 characters and include both letters and numbers',
      'password.newRule': 'New password must be at least 8 characters and include both letters and numbers',
      'password.mismatch': "The new passwords don't match",
      'password.backToLogin': 'Back to log in',
      'user.nickname': 'Nickname',

      'nav.share': 'Share photo',
      'nav.findPhotos': 'Find photos',
      'nav.login': 'Log in',
      'nav.register': 'Sign up',
      'nav.profile': 'Profile',
      'nav.collections': 'My collections',
      'nav.mySharedPhotos': 'My shared photos',
      'nav.admin': 'Admin panel',
      'nav.logout': 'Log out',
      'nav.switchLang': 'Language',
      'nav.switchLangAria': 'Switch language',

      'footer.contact': 'Contact us: ',
      'footer.privacy': 'Privacy Policy',
      'footer.terms': 'Terms of Use',

      'share.title': 'Share a photo',
      'share.modeUpload': 'Upload',
      'share.modeUnsplash': 'Paste Unsplash link',
      'share.fileLabel': 'Image',
      'share.fileAria': 'Choose an image',
      'share.removeFile': 'Remove image',
      'share.dropHint': 'Drag and drop an image here, or click to choose a file (JPEG, PNG or WebP, up to 5 MB)',
      'share.dropActive': 'Drop to add the image',
      'share.fileSelected': 'Selected: {name}',
      'share.oneFileOnly': 'You can upload only one image at a time',
      'share.original': 'This is my original work',
      'share.originLabelRequired': 'Source link (required)',
      'share.originLabelOptional': 'Portfolio or other link (optional)',
      'share.declaration': 'If this is not your original work, add the source link and confirm that you have obtained legal authorization from the copyright holder and credited the source.',
      'share.consent': 'By submitting, you agree to our ',
      'share.termsLink': 'Terms of Use',
      'share.consentEnd': '.',
      'share.noteLabel': 'Note (optional)',
      'share.uploading': 'Uploading...',
      'share.urlLabel': 'Unsplash photo URL',
      'share.urlPlaceholder': 'e.g. https://unsplash.com/photos/xxx',
      'share.categoryLabel': 'Categories (separated by spaces)',
      'share.categoryPlaceholder': 'e.g., cat dog bird',
      'share.add': 'Add',
      'share.removeCategory': 'Remove category',
      'share.needCategory': 'Please add at least one category',
      'share.categoryInvalidChars': "Category can't contain < or >",
      'share.categoryTooLong': 'Each category can be up to {max} characters',
      'share.categoryLimit': 'You can add up to {max} categories',
      'share.sharing': 'Sharing...',
      'share.success': 'Shared successfully!',
      'share.failed': 'Failed to share',

      'lightbox.title': 'Photo preview',
      'lightbox.removeFromCollection': 'Remove from collection',
      'lightbox.sharedBy': 'Shared by: ',
      'lightbox.fromUnsplash': 'on',
      'common.fromUnsplash': 'on Unsplash',
      'common.originalWork': 'Original work',
      'common.source': 'Source',
      'lightbox.collect': 'Save',
      'lightbox.collectLogin': 'Log in to save',

      'collect.title': 'Add to collection',
      'collect.newLabel': 'Create a new collection',
      'collect.newPlaceholder': 'Enter a collection name',
      'collect.createAndAdd': 'Create and add',
      'collect.empty': "You haven't created any collections yet",
      'collect.adding': 'Adding...',
      'collect.added': 'Added to collection!',
      'collect.duplicate': 'This photo is already in this collection',
      'collect.addFailed': 'Failed to add',
      'collect.removing': 'Removing...',
      'collect.removed': 'Removed from collection',
      'collect.removeHint': 'Remove from “{name}”',
      'collect.creating': 'Creating...',

      'home.searchPlaceholder': 'Sharer or category',
      'home.sortAria': 'Sort by',
      'home.sortLatest': 'Latest',
      'home.sortPopular': 'Popular',
      'home.allCategories': 'All',
      'home.empty': 'No shared photos yet. Stay tuned!',
      'home.unshare': 'Unshare',
      'home.unshareConfirm': "Are you sure you want to unshare this photo? This can't be undone.",
      'home.unsharing': 'Unsharing...',
      'home.unshareFailed': 'Failed to unshare',
      'home.savedByTitle': 'Saved by {count} people. Click to save.',
      'home.savedByTitle_one': 'Saved by 1 person. Click to save.',
      'home.savedByCollectedTitle': 'Saved by {count} people, including you. Click to add to another collection.',
      'home.savedByCollectedTitle_one': 'Saved by you. Click to add to another collection.',
      'home.savedByLoginTitle': 'Saved by {count} people. Log in to save.',
      'home.savedByLoginTitle_one': 'Saved by 1 person. Log in to save.',

      'search.heading': 'Search Unsplash',
      'search.placeholder': 'Keyword, e.g. Long-tailed Tit',
      'search.keywordRequired': 'Please enter a search keyword',
      'search.idleHint': 'Search Unsplash by keyword, then share the photos you like here.',
      'search.noResults': 'No photos found for "{q}". Try a different keyword.',

      'auth.login': 'Log in',
      'auth.register': 'Sign up',
      'auth.noAccount': "Don't have an account? ",
      'auth.haveAccount': 'Already have an account? ',
      'auth.forgotLink': 'Forgot password?',
      'auth.or': 'or',
      'auth.googleLogin': 'Log in with Google',
      'auth.googleRegister': 'Sign up with Google',
      'auth.agreeRegister': 'By signing up, you agree to our ',
      'auth.agreeGoogle': 'By continuing with Google, you agree to our ',
      'auth.agreeAnd': ' and ',
      'auth.forgotHeading': 'Forgot password',
      'auth.forgotHint': "We'll send a password reset link to this email",
      'auth.sendReset': 'Send reset email',
      'auth.resetEmailSent': 'If this email is registered, a password reset link has been sent. Please check your inbox.',
      'auth.remembered': 'Remembered your password? ',
      'auth.emailRequired': 'Email is required',
      'auth.invalidEmail': 'Invalid email format',
      'auth.passwordRequired': 'Password is required',
      'auth.loggingIn': 'Logging in...',
      'auth.loginFailed': 'Login failed',
      'auth.nameRequired': 'Nickname is required',
      'auth.nameInvalidChars': "Nickname can't contain < or >",
      'auth.confirmPassword': 'Confirm password',
      'auth.passwordMismatch': "Passwords don't match",
      'auth.registering': 'Signing up...',
      'auth.registerFailed': 'Sign-up failed',
      'auth.registerSuccess': 'Account created successfully',
      'auth.sending': 'Sending...',
      'auth.sendFailed': 'Failed to send. Please try again later.',

      'profile.heading': 'Profile',
      'profile.emailReadonly': 'Email is read-only',
      'profile.nameEmpty': "Nickname can't be empty",
      'profile.save': 'Save changes',
      'profile.changePassword': 'Change password',
      'profile.dangerZone': 'Danger zone',
      'profile.deleteWarning': "Once you delete your account, all your shared photos, collections, and saved items will be permanently deleted. This can't be undone.",
      'profile.deleteAccount': 'Delete account',
      'profile.confirmPassword': 'Enter your password to confirm',
      'profile.deleteMailInfo': "We'll email you a confirmation link. Click it within 15 minutes, then click “Confirm delete” to delete your account.",
      'profile.deleteSendMail': 'Send confirmation email',
      'profile.deleteMailSent': 'Confirmation email sent. Please check your inbox (valid for 15 minutes).',
      'profile.deleteMailConfirm': 'Click “Confirm delete” and your account and all its data will be permanently deleted.',
      'profile.noPasswordNote': "You log in to this account with Google, so there's no need to change your password.",
      'profile.loadFailed': 'Failed to load profile',
      'profile.saving': 'Saving...',
      'profile.saveFailed': 'Failed to save. Please try again later.',
      'profile.saved': 'Saved successfully',
      'profile.enterPassword': 'Please enter your password',
      'profile.deleteConfirm': "Are you sure you want to delete your account? This can't be undone, and all your shared photos, collections, and saved items will be permanently deleted.",
      'profile.deleteFailed': 'Failed to delete. Please try again later.',
      'profile.deleted': 'Account deleted. Redirecting to the home page...',

      'changePassword.heading': 'Change password',
      'changePassword.submit': 'Update password',
      'changePassword.back': 'Back to profile',
      'changePassword.needOld': 'Please enter your current password',
      'changePassword.updating': 'Updating...',
      'changePassword.updateFailed': 'Failed to update. Please try again later.',
      'changePassword.updateSuccess': 'Password updated successfully',

      'resetPassword.heading': 'Reset password',
      'resetPassword.submit': 'Reset password',
      'resetPassword.invalidLink': 'Invalid link. Please request a new password reset.',
      'resetPassword.resetting': 'Resetting...',
      'resetPassword.resetFailed': 'Reset failed. Please request a new password reset.',
      'resetPassword.successRedirect': 'Password reset successfully. Redirecting to the login page...',

      'collections.heading': 'My collections',
      'collections.new': 'New collection',
      'collections.nameRequired': 'Please enter a collection name',
      'collections.nameInvalidChars': "Collection name can't contain < or >",
      'common.breadcrumbHome': 'Home',
      'common.breadcrumbAria': 'Breadcrumb',
      'collections.rename': 'Edit',
      'collections.renameTitle': 'Rename collection',
      'collections.renameFailed': 'Failed to rename',
      'collections.delete': 'Delete this collection',
      'collections.deleteKeepsPhotos': "The photos won't be deleted, but their saved records will be removed.",
      'collections.create': 'Create',
      'collections.noPhotos': 'No photos yet',
      'collections.photoCount': '{count} photos',
      'collections.photoCount_one': '1 photo',
      'collections.emptyList': 'You haven\'t created any collections yet. Click "New collection" in the top right to start saving photos!',
      'collections.emptyCollection': 'This collection has no photos yet',
      'collections.loadFailed': 'Failed to load collections',
      'collections.loadPhotosFailed': 'Failed to load photos',
      'collections.removePhoto': 'Remove from collection',
      'collections.removeConfirm': 'Are you sure you want to remove this photo from the collection?',
      'collections.deleteConfirm': 'Are you sure you want to delete the collection "{name}"? This can\'t be undone.',

      'userPhotos.heading': 'Shared photos',
      'userPhotos.own': 'My shared photos',
      'userPhotos.other': "{name}'s shared photos",
      'notFound.heading': 'Page not found',
      'notFound.message': 'Please check that the address is correct. The page may also have been removed.',
      'notFound.backHome': 'Back to home',
      'photo.heading': 'Photo details',
      'photo.breadcrumb': 'Photo',
      'photo.backHome': 'Back to home',
      'photo.notFound': "We couldn't find this photo. It may have been unshared.",
      'photo.unshared': 'Photo unshared. Redirecting to the home page...',
      'photo.savedBy': 'Saved by {count} people',
      'photo.savedBy_one': 'Saved by 1 person',
      'photo.sharedAt': 'Shared on {date}',
      'photo.note': 'Note',
      'photo.moreOptions': 'More options',
      'photo.report': 'Report',
      'photo.edit': 'Edit details',
      'editPhoto.title': 'Edit details',
      'editPhoto.save': 'Save',
      'editPhoto.saving': 'Saving...',
      'editPhoto.failed': 'Failed to save',
      'report.title': 'Report this photo',
      'report.reasonLabel': 'Reason',
      'report.reason.copyright': 'Copyright or other rights infringement',
      'report.reason.inappropriate': 'Inappropriate content (sexual, violent, illegal, etc.)',
      'report.reason.other': 'Other',
      'report.detailLabel': 'Details (optional)',
      'report.submit': 'Submit report',
      'report.submitting': 'Submitting...',
      'report.success': "We've received your report and will review it as soon as we can. Thank you for your help.",
      'report.failed': 'Failed to submit the report',
      'userPhotos.missingUserId': "Missing user ID. Can't load shared photos.",
      'userPhotos.ownEmpty': "You haven't shared any photos yet",
      'userPhotos.shareFirst': 'Share your first photo',
      'userPhotos.otherEmpty': "This user hasn't shared any photos yet",

      'admin.heading': 'Admin panel',
      'admin.tabsAria': 'Admin panel tabs',
      'admin.tabUsers': 'Users',
      'admin.tabPhotos': 'Photos',
      'admin.tabReports': 'Reports',
      'adminReports.colCount': 'Times reported',
      'adminReports.colReports': 'Reports',
      'adminReports.count': 'Reported {count} times',
      'adminReports.count_one': 'Reported 1 time',
      'adminReports.latest': 'Latest: {date}',
      'adminReports.reason.copyright': 'Copyright',
      'adminReports.reason.inappropriate': 'Inappropriate',
      'adminReports.reason.other': 'Other',
      'adminReports.noDetail': '(No details)',
      'adminReports.takedown': 'Take down',
      'adminReports.dismiss': 'Dismiss',
      'adminReports.dismissConfirm': 'Dismiss the reports on this photo? The photo will stay shared.',
      'adminReports.dismissed': 'Reports dismissed',
      'adminReports.dismissFailed': 'Failed to dismiss',
      'adminReports.loadFailed': 'Failed to load reports',
      'adminReports.empty': 'No reports to review',
      'adminReports.paginationAria': 'Reports pagination',
      'admin.usersKeyword': 'Search by nickname',
      'admin.statusAll': 'All statuses',
      'admin.statusActive': 'Active',
      'admin.statusBanned': 'Banned',
      'admin.colRole': 'Role',
      'admin.colRegistered': 'Registered',
      'admin.colStatus': 'Status',
      'admin.colPhoto': 'Photo',
      'admin.colCategories': 'Categories',
      'admin.colSharer': 'Shared by',
      'admin.colSharedAt': 'Shared on',
      'admin.usersPaginationAria': 'Users pagination',
      'admin.photosPaginationAria': 'Photos pagination',
      'admin.photosKeyword': 'Search by sharer or category',
      'admin.allCategories': 'All categories',
      'admin.exportCsv': 'Export deletion log (CSV)',
      'admin.badgeBanned': 'Banned',
      'admin.badgeActive': 'Active',
      'admin.ban': 'Ban',
      'admin.unban': 'Unban',
      'admin.paginationInfo': 'Showing {start} - {end} of {total}',
      'admin.loadUsersFailed': 'Failed to load users',
      'admin.noUsers': 'No users match your search',
      'admin.banConfirm': 'Are you sure you want to ban this user? They will no longer be able to log in.',
      'admin.banFailed': 'Failed to ban',
      'admin.unbanFailed': 'Failed to unban',
      'admin.banned': 'User banned',
      'admin.unbanned': 'User unbanned',
      'admin.loadPhotosFailed': 'Failed to load photos',
      'admin.exportFailed': 'Failed to export',
      'admin.forceDelete': 'Force delete',
      'admin.forceDeleteTitle': 'Force delete photo',
      'admin.forceDeleteReason': 'Reason for deletion (optional)',
      'admin.forceDeleteReasonPlaceholder': 'e.g. copyright infringement, spam...',
      'admin.forceDeleteConfirm': "Are you sure you want to force delete this photo? This can't be undone. Related categories and saved records will also be removed.",
      'admin.forceDeleteFailed': 'Failed to force delete',
      'admin.forceDeleted': 'Photo force-deleted',

      // Backend error codes (the third argument of appError)
      'error.INVALID_FIELDS': 'Some fields are missing or invalid',
      'error.INVALID_NAME': 'Invalid name',
      'error.NAME_TOO_LONG': 'Name can be at most 100 characters',
      'error.INVALID_CATEGORIES': 'Invalid categories',
      'error.INVALID_URL': 'Invalid URL',
      'error.URL_REQUIRED': 'URL is required',
      'error.INVALID_ID': 'Invalid ID',
      'error.INVALID_PHOTO_ID': 'Invalid photo ID',
      'error.INVALID_COLLECTION_ID': 'Invalid collection ID',
      'error.INVALID_UNSPLASH_ID': 'Invalid Unsplash ID',
      'error.INVALID_PAGE': 'Page must be a positive integer',
      'error.INVALID_PAGINATION': 'Page and limit must be positive integers',
      'error.LIMIT_TOO_LARGE': 'Limit cannot be greater than 100',
      'error.INVALID_SORT': 'Sort must be either latest or popular',
      'error.SEARCH_KEYWORD_REQUIRED': 'Please enter a search keyword',
      'error.NOTHING_TO_UPDATE': 'Nothing to update',
      'error.PAYLOAD_TOO_LARGE': 'The request is too large. Please reduce its size and try again.',
      'error.EMAIL_IMMUTABLE': "Email can't be changed",
      'error.EMAIL_TAKEN': 'This email is already in use',
      'error.INVALID_CREDENTIALS': 'Incorrect email or password',
      'error.PASSWORD_MISMATCH': "Passwords don't match",
      'error.OLD_PASSWORD_WRONG': 'Current password is incorrect',
      'error.NEW_PASSWORD_SAME_AS_OLD': 'The new password must be different from the current one',
      'error.PASSWORD_WRONG': 'Incorrect password',
      'error.RESET_LINK_INVALID': 'This reset link is invalid or has expired',
      'error.PASSWORD_NOT_SET': "You log in to this account with Google, so there's no need to change your password.",
      'error.DELETE_LINK_INVALID': 'This link is invalid or has expired. Please request a new email.',
      'error.DELETE_REQUIRES_PASSWORD': 'Please enter your password to confirm account deletion.',
      'error.MAIL_SEND_FAILED': 'Failed to send the email. Please try again later.',
      'error.GOOGLE_LOGIN_DISABLED': "Google login isn't available right now.",
      'error.GOOGLE_LOGIN_FAILED': 'Google login failed. Please try again.',
      'error.GOOGLE_LOGIN_CANCELLED': 'You canceled Google login.',
      'error.GOOGLE_EMAIL_NOT_VERIFIED': "Your Google account email isn't verified, so you can't log in.",
      'error.GOOGLE_EMAIL_EXISTS': 'This email is already registered. Please log in with your password.',
      'error.UNAUTHORIZED': 'Please log in first',
      'error.TOKEN_INVALID': 'Your session is invalid. Please log in again.',
      'error.TOKEN_EXPIRED': 'Your session has expired. Please log in again.',
      'error.ACCOUNT_BANNED': 'Your account has been suspended. Please contact an administrator if you have questions.',
      'error.FORBIDDEN': "You don't have permission to do this",
      'error.CANNOT_BAN_SELF': "You can't suspend your own account",
      'error.CANNOT_BAN_ADMIN': "You can't suspend an administrator account",
      'error.CANNOT_DELETE_ADMIN': "Administrator accounts can't be deleted",
      'error.USER_NOT_FOUND': 'User not found',
      'error.NOT_FOUND': 'Not found',
      'error.ROUTE_NOT_FOUND': 'Page not found',
      'error.COLLECTION_LIMIT_REACHED': 'You can have up to 10 collections',
      'error.COLLECTION_NAME_TAKEN': 'You already have a collection with this name',
      'error.ALREADY_IN_COLLECTION': 'Already in this collection',
      'error.ALREADY_SHARED': "You've already shared this photo",
      'error.FILE_REQUIRED': 'Please choose an image to upload',
      'error.FILE_TOO_LARGE': 'The image must be 5 MB or smaller',
      'error.INVALID_FILE_TYPE': 'Only JPEG, PNG or WebP images are allowed',
      'error.IMAGE_DIMENSIONS_TOO_LARGE': 'The image dimensions are too large. Please resize it and try again.',
      'error.ORIGIN_URL_REQUIRED': 'Please provide the source link if this is not your original work',
      'error.INVALID_ORIGIN_URL': 'The source link must be a valid URL starting with https://',
      'error.INVALID_NOTE': 'The note can be up to 500 characters and cannot contain < or >',
      'error.UPLOAD_DAILY_LIMIT_REACHED': "You've reached the upload limit for the past 24 hours. Please try again later.",
      'error.UPLOAD_TOTAL_LIMIT_REACHED': "You've reached the maximum number of uploaded photos. Please delete some before uploading more.",
      'error.INVALID_REPORT_REASON': 'Please choose a reason for the report.',
      'error.INVALID_REPORT_DETAIL': 'The details can be up to 500 characters and cannot contain < or >',
      'error.CANNOT_REPORT_OWN_PHOTO': "You can't report your own photo.",
      'error.ALREADY_REPORTED': "You've already reported this photo.",
      'error.PHOTO_DATA_INCOMPLETE': "This photo's data is incomplete and can't be shared right now. Please try again later.",
      'error.UNSPLASH_PHOTO_NOT_FOUND': 'This photo could not be found.',
      'error.UNSPLASH_BUSY': 'The image service is busy. Please try again later.',
      'error.UNSPLASH_API_ERROR': 'The image service ran into an error. Please try again later.',
      'error.TOO_MANY_REQUESTS': 'Too many requests. Please try again later.',
      'error.TOO_MANY_ATTEMPTS': 'Too many attempts. Please try again later.',
      'error.SERVER_ERROR': 'Something went wrong on our end. Please try again later.'
    }
  };

  const LANGUAGES = [
    { code: 'zh', label: '繁體中文' },
    { code: 'en', label: 'English' }
  ];

  const HTML_LANG_MAP = { zh: 'zh-Hant', en: 'en' };

  const DATE_FORMATS = {
    zh: { locale: 'zh-Hant', options: { year: 'numeric', month: '2-digit', day: '2-digit' } },
    en: { locale: 'en-US', options: { year: 'numeric', month: 'short', day: 'numeric' } }
  };

  function isValidLang(code) {
    return LANGUAGES.some((l) => l.code === code);
  }

  function htmlLangFor(lang) {
    return HTML_LANG_MAP[lang] || lang;
  }

  function detectBrowserLang() {
    const candidates = navigator.languages && navigator.languages.length
      ? navigator.languages
      : [navigator.language];

    for (const raw of candidates) {
      if (!raw) continue;
      const primary = raw.toLowerCase().split('-')[0];
      if (isValidLang(primary)) return primary;
    }

    return 'en';
  }

  function getLang() {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isValidLang(stored) ? stored : detectBrowserLang();
  }

  function t(key, vars) {
    const dict = STRINGS[getLang()];
    const pluralStr = vars && vars.count === 1 ? dict[`${key}_one`] : undefined;
    let str = pluralStr ?? dict[key] ?? STRINGS[DEFAULT_LANG][key] ?? key;

    if (vars) {
      Object.keys(vars).forEach((name) => {
        str = str.replace(new RegExp(`\\{${name}\\}`, 'g'), () => String(vars[name]));
      });
    }

    return str;
  }

  // 後端錯誤回應 { code, message } → 依目前語言翻譯；沒有對應的 code 時退回後端 message，再退回 fallbackKey
  function apiMessage(body, fallbackKey) {
    const key = body && body.code ? `error.${body.code}` : null;
    if (key && (STRINGS[getLang()][key] || STRINGS[DEFAULT_LANG][key])) {
      return t(key);
    }

    return (body && body.message) || t(fallbackKey);
  }

  function formatDate(isoString) {
    const { locale, options } = DATE_FORMATS[getLang()];
    return new Date(isoString).toLocaleDateString(locale, options);
  }

  function applyI18n(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    root.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
    });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
  }

  const CHECK_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="flex-shrink-0" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0"/></svg>';

  function renderLangControls() {
    const lang = getLang();

    document.querySelectorAll('[data-lang-list]').forEach((menu) => {
      menu.innerHTML = '';
      LANGUAGES.forEach((item) => {
        const isCurrent = item.code === lang;
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dropdown-item lang-submenu-item d-flex align-items-center justify-content-between gap-3';
        btn.classList.toggle('is-current', isCurrent);
        if (isCurrent) btn.setAttribute('aria-current', 'true');
        btn.setAttribute('data-lang-option', item.code);
        btn.lang = htmlLangFor(item.code);

        const label = document.createElement('span');
        label.textContent = item.label;
        btn.appendChild(label);
        if (isCurrent) btn.insertAdjacentHTML('beforeend', CHECK_ICON);

        btn.addEventListener('click', () => {
          if (!isCurrent) setLang(item.code);
        });
        li.appendChild(btn);
        menu.appendChild(li);
      });
    });

    document.querySelectorAll('[data-lang-submenu-toggle]').forEach((toggle) => {
      if (toggle.dataset.wired) return;
      toggle.dataset.wired = 'true';
      toggle.addEventListener('click', (event) => {
        // 擋掉冒泡，避免 Bootstrap 把整個使用者選單一起關掉
        event.stopPropagation();
        const submenu = toggle.parentElement.querySelector('.lang-submenu');
        toggle.setAttribute('aria-expanded', String(submenu.classList.toggle('show')));
      });
    });
  }

  // 已顯示在畫面上的訊息（alert、狀態列）是翻譯後的純文字，切換語言時依原本語言反查 key 再重新翻譯
  const MESSAGE_SELECTOR = '[id$="alert-message"], [id$="status"]';

  function retranslateMessages(fromLang, toLang) {
    const textToKey = new Map();
    Object.entries(STRINGS[fromLang]).forEach(([key, text]) => {
      if (text.includes('{')) return;

      const known = textToKey.get(text);
      if (known === undefined) {
        textToKey.set(text, key);
      } else if (known !== null && STRINGS[toLang][known] !== STRINGS[toLang][key]) {
        // 同一段文字對應到翻譯不同的 key，無法確定是哪一個，略過
        textToKey.set(text, null);
      }
    });

    document.querySelectorAll(MESSAGE_SELECTOR).forEach((el) => {
      const key = textToKey.get(el.textContent.trim());
      if (key) el.textContent = t(key);
    });
  }

  function setLang(lang) {
    const normalized = isValidLang(lang) ? lang : DEFAULT_LANG;
    const previous = getLang();
    localStorage.setItem(STORAGE_KEY, normalized);
    document.documentElement.lang = htmlLangFor(normalized);
    if (previous !== normalized) retranslateMessages(previous, normalized);
    applyI18n();
    renderLangControls();
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: getLang() } }));
  }

  document.documentElement.lang = htmlLangFor(getLang());
  applyI18n();
  renderLangControls();

  // 使用者選單關閉時，一併收起語言子選單
  document.addEventListener('hide.bs.dropdown', () => {
    document.querySelectorAll('.lang-submenu.show').forEach((menu) => {
      menu.classList.remove('show');
      menu.parentElement.querySelector('[data-lang-submenu-toggle]').setAttribute('aria-expanded', 'false');
    });
  });

  return { getLang, setLang, t, apiMessage, formatDate, applyI18n, renderLangControls };
})();

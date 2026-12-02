// 編輯自己的照片（photo.html）：來源連結、備註、分類。對外只有 window.openEditPhotoModal(photo)，
// 由詳情頁「⋯」選單的「編輯資訊」呼叫；儲存成功後發出 photoupdated 事件，帶著更新後的整筆照片資料。
// 輸入規則和分享視窗（share.js）一致：分類用空白分隔、不分大小寫去重、不可含 < >；
// 來源連結只接受 https，非原創一定要有；備註最多 500 字、不可含 < >。
// 是否原創是上傳時的著作權聲明，這裡不能改。來源連結與備註只有上傳的照片才有，Unsplash 來源的照片只顯示分類
(async function () {
  await window.partialsReady;

  const modalEl = document.getElementById('editPhotoModal');
  const formEl = document.getElementById('edit-photo-form');
  const uploadFieldsEl = document.getElementById('edit-photo-upload-fields');
  const originUrlEl = document.getElementById('edit-photo-origin-url');
  const originRequiredEl = document.getElementById('edit-origin-label-required');
  const originOptionalEl = document.getElementById('edit-origin-label-optional');
  const noteEl = document.getElementById('edit-photo-note');
  const inputEl = document.getElementById('edit-category-input');
  const addBtn = document.getElementById('edit-category-add-btn');
  const listEl = document.getElementById('edit-category-list');
  const submitBtn = document.getElementById('edit-photo-submit-btn');

  // 要和後端 config/constants.js 一致：分類數量、備註長度、出處連結長度；單一分類長度見 utils/validUtils.js
  const CATEGORY_MAX_COUNT = 10;
  const CATEGORY_MAX_LENGTH = 100;
  const NOTE_MAX_LENGTH = 500;
  const ORIGIN_URL_MAX_LENGTH = 2048;

  const { show: showAlert, hide: hideAlert } = createAlert('edit-photo', 'mt-2 mb-0');
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);

  let currentPhoto = null;
  let categories = [];
  let isSubmitting = false;

  const isUpload = () => isUploadPhoto(currentPhoto);
  const sameCategories = (a, b) =>
    a.map((name) => name.toLowerCase()).sort().join('\n') === b.map((name) => name.toLowerCase()).sort().join('\n');

  function renderCategories() {
    listEl.innerHTML = categories
      .map(
        (name) => `
          <span class="badge text-bg-secondary d-flex align-items-center gap-1">
            ${escapeHtml(name)}
            <button type="button" class="btn-close btn-close-white btn-close-sm" data-category="${escapeHtml(name)}" aria-label="${escapeHtml(i18n.t('share.removeCategory'))}"></button>
          </span>
        `
      )
      .join('');
  }

  // 回傳 false 代表輸入的分類不合法（已顯示提示），呼叫端不該繼續往下走。規則同 share.js 的 addCategory：
  // 含 < > 或太長時整批不加入、文字留在輸入框；超過數量上限時能加幾個加幾個，其餘丟掉
  function addCategory() {
    const names = inputEl.value.split(/\s+/).filter(Boolean);
    if (names.some((name) => /[<>]/.test(name))) {
      showAlert(i18n.t('share.categoryInvalidChars'));
      return false;
    }
    if (names.some((name) => name.length > CATEGORY_MAX_LENGTH)) {
      showAlert(i18n.t('share.categoryTooLong', { max: CATEGORY_MAX_LENGTH }));
      return false;
    }

    let added = false;
    let hitLimit = false;
    names.forEach((name) => {
      const isDuplicate = categories.some((c) => c.toLowerCase() === name.toLowerCase());
      if (isDuplicate) return;
      if (categories.length >= CATEGORY_MAX_COUNT) {
        hitLimit = true;
        return;
      }
      categories.push(name);
      added = true;
    });

    inputEl.value = '';
    if (added) {
      renderCategories();
      hideAlert();
    }
    if (hitLimit) {
      showAlert(i18n.t('share.categoryLimit', { max: CATEGORY_MAX_COUNT }));
      return false;
    }
    return true;
  }

  addBtn.addEventListener('click', addCategory);
  inputEl.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addCategory();
  });

  listEl.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-category]');
    if (!button) return;
    categories = categories.filter((name) => name !== button.dataset.category);
    renderCategories();
  });

  // 來源連結與備註的檢查，回傳錯誤訊息或 null；規則同 share.js 的 validateUploadFields
  function validateUploadFields() {
    const originUrl = originUrlEl.value.trim();
    if (!currentPhoto.is_original && originUrl === '') return i18n.t('error.ORIGIN_URL_REQUIRED');
    if (originUrl !== '') {
      let isHttps = false;
      try {
        const url = new URL(originUrl);
        isHttps = url.protocol === 'https:' && !url.username && !url.password;
      } catch {
        isHttps = false;
      }
      if (!isHttps || originUrl.length > ORIGIN_URL_MAX_LENGTH) return i18n.t('error.INVALID_ORIGIN_URL');
    }

    const note = noteEl.value.trim();
    if (note.length > NOTE_MAX_LENGTH || /[<>]/.test(note)) return i18n.t('error.INVALID_NOTE');

    return null;
  }

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    // 防連點：送出中直接略過，連按 Enter 或快速連點都只會送出一次
    if (isSubmitting || !currentPhoto) return;

    // 輸入框裡打了字但還沒按「新增」，送出時一併視為要加入的分類
    if (!addCategory()) return;

    if (categories.length === 0) {
      showAlert(i18n.t('share.needCategory'));
      return;
    }

    if (isUpload()) {
      const error = validateUploadFields();
      if (error) {
        showAlert(error);
        return;
      }
    }

    // 只送有變動的欄位；全部都沒變就不送請求，直接關閉
    const changes = {};
    if (!sameCategories(categories, currentPhoto.categories || [])) changes.customCategories = categories;
    if (isUpload()) {
      const note = noteEl.value.trim();
      const originUrl = originUrlEl.value.trim();
      if (note !== (currentPhoto.note || '')) changes.note = note;
      if (originUrl !== (currentPhoto.origin_url || '')) changes.originUrl = originUrl;
    }
    if (Object.keys(changes).length === 0) {
      modal.hide();
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    showAlert(i18n.t('editPhoto.saving'), 'secondary');
    try {
      const response = await fetch(`/api/v1/shared-photos/${encodeURIComponent(currentPhoto.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...window.auth.getAuthHeader()
        },
        body: JSON.stringify(changes)
      });
      const body = await response.json();

      if (!response.ok) {
        showAlert(i18n.apiMessage(body, 'editPhoto.failed'));
        return;
      }

      document.dispatchEvent(new CustomEvent('photoupdated', { detail: { photo: body.data } }));
      modal.hide();
    } catch (error) {
      showAlert(i18n.t('common.networkError'));
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
    }
  });

  window.openEditPhotoModal = (photo) => {
    currentPhoto = photo;
    categories = [...(photo.categories || [])];
    inputEl.value = '';
    hideAlert();

    // 來源連結與備註：只有上傳的照片；連結標籤依原創與否顯示「必填」或「選填」
    uploadFieldsEl.classList.toggle('d-none', !isUpload());
    originRequiredEl.classList.toggle('d-none', Boolean(photo.is_original));
    originOptionalEl.classList.toggle('d-none', !photo.is_original);
    originUrlEl.value = photo.origin_url || '';
    noteEl.value = photo.note || '';

    renderCategories();
    modal.show();
  };

  modalEl.addEventListener('hidden.bs.modal', () => {
    currentPhoto = null;
    categories = [];
    inputEl.value = '';
    originUrlEl.value = '';
    noteEl.value = '';
    hideAlert();
    renderCategories();
  });
})();

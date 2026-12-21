(async function () {
  await window.partialsReady;

  const collectModalEl = document.getElementById('collectModal');
  const collectListEl = document.getElementById('collect-list');
  const collectNewNameEl = document.getElementById('collect-new-name');
  const collectNewBtn = document.getElementById('collect-new-btn');
  const collectLimitHintEl = document.getElementById('collect-limit-hint');

  let currentPhotoId = null;
  // 目前清單：{ photoId, added: 這張照片所在的收藏庫 id }
  let currentView = null;
  // 送出中的列（照片:收藏庫），回應回來之前不能再點（防連點）；關掉視窗再打開也一樣擋住
  const pendingRows = new Set();

  // 每人的收藏庫上限，要和 controllers/collections.js 的 collectCount 檢查一致
  const COLLECTION_LIMIT = 10;

  const { show: showAlert, hide: hideAlert } = createAlert('collect', 'mt-2 mb-0');

  // 每一列：名稱靠左，狀態圖示固定在最右邊（還沒加入是「＋」，已加入是「打勾」），兩種狀態圖示在同一個位置。
  // 已加入的列再點一次會移出；滑鼠移上去時打勾換成「－」（樣式在 style.css）
  const icon = (className, path) => `
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="collect-item-icon ${className}" viewBox="0 0 16 16" aria-hidden="true">
                <path d="${path}"/>
              </svg>`;
  const ICON_ADD = icon('text-secondary', 'M8 2a.5.5 0 0 1 .5.5v5h5a.5.5 0 0 1 0 1h-5v5a.5.5 0 0 1-1 0v-5h-5a.5.5 0 0 1 0-1h5v-5A.5.5 0 0 1 8 2');
  const ICON_ADDED =
    icon('collect-icon-added text-success', 'M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0') +
    icon('collect-icon-remove text-danger', 'M2 8a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11A.5.5 0 0 1 2 8');

  const rowKey = (photoId, collectionId) => `${photoId}:${collectionId}`;
  const findRow = (collectionId) =>
    collectListEl.querySelector(`button[data-collection-id="${CSS.escape(collectionId)}"]`);

  function setRowState(button, added) {
    const { name } = button.dataset;
    button.setAttribute('aria-pressed', String(added));
    button.title = added ? i18n.t('collect.removeHint', { name }) : name;
    button.querySelector('.collect-item-state').innerHTML = added ? ICON_ADDED : ICON_ADD;
  }

  function rowHtml(collection) {
    return `
            <button
              type="button"
              class="list-group-item list-group-item-action collect-item"
              data-collection-id="${escapeHtml(collection.id)}"
              data-name="${escapeHtml(collection.name)}"
            >
              <span class="text-truncate">${escapeHtml(collection.name)}</span>
              <span class="collect-item-state d-inline-flex flex-shrink-0"></span>
            </button>
          `;
  }

  async function loadCollections() {
    const photoId = currentPhotoId;
    currentView = null;
    collectListEl.innerHTML = `<div class="text-muted small">${i18n.t('common.loading')}</div>`;
    const response = await fetch(
      `/api/v1/users/me/collections?photoId=${encodeURIComponent(photoId)}`,
      { headers: { ...window.auth.getAuthHeader() } }
    );
    const body = await response.json();

    // 等回應的期間視窗可能已經關掉或換成別張照片
    if (photoId !== currentPhotoId) return;

    if (!response.ok) {
      collectListEl.innerHTML = '';
      showAlert(i18n.apiMessage(body, 'collections.loadFailed'));
      return;
    }

    // 已達收藏庫上限就不能再建立新的，停用輸入並在下方說明（照片仍可收進現有的收藏庫）
    const atLimit = body.data.length >= COLLECTION_LIMIT;
    collectNewNameEl.disabled = atLimit;
    if (atLimit) collectNewBtn.disabled = true;
    collectLimitHintEl.classList.toggle('d-none', !atLimit);

    if (body.data.length === 0) {
      collectListEl.innerHTML = `<div class="text-muted small">${i18n.t('collect.empty')}</div>`;
      return;
    }

    currentView = {
      photoId,
      added: new Set(body.data.filter((c) => c.hasPhoto).map((c) => c.id))
    };
    collectListEl.innerHTML = body.data.map(rowHtml).join('');
    for (const collection of body.data) {
      const row = findRow(collection.id);
      setRowState(row, collection.hasPhoto);
      row.disabled = pendingRows.has(rowKey(photoId, collection.id));
    }
  }

  // 伺服器那邊狀態改變後：更新清單與目前的列，回傳這張照片還在不在任何收藏庫
  function applyMembership(view, collectionId, added) {
    // 視窗關掉又重開同一張照片時，以畫面上最新的那份清單為準
    const target = currentView && currentView.photoId === view.photoId ? currentView : view;
    if (added) target.added.add(collectionId);
    else target.added.delete(collectionId);

    if (target === currentView) {
      const row = findRow(collectionId);
      if (row) {
        setRowState(row, added);
        // 剛點完滑鼠還停在上面，先顯示結果（打勾或＋），移開後再停上來才顯示「－」
        row.dataset.fresh = '';
      }
    }
    return target.added.size > 0;
  }

  function notify(type, detail) {
    document.dispatchEvent(new CustomEvent(type, { detail }));
  }

  async function addPhotoToCollection(view, collectionId) {
    const { photoId } = view;
    showAlert(i18n.t('collect.adding'), 'secondary');
    const response = await fetch(
      `/api/v1/users/me/collections/${collectionId}/favorites`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...window.auth.getAuthHeader()
        },
        body: JSON.stringify({ photoId })
      }
    );
    const body = await response.json();

    // 409：已經在這個收藏庫裡了，畫面一樣改成已加入
    if (!response.ok && response.status !== 409) {
      showAlert(i18n.apiMessage(body, 'collect.addFailed'));
      return;
    }
    if (response.ok) showAlert(i18n.t('collect.added'), 'success');
    else showAlert(i18n.t('collect.duplicate'));
    applyMembership(view, collectionId, true);
    notify('photocollected', { photoId, collectionId });
  }

  async function removePhotoFromCollection(view, collectionId) {
    const { photoId } = view;
    showAlert(i18n.t('collect.removing'), 'secondary');
    const response = await fetch(
      `/api/v1/users/me/collections/${collectionId}/favorites/${photoId}`,
      { method: 'DELETE', headers: { ...window.auth.getAuthHeader() } }
    );
    const body = await response.json();

    // 404：本來就不在這個收藏庫了（例如在別的分頁移出過），畫面一樣改成未加入
    if (!response.ok && response.status !== 404) {
      showAlert(i18n.apiMessage(body, 'common.removeFailed'));
      return;
    }
    showAlert(i18n.t('collect.removed'), 'success');
    const stillCollected = applyMembership(view, collectionId, false);
    notify('photouncollected', { photoId, collectionId, stillCollected });
  }

  // 點一列：沒加入就加入，已加入就移出
  async function toggleCollection(collectionId) {
    const view = currentView;
    if (!view) return;
    const key = rowKey(view.photoId, collectionId);
    if (pendingRows.has(key)) return;

    const row = findRow(collectionId);
    const hadFocus = row && row === document.activeElement;
    pendingRows.add(key);
    if (row) row.disabled = true;
    try {
      if (view.added.has(collectionId)) await removePhotoFromCollection(view, collectionId);
      else await addPhotoToCollection(view, collectionId);
    } catch (error) {
      showAlert(i18n.t('common.networkError'));
    } finally {
      pendingRows.delete(key);
      const current = currentView && currentView.photoId === view.photoId ? findRow(collectionId) : null;
      if (current) {
        current.disabled = false;
        if (hadFocus) current.focus();
      }
    }
  }

  collectListEl.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-collection-id]');
    if (!button) return;
    // 雙擊的第二下不算：回應很快時它會落在回應之後，把剛加入的又移出去（鍵盤操作的 detail 是 0）
    if (event.detail > 1) return;
    toggleCollection(button.dataset.collectionId);
  });

  collectListEl.addEventListener('mouseout', (event) => {
    const button = event.target.closest('button[data-fresh]');
    if (button && !button.contains(event.relatedTarget)) delete button.dataset.fresh;
  });

  let isCreatingCollection = false;

  collectNewNameEl.addEventListener('input', () => {
    collectNewBtn.disabled = collectNewNameEl.value.trim() === '';
  });

  collectNewNameEl.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (!collectNewBtn.disabled) collectNewBtn.click();
  });

  collectNewBtn.addEventListener('click', async () => {
    if (isCreatingCollection) return;
    const name = collectNewNameEl.value.trim();
    if (!name) return;
    // 和收藏庫頁的新增／改名一致，在前端先擋下，不要等後端回「名稱格式錯誤」
    if (/[<>]/.test(name)) {
      showAlert(i18n.t('collections.nameInvalidChars'));
      return;
    }

    isCreatingCollection = true;
    collectNewBtn.disabled = true;
    showAlert(i18n.t('collect.creating'), 'secondary');
    try {
      const response = await fetch('/api/v1/users/me/collections', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...window.auth.getAuthHeader()
        },
        body: JSON.stringify({ name })
      });
      const body = await response.json();

      if (!response.ok) {
        showAlert(i18n.apiMessage(body, 'common.createFailed'));
        return;
      }

      collectNewNameEl.value = '';
      await loadCollections();
      await toggleCollection(body.data.id);
    } catch (error) {
      showAlert(i18n.t('common.networkError'));
    } finally {
      isCreatingCollection = false;
      collectNewBtn.disabled = collectNewNameEl.value.trim() === '';
    }
  });

  collectModalEl.addEventListener('hidden.bs.modal', () => {
    hideAlert();
    collectNewNameEl.value = '';
    collectNewNameEl.disabled = false;
    collectNewBtn.disabled = true;
    collectLimitHintEl.classList.add('d-none');
    currentPhotoId = null;
    currentView = null;
  });

  window.openCollectModal = async (photoId) => {
    if (!window.auth.isLoggedIn()) {
      window.auth.redirectToLogin();
      return;
    }
    currentPhotoId = photoId;
    hideAlert();
    bootstrap.Modal.getOrCreateInstance(collectModalEl).show();
    await loadCollections();
  };
})();

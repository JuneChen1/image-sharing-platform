(async function () {
  await window.partialsReady;

  if (!window.auth.isLoggedIn()) {
    window.auth.redirectToLogin();
    return;
  }
  if (!window.auth.isAdmin()) {
    window.location.href = '/';
    return;
  }

  const { formatDate } = i18n;

  // ---------- Tabs ----------
  const tabUsersBtn = document.getElementById('tab-users-btn');
  const tabPhotosBtn = document.getElementById('tab-photos-btn');
  const tabReportsBtn = document.getElementById('tab-reports-btn');
  const TABS = {
    users: { button: tabUsersBtn, pane: document.getElementById('users-pane') },
    photos: { button: tabPhotosBtn, pane: document.getElementById('photos-pane') },
    reports: { button: tabReportsBtn, pane: document.getElementById('reports-pane') }
  };

  function showTab(tab) {
    Object.entries(TABS).forEach(([name, { button, pane }]) => {
      button.classList.toggle('btn-dark', name === tab);
      button.classList.toggle('btn-outline-dark', name !== tab);
      pane.classList.toggle('d-none', name !== tab);
    });
  }

  tabUsersBtn.addEventListener('click', () => showTab('users'));
  tabPhotosBtn.addEventListener('click', () => showTab('photos'));
  tabReportsBtn.addEventListener('click', () => showTab('reports'));

  // ---------- Users management ----------
  const usersSearchForm = document.getElementById('users-search-form');
  const usersKeywordInput = document.getElementById('users-keyword-input');
  const usersBannedFilter = document.getElementById('users-banned-filter');
  const usersStatusEl = document.getElementById('users-status');
  const usersTableBody = document.getElementById('users-table-body');
  const usersPaginationEl = document.getElementById('users-pagination');
  const usersPaginationInfoEl = document.getElementById('users-pagination-info');
  const usersAlert = createAlert('users');

  const USERS_LIMIT = 10;
  let currentUsersKeyword = '';
  let currentUsersBanned = '';
  let currentUsersPage = 1;

  function setUsersStatus(text) {
    usersStatusEl.textContent = text;
  }

  function renderUsersTable(users) {
    const selfId = window.auth.getUserId();

    usersTableBody.innerHTML = users
      .map((user) => {
        const isSelf = user.id === selfId;
        const isAdminUser = user.role === 'ADMIN';
        const statusBadge = user.is_banned
          ? `<span class="admin-badge admin-badge-danger">${i18n.t('admin.badgeBanned')}</span>`
          : `<span class="admin-badge admin-badge-success">${i18n.t('admin.badgeActive')}</span>`;
        const roleCell = isAdminUser
          ? '<span class="admin-badge admin-badge-admin">ADMIN</span>'
          : escapeHtml(user.role);

        let actionCell = '';
        if (!isAdminUser && !isSelf) {
          actionCell = user.is_banned
            ? `<button type="button" class="admin-action-btn text-dark" data-unban-id="${escapeHtml(user.id)}">${i18n.t('admin.unban')}</button>`
            : `<button type="button" class="admin-action-btn text-danger" data-ban-id="${escapeHtml(user.id)}">${i18n.t('admin.ban')}</button>`;
        }

        // data-label 給手機版的卡片排版用（CSS 用 attr(data-label) 顯示欄位名稱）
        return `
          <tr>
            <td data-label="${escapeHtml(i18n.t('user.nickname'))}">${escapeHtml(user.name)}</td>
            <td data-label="Email">${escapeHtml(user.email)}</td>
            <td data-label="${escapeHtml(i18n.t('admin.colRole'))}">${roleCell}</td>
            <td data-label="${escapeHtml(i18n.t('admin.colRegistered'))}">${formatDate(user.created_at)}</td>
            <td data-label="${escapeHtml(i18n.t('admin.colStatus'))}">${statusBadge}</td>
            <td>${actionCell}</td>
          </tr>
        `;
      })
      .join('');
  }

  async function fetchAndRenderUsers(page, keepAlert = false) {
    setUsersStatus(i18n.t('common.loading'));
    if (!keepAlert) usersAlert.hide();

    const params = new URLSearchParams({ page, limit: USERS_LIMIT });
    if (currentUsersKeyword) params.set('keyword', currentUsersKeyword);
    if (currentUsersBanned) params.set('banned', currentUsersBanned);

    try {
      const response = await fetch(`/api/v1/admin/users?${params.toString()}`, {
        headers: window.auth.getAuthHeader()
      });
      const body = await response.json();

      if (!response.ok) {
        setUsersStatus('');
        usersAlert.show(i18n.apiMessage(body, 'admin.loadUsersFailed'));
        return;
      }

      currentUsersPage = page;

      if (body.data.users.length === 0) {
        usersTableBody.innerHTML = '';
        usersPaginationEl.innerHTML = '';
        usersPaginationInfoEl.textContent = '';
        setUsersStatus(i18n.t('admin.noUsers'));
        return;
      }

      setUsersStatus('');
      renderUsersTable(body.data.users);
      const usersStart = (page - 1) * USERS_LIMIT + 1;
      const usersEnd = usersStart + body.data.users.length - 1;
      usersPaginationInfoEl.textContent = i18n.t('admin.paginationInfo', { start: usersStart, end: usersEnd, total: body.data.pagination.total });
      usersPaginationEl.innerHTML = buildPaginationHtml(page, body.data.pagination.total_pages);
    } catch (error) {
      setUsersStatus('');
      usersAlert.show(i18n.t('common.networkError'));
    }
  }

  usersSearchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    currentUsersKeyword = usersKeywordInput.value.trim();
    currentUsersBanned = usersBannedFilter.value;
    fetchAndRenderUsers(1);
  });

  usersTableBody.addEventListener('click', async (event) => {
    const banBtn = event.target.closest('button[data-ban-id]');
    const unbanBtn = event.target.closest('button[data-unban-id]');
    if (!banBtn && !unbanBtn) return;

    const id = banBtn ? banBtn.dataset.banId : unbanBtn.dataset.unbanId;
    const isBanAction = Boolean(banBtn);

    if (isBanAction && !window.confirm(i18n.t('admin.banConfirm'))) return;

    try {
      const response = await fetch(`/api/v1/admin/users/${id}/${isBanAction ? 'ban' : 'unban'}`, {
        method: 'PATCH',
        headers: window.auth.getAuthHeader()
      });
      const body = await response.json();

      if (!response.ok) {
        usersAlert.show(i18n.apiMessage(body, isBanAction ? 'admin.banFailed' : 'admin.unbanFailed'));
        return;
      }

      usersAlert.show(i18n.t(isBanAction ? 'admin.banned' : 'admin.unbanned'), 'success');
      await fetchAndRenderUsers(1, true);
    } catch (error) {
      usersAlert.show(i18n.t('common.networkError'));
    }
  });

  usersPaginationEl.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-page]');
    if (!link) return;
    event.preventDefault();

    const pageItem = link.closest('.page-item');
    if (pageItem.classList.contains('disabled') || pageItem.classList.contains('active')) return;

    fetchAndRenderUsers(Number(link.dataset.page));
  });

  // ---------- Shared photos management ----------
  const photosSearchForm = document.getElementById('photos-search-form');
  const photosKeywordInput = document.getElementById('photos-keyword-input');
  const photosCategoryFilter = document.getElementById('photos-category-filter');
  const photosStatusEl = document.getElementById('photos-status');
  const photosTableBody = document.getElementById('photos-table-body');
  const photosPaginationEl = document.getElementById('photos-pagination');
  const photosPaginationInfoEl = document.getElementById('photos-pagination-info');
  const exportDeletedPhotosBtn = document.getElementById('export-deleted-photos-btn');
  const photosAlert = createAlert('photos');

  const PHOTOS_LIMIT = 10;
  let currentPhotosKeyword = '';
  let currentPhotosCategory = '';
  let currentPhotos = [];
  let currentPhotosPage = 1;

  function setPhotosStatus(text) {
    photosStatusEl.textContent = text;
  }

  async function loadCategoryFilter() {
    try {
      const response = await fetch('/api/v1/categories');
      const body = await response.json();
      if (!response.ok) return;

      photosCategoryFilter.innerHTML =
        `<option value="" data-i18n="admin.allCategories">${i18n.t('admin.allCategories')}</option>` +
        body.data.map((category) => `<option value="${escapeHtml(category.name)}">${escapeHtml(category.name)}</option>`).join('');
    } catch (error) {
      // 分類下拉選單載入失敗不影響主要列表功能
    }
  }

  function renderPhotosTable(photos) {
    photosTableBody.innerHTML = photos
      .map(
        (photo) => `
          <tr>
            <td data-label="${escapeHtml(i18n.t('admin.colPhoto'))}">
              <img
                src="${escapeHtml(photo.image_url)}"
                alt="${escapeHtml(i18n.t('common.photoAlt', { name: photoAuthorName(photo) }))}"
                data-photo-id="${escapeHtml(photo.id)}"
                class="lightbox-trigger admin-photo-thumb"
              />
            </td>
            <td data-label="${escapeHtml(i18n.t('admin.colCategories'))}">${(photo.categories || []).map(escapeHtml).join(i18n.t('common.listSeparator'))}</td>
            <td data-label="${escapeHtml(i18n.t('admin.colSharer'))}">
              <a href="/user-shared-photos.html?userId=${escapeHtml(photo.user_id)}">${escapeHtml(photo.user_name)}</a>
            </td>
            <td data-label="${escapeHtml(i18n.t('admin.colSharedAt'))}">${formatDate(photo.created_at)}</td>
            <td>
              <button type="button" class="admin-action-btn text-danger" data-force-delete-id="${escapeHtml(photo.id)}">${i18n.t('admin.forceDelete')}</button>
            </td>
          </tr>
        `
      )
      .join('');
  }

  async function fetchAndRenderPhotos(page, keepAlert = false) {
    setPhotosStatus(i18n.t('common.loading'));
    if (!keepAlert) photosAlert.hide();

    const params = new URLSearchParams({ page, limit: PHOTOS_LIMIT });
    if (currentPhotosKeyword) params.set('q', currentPhotosKeyword);
    if (currentPhotosCategory) params.set('category', currentPhotosCategory);

    try {
      const response = await fetch(`/api/v1/shared-photos?${params.toString()}`);
      const body = await response.json();

      if (!response.ok) {
        setPhotosStatus('');
        photosAlert.show(i18n.apiMessage(body, 'admin.loadPhotosFailed'));
        return;
      }

      currentPhotosPage = page;

      if (body.data.length === 0) {
        photosTableBody.innerHTML = '';
        photosPaginationEl.innerHTML = '';
        photosPaginationInfoEl.textContent = '';
        setPhotosStatus(i18n.t('common.noPhotoMatch'));
        return;
      }

      setPhotosStatus('');
      currentPhotos = body.data;
      renderPhotosTable(body.data);
      const photosStart = (page - 1) * PHOTOS_LIMIT + 1;
      const photosEnd = photosStart + body.data.length - 1;
      photosPaginationInfoEl.textContent = i18n.t('admin.paginationInfo', { start: photosStart, end: photosEnd, total: body.pagination.total });
      const totalPages = Math.ceil(body.pagination.total / body.pagination.limit);
      photosPaginationEl.innerHTML = buildPaginationHtml(page, totalPages);
    } catch (error) {
      setPhotosStatus('');
      photosAlert.show(i18n.t('common.networkError'));
    }
  }

  photosSearchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    currentPhotosKeyword = photosKeywordInput.value.trim();
    currentPhotosCategory = photosCategoryFilter.value;
    fetchAndRenderPhotos(1);
  });

  exportDeletedPhotosBtn.addEventListener('click', async () => {
    exportDeletedPhotosBtn.disabled = true;
    try {
      const response = await fetch('/api/v1/admin/deleted-shared-photos/export', {
        headers: window.auth.getAuthHeader()
      });

      if (!response.ok) {
        const body = await response.json();
        photosAlert.show(i18n.apiMessage(body, 'admin.exportFailed'));
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'deleted-shared-photos.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      photosAlert.show(i18n.t('common.networkError'));
    } finally {
      exportDeletedPhotosBtn.disabled = false;
    }
  });

  photosTableBody.addEventListener('click', async (event) => {
    const img = event.target.closest('img[data-photo-id]');
    if (img) {
      const photo = currentPhotos.find((p) => p.id === img.dataset.photoId);
      if (!photo) return;

      window.openLightbox({
        imageUrl: photo.image_url,
        photo,
        categories: photo.categories,
        sharerId: photo.user_id,
        sharerName: photo.user_name
      });
      return;
    }

    const deleteBtn = event.target.closest('button[data-force-delete-id]');
    if (!deleteBtn) return;

    openForceDeleteModal(deleteBtn.dataset.forceDeleteId, 'photos');
  });

  // 「強制刪除」的原因視窗：照片管理與檢舉管理兩個頁籤共用，source 記下是從哪個頁籤開的，
  // 成功或失敗的提示就顯示在那個頁籤，完成後兩邊的清單都重新載入
  const forceDeleteReasonModalEl = document.getElementById('forceDeleteReasonModal');
  const forceDeleteReasonForm = document.getElementById('force-delete-reason-form');
  const forceDeleteReasonInput = document.getElementById('force-delete-reason-input');
  let forceDeleteTargetId = null;
  let forceDeleteSource = 'photos';

  function openForceDeleteModal(photoId, source) {
    forceDeleteTargetId = photoId;
    forceDeleteSource = source;
    forceDeleteReasonInput.value = '';
    bootstrap.Modal.getOrCreateInstance(forceDeleteReasonModalEl).show();
  }

  forceDeleteReasonForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!forceDeleteTargetId) return;

    if (!window.confirm(i18n.t('admin.forceDeleteConfirm'))) return;

    const alertForSource = forceDeleteSource === 'reports' ? reportsAlert : photosAlert;
    try {
      const response = await fetch(`/api/v1/admin/shared-photos/${forceDeleteTargetId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...window.auth.getAuthHeader()
        },
        body: JSON.stringify({ reason: forceDeleteReasonInput.value.trim() })
      });
      const body = await response.json();

      if (!response.ok) {
        alertForSource.show(i18n.apiMessage(body, 'admin.forceDeleteFailed'));
        return;
      }

      bootstrap.Modal.getOrCreateInstance(forceDeleteReasonModalEl).hide();
      alertForSource.show(i18n.t('admin.forceDeleted'), 'success');
      // 照片被刪掉了，它的檢舉也跟著不見，兩個清單都要更新
      await Promise.all([fetchAndRenderPhotos(1, true), fetchAndRenderReports(currentReportsPage, true)]);
    } catch (error) {
      alertForSource.show(i18n.t('common.networkError'));
    }
  });

  forceDeleteReasonModalEl.addEventListener('hidden.bs.modal', () => {
    forceDeleteReasonForm.reset();
    forceDeleteTargetId = null;
  });

  photosPaginationEl.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-page]');
    if (!link) return;
    event.preventDefault();

    const pageItem = link.closest('.page-item');
    if (pageItem.classList.contains('disabled') || pageItem.classList.contains('active')) return;

    fetchAndRenderPhotos(Number(link.dataset.page));
  });

  // ---------- Reports management ----------
  // 一列是一張被檢舉的照片，底下列出這張照片所有待處理的檢舉；管理者可以「下架」或「駁回」
  const reportsStatusEl = document.getElementById('reports-status');
  const reportsTableBody = document.getElementById('reports-table-body');
  const reportsPaginationEl = document.getElementById('reports-pagination');
  const reportsPaginationInfoEl = document.getElementById('reports-pagination-info');
  const reportsBadgeEl = document.getElementById('reports-badge');
  const reportsAlert = createAlert('reports');

  const REPORTS_LIMIT = 10;
  const REPORT_REASON_KEYS = {
    copyright: 'adminReports.reason.copyright',
    inappropriate: 'adminReports.reason.inappropriate',
    other: 'adminReports.reason.other'
  };
  let currentReportsPage = 1;
  // 同一時間最新一次請求才算數（切換語言、下架後的重新載入可能比較晚回來）
  let latestReportsRequest = 0;

  function setReportsStatus(text) {
    reportsStatusEl.textContent = text;
  }

  // 頁籤上的紅色數字：待處理的照片數，沒有就不顯示
  function renderReportsBadge(total) {
    reportsBadgeEl.textContent = total;
    reportsBadgeEl.classList.toggle('d-none', !total);
  }

  function reportItemHtml(report) {
    const reason = i18n.t(REPORT_REASON_KEYS[report.reason] ?? REPORT_REASON_KEYS.other);
    const detail = report.detail
      ? escapeHtml(report.detail)
      : `<span class="text-muted">${escapeHtml(i18n.t('adminReports.noDetail'))}</span>`;

    return `
      <li class="admin-report-item">
        <div class="d-flex flex-wrap align-items-center gap-2">
          <span class="admin-badge admin-badge-danger">${escapeHtml(reason)}</span>
          <span class="small text-muted">${escapeHtml(report.reporter_name)} · ${formatDate(report.created_at)}</span>
        </div>
        <div class="admin-report-detail">${detail}</div>
      </li>
    `;
  }

  // 分享者欄：名稱，加上來源（原創、轉載的出處連結）與備註，方便判斷侵權
  function uploaderCellHtml(photo) {
    let sourceHtml = '';
    if (photo.source_type === 'upload') {
      sourceHtml = photo.is_original
        ? escapeHtml(i18n.t('common.originalWork'))
        : `${escapeHtml(i18n.t('common.source'))}：<a href="${escapeHtml(photo.origin_url)}" ${originLinkAttrs}>${escapeHtml(photo.origin_url)}</a>`;
    } else {
      sourceHtml = 'Unsplash';
    }

    // 外面包一層 div：手機版的 td 是 flex 排版，沒有它這幾行會變成橫向並排
    return `
      <div>
        <a href="/user-shared-photos.html?userId=${encodeURIComponent(photo.user_id)}">${escapeHtml(photo.user_name)}</a>
        <div class="small text-muted text-break">${sourceHtml}</div>
        ${photo.note ? `<div class="small text-muted text-break">${escapeHtml(photo.note)}</div>` : ''}
      </div>
    `;
  }

  function renderReportsTable(photos) {
    reportsTableBody.innerHTML = photos
      .map(
        (photo) => `
          <tr>
            <td data-label="${escapeHtml(i18n.t('admin.colPhoto'))}">
              <a href="/photos/${encodeURIComponent(photo.id)}" target="_blank" rel="noopener">
                <img
                  src="${escapeHtml(photo.image_url)}"
                  alt="${escapeHtml(i18n.t('common.photoAlt', { name: photo.user_name }))}"
                  class="admin-photo-thumb"
                />
              </a>
            </td>
            <td data-label="${escapeHtml(i18n.t('adminReports.colCount'))}">
              <div>
                <div class="fw-semibold">${escapeHtml(i18n.t('adminReports.count', { count: photo.open_count }))}</div>
                <div class="small text-muted">${escapeHtml(i18n.t('adminReports.latest', { date: formatDate(photo.latest_report_at) }))}</div>
              </div>
            </td>
            <td data-label="${escapeHtml(i18n.t('adminReports.colReports'))}">
              <ul class="admin-report-list list-unstyled mb-0">${photo.reports.map(reportItemHtml).join('')}</ul>
            </td>
            <td data-label="${escapeHtml(i18n.t('admin.colSharer'))}">${uploaderCellHtml(photo)}</td>
            <td>
              <div class="d-flex flex-wrap gap-2">
                <button type="button" class="admin-action-btn text-danger" data-report-takedown-id="${escapeHtml(photo.id)}">${escapeHtml(i18n.t('adminReports.takedown'))}</button>
                <button type="button" class="admin-action-btn text-dark" data-report-dismiss-id="${escapeHtml(photo.id)}">${escapeHtml(i18n.t('adminReports.dismiss'))}</button>
              </div>
            </td>
          </tr>
        `
      )
      .join('');
  }

  async function fetchAndRenderReports(page, keepAlert = false) {
    const requestId = ++latestReportsRequest;
    setReportsStatus(i18n.t('common.loading'));
    if (!keepAlert) reportsAlert.hide();

    const params = new URLSearchParams({ page, limit: REPORTS_LIMIT });
    try {
      const response = await fetch(`/api/v1/admin/reports?${params.toString()}`, {
        headers: window.auth.getAuthHeader()
      });
      const body = await response.json();
      if (requestId !== latestReportsRequest) return;

      if (!response.ok) {
        setReportsStatus('');
        reportsAlert.show(i18n.apiMessage(body, 'adminReports.loadFailed'));
        return;
      }

      const { photos, pagination } = body.data;
      renderReportsBadge(pagination.total);

      // 處理掉最後一頁的最後一張之後，這一頁會變空：退到新的最後一頁
      if (photos.length === 0 && page > 1) {
        await fetchAndRenderReports(Math.max(1, pagination.total_pages), true);
        return;
      }

      currentReportsPage = page;

      if (photos.length === 0) {
        reportsTableBody.innerHTML = '';
        reportsPaginationEl.innerHTML = '';
        reportsPaginationInfoEl.textContent = '';
        setReportsStatus(i18n.t('adminReports.empty'));
        return;
      }

      setReportsStatus('');
      renderReportsTable(photos);
      const start = (page - 1) * REPORTS_LIMIT + 1;
      const end = start + photos.length - 1;
      reportsPaginationInfoEl.textContent = i18n.t('admin.paginationInfo', { start, end, total: pagination.total });
      reportsPaginationEl.innerHTML = buildPaginationHtml(page, pagination.total_pages);
    } catch (error) {
      if (requestId !== latestReportsRequest) return;
      setReportsStatus('');
      reportsAlert.show(i18n.t('common.networkError'));
    }
  }

  reportsTableBody.addEventListener('click', async (event) => {
    // 下架：沿用「強制刪除」的原因視窗，刪除時這張照片的檢舉會一起刪除
    const takedownBtn = event.target.closest('button[data-report-takedown-id]');
    if (takedownBtn) {
      openForceDeleteModal(takedownBtn.dataset.reportTakedownId, 'reports');
      return;
    }

    // 駁回：照片保留，這張照片目前待處理的檢舉都標成已駁回
    const dismissBtn = event.target.closest('button[data-report-dismiss-id]');
    if (!dismissBtn || dismissBtn.disabled) return;
    if (!window.confirm(i18n.t('adminReports.dismissConfirm'))) return;

    // 防連點：送出中停用按鈕
    dismissBtn.disabled = true;
    try {
      const response = await fetch(
        `/api/v1/admin/shared-photos/${encodeURIComponent(dismissBtn.dataset.reportDismissId)}/reports/dismiss`,
        { method: 'PATCH', headers: window.auth.getAuthHeader() }
      );
      const body = await response.json();

      // 404 通常是已經被處理過（例如另一個管理者先駁回或下架），清單重新載入就會更新
      if (!response.ok) {
        reportsAlert.show(i18n.apiMessage(body, 'adminReports.dismissFailed'));
        if (response.status === 404) await fetchAndRenderReports(currentReportsPage, true);
        else dismissBtn.disabled = false;
        return;
      }

      reportsAlert.show(i18n.t('adminReports.dismissed'), 'success');
      await fetchAndRenderReports(currentReportsPage, true);
    } catch (error) {
      reportsAlert.show(i18n.t('common.networkError'));
      dismissBtn.disabled = false;
    }
  });

  reportsPaginationEl.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-page]');
    if (!link) return;
    event.preventDefault();

    const pageItem = link.closest('.page-item');
    if (pageItem.classList.contains('disabled') || pageItem.classList.contains('active')) return;

    fetchAndRenderReports(Number(link.dataset.page));
  });

  // 切到這個頁籤時重新載入（別的地方可能剛處理過，例如照片管理的強制刪除）
  tabReportsBtn.addEventListener('click', () => fetchAndRenderReports(currentReportsPage, true));

  // ---------- Unsplash quota ----------
  const unsplashQuotaEl = document.getElementById('unsplash-quota');
  const QUOTA_LOW_THRESHOLD = 10;
  let lastQuota = null;

  function renderUnsplashQuota() {
    if (!lastQuota) {
      unsplashQuotaEl.textContent = '';
      return;
    }

    const { limit, remaining, checkedAt } = lastQuota;
    // 伺服器重啟後在還沒呼叫過 Unsplash 前，三個欄位都是 null
    if (limit === null || remaining === null) {
      unsplashQuotaEl.textContent = i18n.t('admin.quotaUnknown');
      unsplashQuotaEl.title = i18n.t('admin.quotaUnknownTitle');
      unsplashQuotaEl.classList.add('text-muted');
      unsplashQuotaEl.classList.remove('text-danger');
      return;
    }

    const locale = i18n.getLang() === 'zh' ? 'zh-Hant' : 'en-US';
    unsplashQuotaEl.textContent = i18n.t('admin.quota', { remaining, limit });
    unsplashQuotaEl.title = i18n.t('admin.quotaTitle', {
      time: new Date(checkedAt).toLocaleString(locale)
    });
    const isLow = remaining <= QUOTA_LOW_THRESHOLD;
    unsplashQuotaEl.classList.toggle('text-danger', isLow);
    unsplashQuotaEl.classList.toggle('text-muted', !isLow);
  }

  async function loadUnsplashQuota() {
    try {
      const response = await fetch('/api/v1/admin/unsplash-quota', {
        headers: window.auth.getAuthHeader()
      });
      if (!response.ok) return;
      const body = await response.json();
      lastQuota = body.data;
      renderUnsplashQuota();
    } catch (error) {
      // 額度只是參考資訊，載入失敗就不顯示，不打擾管理員
    }
  }

  tabPhotosBtn.addEventListener('click', loadUnsplashQuota);

  // ---------- Init ----------
  document.addEventListener('langchange', () => {
    fetchAndRenderUsers(currentUsersPage, true);
    fetchAndRenderPhotos(currentPhotosPage, true);
    fetchAndRenderReports(currentReportsPage, true);
    renderUnsplashQuota();
  });

  loadUnsplashQuota();
  await fetchAndRenderUsers(1);
  await loadCategoryFilter();
  await fetchAndRenderPhotos(1);
  // 一進後台就載入，頁籤上的待處理數字才看得到
  await fetchAndRenderReports(1);
})();

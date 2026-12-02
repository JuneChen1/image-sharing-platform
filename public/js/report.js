// 檢舉照片的視窗（photo.html）。對外只有 window.openReportModal(photoId)，由詳情頁「⋯」選單的「檢舉」呼叫
(async function () {
  await window.partialsReady;

  const modalEl = document.getElementById('reportModal');
  const formEl = document.getElementById('report-form');
  const fieldsEl = document.getElementById('report-fields');
  const detailEl = document.getElementById('report-detail');
  const cancelBtn = document.getElementById('report-cancel-btn');
  const submitBtn = document.getElementById('report-submit-btn');
  const doneBtn = document.getElementById('report-done-btn');

  const { show: showAlert, hide: hideAlert } = createAlert('report', 'mt-3 mb-0');
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);

  let currentPhotoId = null;
  let isSubmitting = false;

  // 回到最初的樣子：沒選原因、說明清空、顯示表單與「取消／送出」
  function resetForm() {
    formEl.reset();
    hideAlert();
    fieldsEl.classList.remove('d-none');
    cancelBtn.classList.remove('d-none');
    submitBtn.classList.remove('d-none');
    doneBtn.classList.add('d-none');
    submitBtn.disabled = false;
  }

  // 送出成功：收起表單，只留成功訊息和「關閉」
  function showSuccess() {
    fieldsEl.classList.add('d-none');
    cancelBtn.classList.add('d-none');
    submitBtn.classList.add('d-none');
    doneBtn.classList.remove('d-none');
    showAlert(i18n.t('report.success'), 'success');
  }

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    // 防連點：送出中直接略過，連按 Enter 或快速連點都只會送出一次
    if (isSubmitting) return;

    const reason = formEl.querySelector('input[name="report-reason"]:checked')?.value;
    if (!reason) {
      showAlert(i18n.t('error.INVALID_REPORT_REASON'));
      return;
    }

    // 和後端一致（說明不可含 < >），先在前端擋下
    const detail = detailEl.value.trim();
    if (/[<>]/.test(detail)) {
      showAlert(i18n.t('error.INVALID_REPORT_DETAIL'));
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    showAlert(i18n.t('report.submitting'), 'secondary');
    try {
      const response = await fetch(
        `/api/v1/shared-photos/${encodeURIComponent(currentPhotoId)}/reports`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...window.auth.getAuthHeader()
          },
          body: JSON.stringify({ reason, detail })
        }
      );
      const body = await response.json();

      if (!response.ok) {
        // 已經檢舉過（409）、照片已被取消分享（404）等，直接顯示後端的錯誤訊息，表單保留
        showAlert(i18n.apiMessage(body, 'report.failed'));
        return;
      }

      showSuccess();
    } catch (error) {
      showAlert(i18n.t('common.networkError'));
    } finally {
      isSubmitting = false;
      // 成功後送出鈕已經收起來；失敗時恢復，讓使用者可以再試
      submitBtn.disabled = false;
    }
  });

  window.openReportModal = (photoId) => {
    // 訪客先去登入，登入後會回到這一頁
    if (!window.auth.isLoggedIn()) {
      window.auth.redirectToLogin();
      return;
    }

    currentPhotoId = photoId;
    resetForm();
    modal.show();
  };

  modalEl.addEventListener('hidden.bs.modal', () => {
    currentPhotoId = null;
    resetForm();
  });
})();

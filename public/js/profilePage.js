(async function () {
  await window.partialsReady;

  if (!window.auth.isLoggedIn()) {
    window.auth.redirectToLogin();
    return;
  }

  const profileForm = document.getElementById('profile-form');
  const emailInput = document.getElementById('profile-email');
  const nameInput = document.getElementById('profile-name');
  const nameCountEl = document.getElementById('profile-name-count');
  const nameErrorEl = document.getElementById('profile-name-error');
  const { show: showAlert, hide: hideAlert } = createAlert('profile');

  function updateNameValidation() {
    const value = nameInput.value;
    nameCountEl.textContent = `${value.length}/50`;
    nameErrorEl.classList.toggle('d-none', value.trim().length > 0);
  }

  nameInput.addEventListener('input', updateNameValidation);

  // 原生驗證（required）擋下送出時不會觸發 submit，上一次的提示（例如「儲存成功」）會一直留著；
  // invalid 事件不會冒泡，所以用 capture 在表單上接
  profileForm.addEventListener('invalid', hideAlert, true);

  // 有沒有密碼由後端的 has_password 決定（Google 註冊的帳號沒有密碼）；載入完成前先當作有
  let hasPassword = true;
  const changePasswordLink = document.getElementById('change-password-link');
  const noPasswordNote = document.getElementById('no-password-note');
  const deletePasswordGroup = document.getElementById('delete-password-group');
  const deleteMailInfo = document.getElementById('delete-mail-info');
  const deleteMailConfirm = document.getElementById('delete-mail-confirm');
  const deleteConfirmBtn = document.getElementById('delete-confirm-btn');
  const deleteSendBtn = document.getElementById('delete-send-btn');
  const deleteAccountModalEl = document.getElementById('deleteAccountModal');

  // 沒有密碼的帳號：寄到信箱的確認連結是 /profile.html#delete_token=...。
  // 讀到之後立刻把 # 從網址上拿掉（不要留在網址列與瀏覽紀錄裡）
  let deleteToken = new URLSearchParams(window.location.hash.slice(1)).get('delete_token');
  if (deleteToken) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  // 刪除帳號的三種確認方式：
  //   password：有密碼，輸入密碼
  //   mail-request：沒有密碼（Google 註冊），按「寄送確認信」
  //   mail-confirm：沒有密碼，從信裡的連結回來（網址帶 delete_token），按「確認刪除」
  function getDeleteMode() {
    if (hasPassword) return 'password';
    return deleteToken ? 'mail-confirm' : 'mail-request';
  }

  function applyDeleteMode() {
    const mode = getDeleteMode();
    deletePasswordGroup.classList.toggle('d-none', mode !== 'password');
    deleteMailInfo.classList.toggle('d-none', mode !== 'mail-request');
    deleteMailConfirm.classList.toggle('d-none', mode !== 'mail-confirm');
    deleteConfirmBtn.classList.toggle('d-none', mode === 'mail-request');
    deleteSendBtn.classList.toggle('d-none', mode !== 'mail-request');
  }

  // 沒有密碼：停用「修改密碼」並顯示說明；刪除帳號改用寄信確認
  function applyPasswordMode() {
    changePasswordLink.classList.toggle('disabled', !hasPassword);
    if (hasPassword) {
      changePasswordLink.removeAttribute('aria-disabled');
      changePasswordLink.removeAttribute('tabindex');
    } else {
      changePasswordLink.setAttribute('aria-disabled', 'true');
      changePasswordLink.setAttribute('tabindex', '-1');
    }
    noPasswordNote.classList.toggle('d-none', hasPassword);
    applyDeleteMode();
  }

  async function loadProfile() {
    try {
      const response = await fetch('/api/v1/users/me', {
        headers: window.auth.getAuthHeader()
      });
      const body = await response.json();

      if (!response.ok) {
        showAlert(i18n.apiMessage(body, 'profile.loadFailed'));
        return;
      }

      emailInput.value = body.data.user.email;
      nameInput.value = body.data.user.name;
      updateNameValidation();
      hasPassword = body.data.user.has_password !== false;
      applyPasswordMode();

      // 從確認信的連結回來：直接打開刪除視窗，只剩「確認刪除」一個動作
      if (getDeleteMode() === 'mail-confirm') {
        bootstrap.Modal.getOrCreateInstance(deleteAccountModalEl).show();
      }
    } catch (error) {
      showAlert(i18n.t('common.networkError'));
    }
  }

  loadProfile();

  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();

    // 空白時輸入框下方已經有「暱稱不可為空」，不要再跳一則重複的提示卡片
    if (!name) {
      hideAlert();
      updateNameValidation();
      nameInput.focus();
      return;
    }
    if (/[<>]/.test(name)) {
      showAlert(i18n.t('auth.nameInvalidChars'));
      return;
    }

    showAlert(i18n.t('profile.saving'), 'secondary');
    try {
      const response = await fetch('/api/v1/users/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...window.auth.getAuthHeader()
        },
        body: JSON.stringify({ name })
      });
      const body = await response.json();

      if (!response.ok) {
        showAlert(i18n.apiMessage(body, 'profile.saveFailed'));
        return;
      }

      window.auth.setUserName(body.data.user.name);
      showAlert(i18n.t('profile.saved'), 'success');
    } catch (error) {
      showAlert(i18n.t('common.networkError'));
    }
  });

  const deleteAccountForm = document.getElementById('delete-account-form');
  const deleteAccountPasswordInput = document.getElementById('delete-account-password');
  const deleteAccountSubmitBtns = [deleteConfirmBtn, deleteSendBtn];
  const { show: showDeleteAccountAlert, hide: hideDeleteAccountAlert } =
    createAlert('delete-account');

  function setDeleteBusy(busy) {
    deleteAccountSubmitBtns.forEach((btn) => {
      btn.disabled = busy;
    });
  }

  deleteAccountModalEl.addEventListener('hidden.bs.modal', () => {
    deleteAccountForm.reset();
    hideDeleteAccountAlert();
    setDeleteBusy(false);
  });

  // 寄出確認信。寄出後按鈕維持停用到視窗關閉，避免連按寄出很多封
  async function sendDeleteMail() {
    setDeleteBusy(true);
    hideDeleteAccountAlert();
    try {
      const response = await fetch('/api/v1/users/me/delete-request', {
        method: 'POST',
        // Accept-Language 帶目前的介面語言，確認信用同一種語言寄
        headers: { ...window.auth.getAuthHeader(), 'Accept-Language': i18n.getLang() }
      });
      const body = await response.json();

      if (!response.ok) {
        showDeleteAccountAlert(i18n.apiMessage(body, 'profile.deleteFailed'));
        setDeleteBusy(false);
        return;
      }

      showDeleteAccountAlert(i18n.t('profile.deleteMailSent'), 'success');
    } catch (error) {
      showDeleteAccountAlert(i18n.t('common.networkError'));
      setDeleteBusy(false);
    }
  }

  let isDeletingAccount = false;

  deleteAccountForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isDeletingAccount) return;

    const mode = getDeleteMode();
    if (mode === 'mail-request') {
      await sendDeleteMail();
      return;
    }

    const confirmation =
      mode === 'password'
        ? { password: deleteAccountPasswordInput.value }
        : { delete_token: deleteToken };
    if (mode === 'password' && !confirmation.password) {
      showDeleteAccountAlert(i18n.t('profile.enterPassword'));
      return;
    }

    if (!window.confirm(i18n.t('profile.deleteConfirm'))) return;

    isDeletingAccount = true;
    setDeleteBusy(true);
    hideDeleteAccountAlert();
    try {
      const response = await fetch('/api/v1/users/me', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...window.auth.getAuthHeader()
        },
        body: JSON.stringify(confirmation)
      });
      const body = await response.json();

      if (!response.ok) {
        showDeleteAccountAlert(i18n.apiMessage(body, 'profile.deleteFailed'));
        isDeletingAccount = false;
        setDeleteBusy(false);
        // 確認連結無效或過期：換回「寄送確認信」，讓使用者可以重新申請
        if (body.code === 'DELETE_LINK_INVALID') {
          deleteToken = null;
          applyDeleteMode();
        }
        return;
      }

      window.auth.clearSession();
      showDeleteAccountAlert(i18n.t('profile.deleted'), 'success');
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    } catch (error) {
      showDeleteAccountAlert(i18n.t('common.networkError'));
      isDeletingAccount = false;
      setDeleteBusy(false);
    }
  });
})();

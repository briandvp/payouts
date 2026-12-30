// Módulo de seguridad
// Maneja todas las funcionalidades relacionadas con seguridad (2FA TOTP real, email, contraseña, PIN)

function getSecurityApiUrl() {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return 'http://localhost:3000/api';
    }
    return '/api';
}

function getCurrentUserEmail() {
    return (
        window.configState?.email ||
        localStorage.getItem('userEmailUpdated') ||
        localStorage.getItem('userEmail') ||
        'brian7u7ramdon@gmail.com'
    ).trim().toLowerCase();
}

function getSecurityAuthHeaders() {
    return {
        'Content-Type': 'application/json',
        'X-User-Id': getCurrentUserEmail()
    };
}

function persistLocalTwoFactorCache(enabled) {
    const email = getCurrentUserEmail();
    localStorage.setItem(`2fa_enabled_${email}`, enabled ? 'true' : 'false');
    localStorage.setItem('2fa_enabled', enabled ? 'true' : 'false');
}

function refreshSecurityUI() {
    if (window.configModule && typeof window.configModule.updateSecuritySettings === 'function') {
        window.configModule.updateSecuritySettings();
    }
    if (window.configModule && typeof window.configModule.updateSecurityLevel === 'function') {
        window.configModule.updateSecurityLevel();
    }
}

// Sincronizar estado de 2FA desde el backend
async function syncTwoFactorStatus() {
    try {
        const response = await fetch(`${getSecurityApiUrl()}/security/2fa/status`, {
            method: 'GET',
            headers: getSecurityAuthHeaders()
        });

        if (!response.ok) {
            return;
        }

        const data = await response.json();
        window.configState.twoFactorEnabled = Boolean(data.enabled);
        window.configState.twoFactorEnabledAt = data.enabledAt || null;
        window.configState.backupCodesRemaining = typeof data.backupCodesRemaining === 'number'
            ? data.backupCodesRemaining
            : 0;

        persistLocalTwoFactorCache(window.configState.twoFactorEnabled);
        refreshSecurityUI();
    } catch (error) {
        console.warn('[2FA] No se pudo sincronizar el estado con el backend:', error);
    }
}

// Toggle 2FA
function toggleTwoFactor() {
    if (window.configState.twoFactorEnabled) {
        showDisableTwoFactorModal();
    } else {
        showTwoFactorSetup();
    }
}

// Mostrar modal inline alert helper
function setModalAlert(elementId, message, type = 'error') {
    const el = document.getElementById(elementId);
    if (!el) return;
    if (!message) {
        el.style.display = 'none';
        el.textContent = '';
        return;
    }
    el.className = `modal-inline-alert ${type}`;
    el.textContent = message;
    el.style.display = 'block';
}

// Copiar texto al portapapeles
async function copyToClipboard(text, buttonEl, copiedLabel = '¡Copiado!') {
    try {
        await navigator.clipboard.writeText(text);
    } catch {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
    }

    if (buttonEl) {
        const originalText = buttonEl.textContent;
        buttonEl.textContent = copiedLabel;
        setTimeout(() => {
            buttonEl.textContent = originalText;
        }, 1800);
    }
}

// Descargar códigos de respaldo en archivo .txt
function downloadBackupCodes(codes) {
    const email = getCurrentUserEmail();
    const content = [
        'PAYOUTS - CÓDIGOS DE RESPALDO 2FA',
        '=================================',
        `Cuenta: ${email}`,
        `Generados: ${new Date().toLocaleString('es-AR')}`,
        '',
        'Cada código puede utilizarse UNA SOLA VEZ si perdés acceso a tu app autenticadora.',
        'Guardá este archivo en un lugar seguro.',
        '',
        ...codes.map((c, idx) => `${idx + 1}. ${c}`)
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payouts-codigos-respaldo-2fa.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// Renderizar vista de códigos de respaldo dentro del modal activo
function renderBackupCodesStep(modalContent, codes, title, subtitle) {
    const codesHtml = codes
        .map((code) => `<div class="backup-code-item">${code}</div>`)
        .join('');

    modalContent.innerHTML = `
        <span class="close" onclick="closeTwoFactorModal()">&times;</span>
        <span class="two-factor-step-badge">Códigos de respaldo</span>
        <h3>${title}</h3>
        <p class="modal-subtitle">${subtitle}</p>
        <div class="modal-inline-alert warning">
            ⚠️ Guardá estos 8 códigos en un lugar seguro. Por seguridad, no volverán a mostrarse. Cada código sirve para un único uso.
        </div>
        <div class="backup-codes-grid">
            ${codesHtml}
        </div>
        <div class="backup-codes-actions">
            <button type="button" class="btn-security btn-secondary" id="copy-backup-codes-btn">
                📋 Copiar códigos
            </button>
            <button type="button" class="btn-security btn-secondary" id="download-backup-codes-btn">
                ⬇️ Descargar (.txt)
            </button>
        </div>
        <div class="form-actions">
            <button type="button" class="btn-submit" onclick="closeTwoFactorModal()">
                Ya guardé mis códigos
            </button>
        </div>
    `;

    const copyBtn = document.getElementById('copy-backup-codes-btn');
    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            copyToClipboard(codes.join('\n'), copyBtn, '✅ Códigos copiados');
        });
    }

    const downloadBtn = document.getElementById('download-backup-codes-btn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            downloadBackupCodes(codes);
            notifySecurityMessage('Archivo de códigos de respaldo descargado', 'success');
        });
    }
}

// Mostrar modal de configuración y activación de 2FA (TOTP real)
async function showTwoFactorSetup() {
    closeTwoFactorModal();

    const modal = document.createElement('div');
    modal.className = 'modal config-modal';
    modal.id = 'two-factor-modal';
    modal.innerHTML = `
        <div class="modal-content" id="two-factor-modal-content" onclick="event.stopPropagation()">
            <span class="close" onclick="closeTwoFactorModal()">&times;</span>
            <span class="two-factor-step-badge">Paso 1 de 2</span>
            <h3>Configurar Autenticación de Dos Factores</h3>
            <p class="modal-subtitle">
                Escaneá el código QR con tu aplicación autenticadora (Google Authenticator, Authy, Microsoft Authenticator, 1Password, etc.) o ingresá la clave manualmente.
            </p>
            <div class="qr-container" id="two-factor-qr-container">
                <div class="qr-loading">
                    <span>⏳</span>
                    <span>Generando clave segura...</span>
                </div>
            </div>
            <div id="two-factor-secret-wrapper" style="display: none;">
                <label class="info-field-label">Clave secreta (ingreso manual):</label>
                <div class="secret-key-box">
                    <code class="secret-key-code" id="two-factor-secret-text"></code>
                    <button type="button" class="btn-copy-secret" id="copy-secret-btn">Copiar</button>
                </div>
            </div>
            <form id="two-factor-enable-form">
                <div class="form-group">
                    <label for="two-factor-code">Ingresá el código de 6 dígitos generado por tu app:</label>
                    <input
                        type="text"
                        id="two-factor-code"
                        class="otp-code-input"
                        maxlength="6"
                        inputmode="numeric"
                        autocomplete="one-time-code"
                        placeholder="000000"
                        disabled
                        required
                    >
                </div>
                <div id="two-factor-modal-alert" class="modal-inline-alert error" style="display: none;"></div>
                <div class="form-actions">
                    <button type="button" class="btn-cancel" onclick="closeTwoFactorModal()">Cancelar</button>
                    <button type="submit" class="btn-submit" id="two-factor-confirm-btn" disabled>
                        Verificar y Activar
                    </button>
                </div>
            </form>
        </div>
    `;

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeTwoFactorModal();
    });

    document.body.appendChild(modal);

    const codeInput = document.getElementById('two-factor-code');
    const confirmBtn = document.getElementById('two-factor-confirm-btn');
    const enableForm = document.getElementById('two-factor-enable-form');

    // Permitir solo dígitos en el input OTP
    codeInput.addEventListener('input', () => {
        codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
        setModalAlert('two-factor-modal-alert', '');
    });

    enableForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await verifyAndEnableTwoFactor();
    });

    // Solicitar secreto y QR real al backend
    try {
        const response = await fetch(`${getSecurityApiUrl()}/security/2fa/setup`, {
            method: 'POST',
            headers: getSecurityAuthHeaders()
        });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'No se pudo generar la configuración 2FA');
        }

        const qrContainer = document.getElementById('two-factor-qr-container');
        if (qrContainer) {
            qrContainer.innerHTML = `
                <img src="${data.qrCodeDataUrl}" alt="Código QR 2FA para ${data.accountName}">
                <small style="color: #64748b; margin-top: 8px; font-size: 0.82em;">
                    ${data.issuer} · ${data.accountName}
                </small>
            `;
        }

        const secretWrapper = document.getElementById('two-factor-secret-wrapper');
        const secretText = document.getElementById('two-factor-secret-text');
        const copyBtn = document.getElementById('copy-secret-btn');

        if (secretWrapper && secretText) {
            secretText.textContent = data.formattedSecret || data.secret;
            secretWrapper.style.display = 'block';
        }

        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                copyToClipboard(data.secret, copyBtn, '¡Copiada!');
            });
        }

        codeInput.disabled = false;
        confirmBtn.disabled = false;
        codeInput.focus();
    } catch (error) {
        const qrContainer = document.getElementById('two-factor-qr-container');
        if (qrContainer) {
            qrContainer.innerHTML = `
                <div class="qr-loading" style="color: #b91c1c;">
                    <span>⚠️</span>
                    <span>Error al cargar QR</span>
                </div>
            `;
        }
        setModalAlert(
            'two-factor-modal-alert',
            error.message || 'No se pudo conectar con el servidor de seguridad. Verificá que el backend esté activo.',
            'error'
        );
    }
}

// Confirmar activación de 2FA con código TOTP real
async function verifyAndEnableTwoFactor() {
    const codeInput = document.getElementById('two-factor-code');
    const confirmBtn = document.getElementById('two-factor-confirm-btn');
    const code = codeInput ? codeInput.value.trim() : '';

    if (!/^\d{6}$/.test(code)) {
        setModalAlert('two-factor-modal-alert', 'Ingresá un código válido de 6 dígitos.', 'error');
        return;
    }

    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Verificando...';
    setModalAlert('two-factor-modal-alert', '');

    try {
        const response = await fetch(`${getSecurityApiUrl()}/security/2fa/enable`, {
            method: 'POST',
            headers: getSecurityAuthHeaders(),
            body: JSON.stringify({ code })
        });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Código inválido o expirado');
        }

        window.configState.twoFactorEnabled = true;
        window.configState.twoFactorEnabledAt = data.enabledAt || new Date().toISOString();
        window.configState.backupCodesRemaining = data.backupCodesRemaining ?? (data.backupCodes?.length || 0);
        persistLocalTwoFactorCache(true);
        refreshSecurityUI();

        notifySecurityMessage('Autenticación de dos factores activada correctamente', 'success');

        const modalContent = document.getElementById('two-factor-modal-content');
        if (modalContent && Array.isArray(data.backupCodes) && data.backupCodes.length > 0) {
            renderBackupCodesStep(
                modalContent,
                data.backupCodes,
                '¡2FA Activado! Guardá tus códigos de respaldo',
                'Usá cualquiera de estos códigos si alguna vez perdés acceso a tu dispositivo.'
            );
        } else {
            closeTwoFactorModal();
        }
    } catch (error) {
        setModalAlert(
            'two-factor-modal-alert',
            error.message || 'No se pudo verificar el código. Intentá nuevamente.',
            'error'
        );
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Verificar y Activar';
        if (codeInput) {
            codeInput.select();
            codeInput.focus();
        }
    }
}

// Modal para desactivar 2FA (requiere verificación de código TOTP o código de respaldo)
function showDisableTwoFactorModal() {
    closeTwoFactorModal();

    const modal = document.createElement('div');
    modal.className = 'modal config-modal';
    modal.id = 'two-factor-modal';
    modal.innerHTML = `
        <div class="modal-content" onclick="event.stopPropagation()">
            <span class="close" onclick="closeTwoFactorModal()">&times;</span>
            <h3>Desactivar Autenticación de Dos Factores</h3>
            <p class="modal-subtitle">
                Desactivar 2FA reducirá la protección de tu cuenta. Para confirmar esta acción, ingresá el código de 6 dígitos de tu app autenticadora o uno de tus códigos de respaldo.
            </p>
            <form id="two-factor-disable-form">
                <div class="form-group">
                    <label for="disable-two-factor-code">Código 2FA o código de respaldo:</label>
                    <input
                        type="text"
                        id="disable-two-factor-code"
                        class="otp-code-input backup-mode"
                        maxlength="12"
                        placeholder="000000 o XXXX-XXXX"
                        autocomplete="one-time-code"
                        required
                    >
                </div>
                <div id="two-factor-disable-alert" class="modal-inline-alert error" style="display: none;"></div>
                <div class="form-actions">
                    <button type="button" class="btn-cancel" onclick="closeTwoFactorModal()">Cancelar</button>
                    <button type="submit" class="btn-submit btn-danger-submit" id="two-factor-disable-btn">
                        Confirmar y Desactivar
                    </button>
                </div>
            </form>
        </div>
    `;

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeTwoFactorModal();
    });

    document.body.appendChild(modal);

    const input = document.getElementById('disable-two-factor-code');
    const btn = document.getElementById('two-factor-disable-btn');
    const form = document.getElementById('two-factor-disable-form');

    input.focus();
    input.addEventListener('input', () => setModalAlert('two-factor-disable-alert', ''));

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = input.value.trim();
        if (!code) {
            setModalAlert('two-factor-disable-alert', 'Ingresá tu código 2FA o un código de respaldo.', 'error');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Desactivando...';
        setModalAlert('two-factor-disable-alert', '');

        try {
            const response = await fetch(`${getSecurityApiUrl()}/security/2fa/disable`, {
                method: 'POST',
                headers: getSecurityAuthHeaders(),
                body: JSON.stringify({ code })
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Código inválido');
            }

            window.configState.twoFactorEnabled = false;
            window.configState.twoFactorEnabledAt = null;
            window.configState.backupCodesRemaining = 0;
            persistLocalTwoFactorCache(false);
            refreshSecurityUI();

            closeTwoFactorModal();
            notifySecurityMessage('Autenticación de dos factores desactivada', 'success');
        } catch (error) {
            setModalAlert('two-factor-disable-alert', error.message || 'No se pudo desactivar 2FA', 'error');
            btn.disabled = false;
            btn.textContent = 'Confirmar y Desactivar';
            input.select();
            input.focus();
        }
    });
}

// Modal para probar un código 2FA desde Configuración
function openVerifyModal() {
    closeTwoFactorModal();

    const modal = document.createElement('div');
    modal.className = 'modal config-modal';
    modal.id = 'two-factor-modal';
    modal.innerHTML = `
        <div class="modal-content" onclick="event.stopPropagation()">
            <span class="close" onclick="closeTwoFactorModal()">&times;</span>
            <h3>Probar Token 2FA</h3>
            <p class="modal-subtitle">
                Ingresá el código actual de 6 dígitos de tu app autenticadora para comprobar que está correctamente sincronizada.
            </p>
            <form id="two-factor-test-form">
                <div class="form-group">
                    <label for="test-two-factor-code">Código de 6 dígitos:</label>
                    <input
                        type="text"
                        id="test-two-factor-code"
                        class="otp-code-input"
                        maxlength="6"
                        inputmode="numeric"
                        placeholder="000000"
                        required
                    >
                </div>
                <div id="two-factor-test-alert" class="modal-inline-alert" style="display: none;"></div>
                <div class="form-actions">
                    <button type="button" class="btn-cancel" onclick="closeTwoFactorModal()">Cerrar</button>
                    <button type="submit" class="btn-submit" id="two-factor-test-btn">Verificar código</button>
                </div>
            </form>
        </div>
    `;

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeTwoFactorModal();
    });

    document.body.appendChild(modal);

    const input = document.getElementById('test-two-factor-code');
    const btn = document.getElementById('two-factor-test-btn');
    const form = document.getElementById('two-factor-test-form');

    input.focus();
    input.addEventListener('input', () => {
        input.value = input.value.replace(/\D/g, '').slice(0, 6);
        setModalAlert('two-factor-test-alert', '');
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = input.value.trim();
        if (!/^\d{6}$/.test(code)) {
            setModalAlert('two-factor-test-alert', 'Ingresá un código válido de 6 dígitos.', 'error');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Verificando...';

        try {
            const response = await fetch(`${getSecurityApiUrl()}/security/2fa/verify`, {
                method: 'POST',
                headers: getSecurityAuthHeaders(),
                body: JSON.stringify({ code })
            });
            const data = await response.json();

            if (!response.ok || !data.valid) {
                throw new Error(data.error || 'Código incorrecto o expirado');
            }

            setModalAlert(
                'two-factor-test-alert',
                '✅ Código verificado correctamente. Tu aplicación autenticadora está sincronizada.',
                'success'
            );
            input.value = '';
        } catch (error) {
            setModalAlert('two-factor-test-alert', error.message || 'Código inválido', 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Verificar código';
            input.focus();
        }
    });
}

// Modal para regenerar códigos de respaldo
function openRegenerateBackupCodesModal() {
    closeTwoFactorModal();

    const modal = document.createElement('div');
    modal.className = 'modal config-modal';
    modal.id = 'two-factor-modal';
    modal.innerHTML = `
        <div class="modal-content" id="two-factor-modal-content" onclick="event.stopPropagation()">
            <span class="close" onclick="closeTwoFactorModal()">&times;</span>
            <h3>Regenerar Códigos de Respaldo</h3>
            <p class="modal-subtitle">
                Esta acción generará 8 códigos nuevos e invalidará todos los códigos de respaldo anteriores. Ingresá un código actual de tu app autenticadora para confirmar.
            </p>
            <form id="two-factor-regen-form">
                <div class="form-group">
                    <label for="regen-two-factor-code">Código de 6 dígitos:</label>
                    <input
                        type="text"
                        id="regen-two-factor-code"
                        class="otp-code-input"
                        maxlength="6"
                        inputmode="numeric"
                        placeholder="000000"
                        required
                    >
                </div>
                <div id="two-factor-regen-alert" class="modal-inline-alert error" style="display: none;"></div>
                <div class="form-actions">
                    <button type="button" class="btn-cancel" onclick="closeTwoFactorModal()">Cancelar</button>
                    <button type="submit" class="btn-submit" id="two-factor-regen-btn">Regenerar códigos</button>
                </div>
            </form>
        </div>
    `;

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeTwoFactorModal();
    });

    document.body.appendChild(modal);

    const input = document.getElementById('regen-two-factor-code');
    const btn = document.getElementById('two-factor-regen-btn');
    const form = document.getElementById('two-factor-regen-form');

    input.focus();
    input.addEventListener('input', () => {
        input.value = input.value.replace(/\D/g, '').slice(0, 6);
        setModalAlert('two-factor-regen-alert', '');
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = input.value.trim();
        if (!/^\d{6}$/.test(code)) {
            setModalAlert('two-factor-regen-alert', 'Ingresá un código válido de 6 dígitos.', 'error');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Generando...';

        try {
            const response = await fetch(`${getSecurityApiUrl()}/security/2fa/backup-codes/regenerate`, {
                method: 'POST',
                headers: getSecurityAuthHeaders(),
                body: JSON.stringify({ code })
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'No se pudieron regenerar los códigos');
            }

            window.configState.backupCodesRemaining = data.backupCodesRemaining ?? data.backupCodes.length;
            refreshSecurityUI();

            const modalContent = document.getElementById('two-factor-modal-content');
            renderBackupCodesStep(
                modalContent,
                data.backupCodes,
                'Nuevos códigos de respaldo generados',
                'Los códigos anteriores fueron invalidados. Guardá estos nuevos códigos en un lugar seguro.'
            );
            notifySecurityMessage('Códigos de respaldo regenerados correctamente', 'success');
        } catch (error) {
            setModalAlert('two-factor-regen-alert', error.message || 'Código inválido', 'error');
            btn.disabled = false;
            btn.textContent = 'Regenerar códigos';
            input.select();
            input.focus();
        }
    });
}

// Cerrar modal de 2FA
function closeTwoFactorModal() {
    const modal = document.getElementById('two-factor-modal');
    if (modal) {
        modal.remove();
    }
}

// Cambiar email
function changeEmail() {
    if (window.configModule && typeof window.configModule.editEmail === 'function') {
        window.configModule.editEmail();
        return;
    }

    const newEmail = prompt('Ingresá tu nuevo correo electrónico:');
    if (!newEmail) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
        notifySecurityMessage('Por favor ingresá un correo electrónico válido', 'error');
        return;
    }

    window.configState.email = newEmail;
    const emailField = document.getElementById('config-email-display');
    const emailFieldSecurity = document.getElementById('config-email-display-security');
    if (emailField) emailField.textContent = newEmail;
    if (emailFieldSecurity) emailFieldSecurity.value = newEmail.toUpperCase();

    notifySecurityMessage('Correo electrónico actualizado correctamente', 'success');
}

// Cambiar contraseña
function changePassword() {
    closePasswordModal();
    const modal = document.createElement('div');
    modal.className = 'modal config-modal';
    modal.id = 'password-modal';
    modal.innerHTML = `
        <div class="modal-content" onclick="event.stopPropagation()">
            <span class="close" onclick="closePasswordModal()">&times;</span>
            <h3>Cambiar Contraseña</h3>
            <form id="password-form" onsubmit="savePassword(event)">
                <div class="form-group">
                    <label>Contraseña actual:</label>
                    <input type="password" id="current-password" required>
                </div>
                <div class="form-group">
                    <label>Nueva contraseña:</label>
                    <input type="password" id="new-password" required minlength="8">
                    <small style="color: #666; font-size: 0.85em; display: block; margin-top: 5px;">
                        Debe tener al menos 8 caracteres, incluir uno especial y una mayúscula
                    </small>
                </div>
                <div class="form-group">
                    <label>Confirmar nueva contraseña:</label>
                    <input type="password" id="confirm-password" required>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn-cancel" onclick="closePasswordModal()">Cancelar</button>
                    <button type="submit" class="btn-submit">Cambiar Contraseña</button>
                </div>
            </form>
        </div>
    `;

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closePasswordModal();
    });

    document.body.appendChild(modal);
}

// Cerrar modal de contraseña
function closePasswordModal() {
    const modal = document.getElementById('password-modal');
    if (modal) {
        modal.remove();
    }
}

// Guardar contraseña
function savePassword(event) {
    event.preventDefault();

    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;

    if (newPassword !== confirmPassword) {
        notifySecurityMessage('Las contraseñas no coinciden', 'error');
        return;
    }

    const passwordRegex = /^(?=.*[A-Z])(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
        notifySecurityMessage('La contraseña debe tener al menos 8 caracteres, incluir una mayúscula y un carácter especial', 'error');
        return;
    }

    closePasswordModal();
    notifySecurityMessage('Contraseña actualizada correctamente', 'success');
}

// Configurar/Cambiar PIN de transacción
function configureTransactionPin() {
    closePinModal();
    const modal = document.createElement('div');
    modal.className = 'modal config-modal';
    modal.id = 'pin-modal';
    modal.innerHTML = `
        <div class="modal-content" onclick="event.stopPropagation()">
            <span class="close" onclick="closePinModal()">&times;</span>
            <h3>${window.configState.hasTransactionPin ? 'Cambiar' : 'Configurar'} PIN de Transacción</h3>
            <form id="pin-form" onsubmit="savePin(event)">
                ${window.configState.hasTransactionPin ? `
                <div class="form-group">
                    <label>PIN actual:</label>
                    <input type="password" id="current-pin" maxlength="6" pattern="[0-9]{4,6}" required>
                </div>
                ` : ''}
                <div class="form-group">
                    <label>Nuevo PIN (4-6 dígitos):</label>
                    <input type="password" id="new-pin" maxlength="6" pattern="[0-9]{4,6}" required>
                </div>
                <div class="form-group">
                    <label>Confirmar nuevo PIN:</label>
                    <input type="password" id="confirm-pin" maxlength="6" pattern="[0-9]{4,6}" required>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn-cancel" onclick="closePinModal()">Cancelar</button>
                    <button type="submit" class="btn-submit">${window.configState.hasTransactionPin ? 'Cambiar' : 'Configurar'} PIN</button>
                </div>
            </form>
        </div>
    `;

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closePinModal();
    });

    document.body.appendChild(modal);
}

// Cerrar modal de PIN
function closePinModal() {
    const modal = document.getElementById('pin-modal');
    if (modal) {
        modal.remove();
    }
}

// Guardar PIN
function savePin(event) {
    event.preventDefault();

    const newPin = document.getElementById('new-pin').value;
    const confirmPin = document.getElementById('confirm-pin').value;

    if (newPin !== confirmPin) {
        notifySecurityMessage('Los PINs no coinciden', 'error');
        return;
    }

    if (newPin.length < 4 || newPin.length > 6) {
        notifySecurityMessage('El PIN debe tener entre 4 y 6 dígitos', 'error');
        return;
    }

    if (!/^\d+$/.test(newPin)) {
        notifySecurityMessage('El PIN solo puede contener números', 'error');
        return;
    }

    window.configState.hasTransactionPin = true;
    localStorage.setItem('transaction_pin_set', 'true');

    closePinModal();
    refreshSecurityUI();

    notifySecurityMessage('PIN de transacción configurado correctamente', 'success');
}

// Cerrar modales con Escape
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        closeTwoFactorModal();
        closePasswordModal();
        closePinModal();
    }
});

// Mostrar mensaje sin sobrescribir window.showMessage de config.js
function notifySecurityMessage(message, type = 'info') {
    if (typeof window.showMessage === 'function') {
        window.showMessage(message, type);
    } else {
        alert(message);
    }
}

// Exportar funciones
window.securityModule = {
    syncTwoFactorStatus,
    toggleTwoFactor,
    openVerifyModal,
    openRegenerateBackupCodesModal,
    changeEmail,
    changePassword,
    configureTransactionPin
};

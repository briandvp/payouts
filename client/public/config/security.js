// Módulo de seguridad
// Maneja todas las funcionalidades relacionadas con seguridad

// Toggle 2FA
function toggleTwoFactor() {
    const currentState = window.configState.twoFactorEnabled;
    
    if (currentState) {
        // Desactivar 2FA
        if (confirm('¿Estás seguro de que deseas desactivar la autenticación de dos factores? Esto reducirá la seguridad de tu cuenta.')) {
            deactivateTwoFactor();
        }
    } else {
        // Activar 2FA
        activateTwoFactor();
    }
}

// Activar 2FA
function activateTwoFactor() {
    // En producción, esto haría una llamada al backend
    // Por ahora, simulamos el proceso
    
    // Mostrar modal de configuración de 2FA
    showTwoFactorSetup();
}

// Desactivar 2FA
function deactivateTwoFactor() {
    window.configState.twoFactorEnabled = false;
    localStorage.setItem('2fa_enabled', 'false');
    
    if (window.configModule && typeof window.configModule.updateSecuritySettings === 'function') {
        window.configModule.updateSecuritySettings();
    }
    if (window.configModule && typeof window.configModule.updateSecurityLevel === 'function') {
        window.configModule.updateSecurityLevel();
    }
    
    showMessage('Autenticación de dos factores desactivada', 'success');
}

// Mostrar setup de 2FA
function showTwoFactorSetup() {
    // Crear modal para configurar 2FA
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'two-factor-modal';
    modal.innerHTML = `
        <div class="modal-content" onclick="event.stopPropagation()">
            <span class="close" onclick="closeTwoFactorModal()">&times;</span>
            <h3>Configurar Autenticación de Dos Factores</h3>
            <div class="two-factor-setup">
                <p>Escanea este código QR con tu aplicación de autenticación (Google Authenticator, Authy, etc.)</p>
                <div class="qr-code-placeholder">
                    <div style="width: 200px; height: 200px; background: #f0f0f0; margin: 20px auto; display: flex; align-items: center; justify-content: center; border: 2px dashed #ccc; border-radius: 8px;">
                        <span style="color: #999;">QR Code</span>
                    </div>
                </div>
                <p style="text-align: center; color: #666; font-size: 0.9em; margin: 10px 0;">
                    Clave secreta: <code style="background: #f0f0f0; padding: 4px 8px; border-radius: 4px;">JBSWY3DPEHPK3PXP</code>
                </p>
                <div class="form-group">
                    <label>Ingresa el código de 6 dígitos para verificar:</label>
                    <input type="text" id="two-factor-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" style="text-align: center; font-size: 1.5em; letter-spacing: 0.5em;">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn-cancel" onclick="closeTwoFactorModal()">Cancelar</button>
                    <button type="button" class="btn-submit" onclick="verifyTwoFactorCode()">Verificar y Activar</button>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    modal.style.display = 'flex';
    
    // Focus en el input
    setTimeout(() => {
        const codeInput = document.getElementById('two-factor-code');
        if (codeInput) codeInput.focus();
    }, 100);
}

// Cerrar modal de 2FA
function closeTwoFactorModal() {
    const modal = document.getElementById('two-factor-modal');
    if (modal) {
        modal.style.display = 'none';
        document.body.removeChild(modal);
    }
}

// Verificar código 2FA
function verifyTwoFactorCode() {
    const codeInput = document.getElementById('two-factor-code');
    const code = codeInput.value.trim();
    
    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
        showMessage('Por favor ingresa un código de 6 dígitos válido', 'error');
        return;
    }
    
    // En producción, verificar con el backend
    // Por ahora, simulamos verificación exitosa
    window.configState.twoFactorEnabled = true;
    localStorage.setItem('2fa_enabled', 'true');
    
    closeTwoFactorModal();
    if (window.configModule && typeof window.configModule.updateSecuritySettings === 'function') {
        window.configModule.updateSecuritySettings();
    }
    if (window.configModule && typeof window.configModule.updateSecurityLevel === 'function') {
        window.configModule.updateSecurityLevel();
    }
    
    showMessage('Autenticación de dos factores activada correctamente', 'success');
}

// Cambiar email
function changeEmail() {
    const newEmail = prompt('Ingresa tu nuevo correo electrónico:');
    
    if (!newEmail) return;
    
    // Validar email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
        showMessage('Por favor ingresa un correo electrónico válido', 'error');
        return;
    }
    
    // En producción, hacer llamada al backend
    window.configState.email = newEmail;
    const emailField = document.getElementById('config-email-display');
    const emailFieldSecurity = document.getElementById('config-email-display-security');
    if (emailField) emailField.textContent = newEmail;
    if (emailFieldSecurity) emailFieldSecurity.value = newEmail.toUpperCase();
    
    showMessage('Correo electrónico actualizado correctamente', 'success');
}

// Cambiar contraseña
function changePassword() {
    const modal = document.createElement('div');
    modal.className = 'modal';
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
    
    document.body.appendChild(modal);
    modal.style.display = 'flex';
}

// Cerrar modal de contraseña
function closePasswordModal() {
    const modal = document.getElementById('password-modal');
    if (modal) {
        modal.style.display = 'none';
        document.body.removeChild(modal);
    }
}

// Guardar contraseña
function savePassword(event) {
    event.preventDefault();
    
    const currentPassword = document.getElementById('current-password').value;
    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;
    
    // Validaciones
    if (newPassword !== confirmPassword) {
        showMessage('Las contraseñas no coinciden', 'error');
        return;
    }
    
    // Validar formato de contraseña
    const passwordRegex = /^(?=.*[A-Z])(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
        showMessage('La contraseña debe tener al menos 8 caracteres, incluir una mayúscula y un carácter especial', 'error');
        return;
    }
    
    // En producción, hacer llamada al backend
    closePasswordModal();
    showMessage('Contraseña actualizada correctamente', 'success');
}

// Configurar/Cambiar PIN de transacción
function configureTransactionPin() {
    const modal = document.createElement('div');
    modal.className = 'modal';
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
    
    document.body.appendChild(modal);
    modal.style.display = 'flex';
}

// Cerrar modal de PIN
function closePinModal() {
    const modal = document.getElementById('pin-modal');
    if (modal) {
        modal.style.display = 'none';
        document.body.removeChild(modal);
    }
}

// Guardar PIN
function savePin(event) {
    event.preventDefault();
    
    const newPin = document.getElementById('new-pin').value;
    const confirmPin = document.getElementById('confirm-pin').value;
    
    // Validaciones
    if (newPin !== confirmPin) {
        showMessage('Los PINs no coinciden', 'error');
        return;
    }
    
    if (newPin.length < 4 || newPin.length > 6) {
        showMessage('El PIN debe tener entre 4 y 6 dígitos', 'error');
        return;
    }
    
    if (!/^\d+$/.test(newPin)) {
        showMessage('El PIN solo puede contener números', 'error');
        return;
    }
    
    // En producción, hacer llamada al backend
    window.configState.hasTransactionPin = true;
    localStorage.setItem('transaction_pin_set', 'true');
    
    closePinModal();
    if (window.configModule && typeof window.configModule.updateSecuritySettings === 'function') {
        window.configModule.updateSecuritySettings();
    }
    if (window.configModule && typeof window.configModule.updateSecurityLevel === 'function') {
        window.configModule.updateSecurityLevel();
    }
    
    showMessage('PIN de transacción configurado correctamente', 'success');
}

// Mostrar mensaje
function showMessage(message, type) {
    // Usar la función showMessage del app.js principal si existe
    if (typeof window.showMessage === 'function') {
        window.showMessage(message, type);
    } else {
        alert(message);
    }
}

// Exportar funciones
window.securityModule = {
    toggleTwoFactor: toggleTwoFactor,
    changeEmail: changeEmail,
    changePassword: changePassword,
    configureTransactionPin: configureTransactionPin
};


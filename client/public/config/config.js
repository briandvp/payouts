// Configuración principal
// Maneja la lógica general de configuración

// Estado de configuración (global para que security.js pueda acceder)
window.configState = {
    currentTab: 'cuenta',
    securityLevel: 'moderada', // baja, moderada, alta
    twoFactorEnabled: false,
    twoFactorEnabledAt: null,
    backupCodesRemaining: 0,
    email: '',
    hasPassword: true,
    hasTransactionPin: false
};

const configState = window.configState;

// Verificar autenticación
function checkAuth() {
    const isAuthenticated = localStorage.getItem('isAuthenticated') === 'true';
    const authExpiry = localStorage.getItem('authExpiry');
    
    if (!isAuthenticated) {
        window.location.href = '/lg';
        return false;
    }
    
    if (authExpiry) {
        const now = new Date().getTime();
        if (now >= parseInt(authExpiry)) {
            localStorage.removeItem('isAuthenticated');
            localStorage.removeItem('authExpiry');
            localStorage.removeItem('userEmail');
            window.location.href = '/lg';
            return false;
        }
    }
    
    return true;
}

// Inicializar configuración
function initConfig() {
    // Verificar autenticación primero
    if (!checkAuth()) {
        return;
    }
    
    loadUserData();
    setupConfigNavigation();
    setupConfigTabs();
    setupLogout();
    updateSecurityLevel();
}

// Cargar datos del usuario
function loadUserData() {
    console.log('[LOAD USER DATA] Iniciando carga de datos del usuario');
    
    // Obtener email del usuario autenticado (priorizar email actualizado)
    const userEmailUpdated = localStorage.getItem('userEmailUpdated');
    const userEmail = localStorage.getItem('userEmail');
    const emailToUse = userEmailUpdated || userEmail || 'brian7u7ramdon@gmail.com';
    
    console.log('[LOAD USER DATA] Email actualizado guardado:', userEmailUpdated);
    console.log('[LOAD USER DATA] Email en sesión:', userEmail);
    console.log('[LOAD USER DATA] Email a usar:', emailToUse);
    
    // Simular datos del usuario (en producción vendría del backend)
    // Mapeo de emails a datos de usuario
    const userDataMap = {
        'brian7u7ramdon@gmail.com': {
            email: 'brian7u7ramdon@gmail.com',
            name: 'Brian Gamarra',
            userId: '2626868',
            phone: '+54 11 6296 9556'
        },
        'admin@payouts.com': {
            email: 'admin@payouts.com',
            name: 'Administrador',
            userId: '0000001',
            phone: '+54 11 0000 0000'
        },
        'test@test.com': {
            email: 'test@test.com',
            name: 'Usuario Test',
            userId: '0000002',
            phone: '+54 11 0000 0001'
        }
    };
    
    // Obtener datos del usuario o usar valores por defecto
    // Si el email actualizado no está en el mapa, usar el email original para obtener los datos base
    const originalEmail = userEmail || 'brian7u7ramdon@gmail.com';
    const userInfo = userDataMap[originalEmail.toLowerCase()] || {
        email: originalEmail,
        name: originalEmail.split('@')[0].charAt(0).toUpperCase() + originalEmail.split('@')[0].slice(1),
        userId: '0000000',
        phone: 'N/A'
    };
    
    console.log('[LOAD USER DATA] Datos base del usuario:', userInfo);
    
    // Verificar si hay datos guardados en localStorage (editados previamente)
    const savedName = localStorage.getItem('userName');
    const savedPhone = localStorage.getItem('userPhone');
    
    // Priorizar email actualizado sobre el email de sesión
    const finalEmail = userEmailUpdated || userEmail || userInfo.email;
    
    console.log('[LOAD USER DATA] Email final a usar:', finalEmail);
    console.log('[LOAD USER DATA] Nombre guardado:', savedName);
    console.log('[LOAD USER DATA] Teléfono guardado:', savedPhone);
    
    const twoFactorCacheKey = `2fa_enabled_${finalEmail.toLowerCase()}`;
    const cachedTwoFactor =
        localStorage.getItem(twoFactorCacheKey) ?? localStorage.getItem('2fa_enabled');

    const userData = {
        email: finalEmail, // Usar el email actualizado si existe
        name: savedName || userInfo.name,
        userId: userInfo.userId,
        phone: savedPhone || userInfo.phone,
        twoFactorEnabled: cachedTwoFactor === 'true',
        hasPassword: true,
        hasTransactionPin: localStorage.getItem('transaction_pin_set') === 'true'
    };
    
    console.log('[LOAD USER DATA] Datos finales del usuario:', userData);
    
    // Guardar nombre en configState para uso en otras funciones
    window.configState.name = userData.name;
    window.configState.email = userData.email;
    window.configState.twoFactorEnabled = userData.twoFactorEnabled;
    window.configState.hasPassword = userData.hasPassword;
    window.configState.hasTransactionPin = userData.hasTransactionPin;
    
    console.log('[LOAD USER DATA] ConfigState actualizado:', {
        email: window.configState.email,
        name: window.configState.name
    });
    
    // Asegurar que el email actualizado también esté en userEmail para consistencia
    if (userEmailUpdated && userEmailUpdated !== userEmail) {
        console.log('[LOAD USER DATA] Sincronizando userEmail con userEmailUpdated');
        localStorage.setItem('userEmail', userEmailUpdated);
    }
    
    // Actualizar UI
    updateUserInfo(userData);
    updateSecuritySettings();
    updateNavbarUserInfo(userData);

    // Sincronizar estado real de 2FA con el backend
    if (window.securityModule && typeof window.securityModule.syncTwoFactorStatus === 'function') {
        window.securityModule.syncTwoFactorStatus();
    }
    
    console.log('[LOAD USER DATA] ✅ Datos del usuario cargados correctamente');
}

// Actualizar información del usuario en el navbar
function updateNavbarUserInfo(userData) {
    const navbarUserName = document.getElementById('config-navbar-user-name');
    const userNameLarge = document.querySelector('.user-name-large');
    const userEmailElement = document.querySelector('.user-email');
    
    if (navbarUserName) navbarUserName.textContent = userData.name;
    if (userNameLarge) userNameLarge.textContent = userData.name;
    if (userEmailElement) userEmailElement.textContent = userData.email;
}

// Actualizar información del usuario en la UI
function updateUserInfo(userData) {
    const emailField = document.getElementById('config-email-display');
    const emailFieldSecurity = document.getElementById('config-email-display-security');
    const nameField = document.getElementById('config-name-display');
    const userIdField = document.getElementById('config-user-id-display');
    const phoneField = document.getElementById('config-phone-display');
    
    if (emailField) emailField.textContent = userData.email;
    if (emailFieldSecurity) emailFieldSecurity.value = userData.email.toUpperCase();
    if (nameField) nameField.textContent = userData.name;
    if (userIdField) userIdField.textContent = userData.userId;
    if (phoneField) phoneField.textContent = userData.phone;
    
    // También actualizar navbar y dropdown
    updateNavbarUserInfo(userData);
}

// Configurar navegación del sidebar
function setupConfigNavigation() {
    const sidebarItems = document.querySelectorAll('.config-sidebar-item');
    sidebarItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tab = item.getAttribute('data-tab');
            switchConfigTab(tab);
        });
    });
}

// Configurar tabs internos (si los hay)
function setupConfigTabs() {
    const tabs = document.querySelectorAll('.config-internal-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.getAttribute('data-tab');
            switchInternalTab(tabName);
        });
    });
}

// Cambiar tab principal
function switchConfigTab(tabName) {
    // Actualizar sidebar
    document.querySelectorAll('.config-sidebar-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-tab') === tabName) {
            item.classList.add('active');
        }
    });
    
    // Mostrar contenido correspondiente
    document.querySelectorAll('.config-content-section').forEach(section => {
        section.classList.remove('active');
        const targetSection = document.getElementById(`config-${tabName}`);
        if (targetSection) {
            targetSection.classList.add('active');
        }
    });
    
    window.configState.currentTab = tabName;
    
    // Cargar datos específicos del tab
    loadTabData(tabName);
}

// Cambiar tab interno
function switchInternalTab(tabName) {
    document.querySelectorAll('.config-internal-tab').forEach(tab => {
        tab.classList.remove('active');
        if (tab.getAttribute('data-tab') === tabName) {
            tab.classList.add('active');
        }
    });
    
    document.querySelectorAll('.config-internal-content').forEach(content => {
        content.classList.remove('active');
        const targetContent = document.getElementById(`config-internal-${tabName}`);
        if (targetContent) {
            targetContent.classList.add('active');
        }
    });
}

// Cargar datos del tab
function loadTabData(tabName) {
    switch(tabName) {
        case 'cuenta':
            loadAccountData();
            break;
        case 'seguridad':
            loadSecurityData();
            break;
        case 'notificaciones':
            loadNotificationsData();
            break;
    }
}

// Cargar datos de cuenta
function loadAccountData() {
    // Los datos ya están cargados en loadUserData()
}

// Cargar datos de seguridad
function loadSecurityData() {
    updateSecuritySettings();
    updateSecurityLevel();
    if (window.securityModule && typeof window.securityModule.syncTwoFactorStatus === 'function') {
        window.securityModule.syncTwoFactorStatus();
    }
}

// Cargar datos de notificaciones
function loadNotificationsData() {
    // Implementar si es necesario
}

// Actualizar configuración de seguridad en UI
function updateSecuritySettings() {
    // 2FA
    const twoFactorStatus = document.getElementById('two-factor-status');
    const twoFactorButton = document.getElementById('two-factor-toggle');
    const twoFactorDetails = document.getElementById('two-factor-active-details');
    const twoFactorEnabledDate = document.getElementById('two-factor-enabled-date');
    const twoFactorBackupCount = document.getElementById('two-factor-backup-count');
    const twoFactorVerifyBtn = document.getElementById('two-factor-verify-btn');
    const twoFactorBackupBtn = document.getElementById('two-factor-backup-btn');
    
    if (twoFactorStatus && twoFactorButton) {
        if (window.configState.twoFactorEnabled) {
            twoFactorStatus.innerHTML = '<span class="security-status-icon">✅</span> TOKEN 2FA ACTIVADO';
            twoFactorStatus.className = 'security-status active';
            twoFactorButton.textContent = 'Desactivar 2FA';
            twoFactorButton.className = 'btn-security btn-danger';

            if (twoFactorDetails) twoFactorDetails.style.display = 'flex';
            if (twoFactorVerifyBtn) twoFactorVerifyBtn.style.display = 'inline-block';
            if (twoFactorBackupBtn) twoFactorBackupBtn.style.display = 'inline-block';

            if (twoFactorEnabledDate) {
                if (window.configState.twoFactorEnabledAt) {
                    const date = new Date(window.configState.twoFactorEnabledAt);
                    twoFactorEnabledDate.textContent = isNaN(date.getTime())
                        ? 'Activo'
                        : `Activado el ${date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
                } else {
                    twoFactorEnabledDate.textContent = 'Activo';
                }
            }

            if (twoFactorBackupCount) {
                const remaining = typeof window.configState.backupCodesRemaining === 'number'
                    ? window.configState.backupCodesRemaining
                    : 0;
                twoFactorBackupCount.textContent = `${remaining} / 8`;
                twoFactorBackupCount.className = remaining <= 2 ? 'detail-value low-backup' : 'detail-value';
            }
        } else {
            twoFactorStatus.innerHTML = '<span class="security-status-icon">🔐</span> TOKEN 2FA DESACTIVADO';
            twoFactorStatus.className = 'security-status inactive';
            twoFactorButton.textContent = 'Activar 2FA';
            twoFactorButton.className = 'btn-security btn-primary';

            if (twoFactorDetails) twoFactorDetails.style.display = 'none';
            if (twoFactorVerifyBtn) twoFactorVerifyBtn.style.display = 'none';
            if (twoFactorBackupBtn) twoFactorBackupBtn.style.display = 'none';
        }
    }
    
    // Contraseña
    const passwordField = document.getElementById('config-password-display');
    if (passwordField && window.configState.hasPassword) {
        passwordField.value = '••••••••';
    }
    
    // PIN de transacción
    const pinStatus = document.getElementById('transaction-pin-status');
    const pinButton = document.getElementById('transaction-pin-toggle');
    
    if (pinStatus && pinButton) {
        if (window.configState.hasTransactionPin) {
            pinStatus.innerHTML = '<span class="security-status-icon">🔢</span> PIN CONFIGURADO';
            pinStatus.className = 'security-status active';
            pinButton.textContent = 'Cambiar PIN';
        } else {
            pinStatus.innerHTML = '<span class="security-status-icon">🔢</span> PIN NO CONFIGURADO';
            pinStatus.className = 'security-status inactive';
            pinButton.textContent = 'Configurar PIN';
        }
    }
}

// Calcular y actualizar nivel de seguridad
function updateSecurityLevel() {
    let score = 0;
    let factors = [];
    
    // Factor 1: Contraseña
    if (window.configState.hasPassword) {
        score += 1;
        factors.push('Contraseña configurada');
    }
    
    // Factor 2: 2FA
    if (window.configState.twoFactorEnabled) {
        score += 2;
        factors.push('Autenticación de dos factores');
    }
    
    // Factor 3: PIN de transacción
    if (window.configState.hasTransactionPin) {
        score += 1;
        factors.push('PIN de transacción');
    }
    
    // Determinar nivel
    let level = 'baja';
    let levelText = 'Baja';
    let levelColor = '#dc3545';
    
    if (score >= 3) {
        level = 'alta';
        levelText = 'Alta';
        levelColor = '#28a745';
    } else if (score >= 2) {
        level = 'moderada';
        levelText = 'Moderada';
        levelColor = '#ffc107';
    }
    
    window.configState.securityLevel = level;
    
    // Actualizar UI
    const levelElement = document.getElementById('security-level-text');
    const gaugeElement = document.getElementById('security-gauge');
    
    if (levelElement) {
        levelElement.textContent = levelText;
        levelElement.style.color = levelColor;
    }
    
    if (gaugeElement) {
        const percentage = (score / 4) * 100;
        updateSecurityGauge(percentage, levelColor);
    }
}

// Actualizar medidor de seguridad
function updateSecurityGauge(percentage, color) {
    const gauge = document.getElementById('security-gauge');
    if (!gauge) return;
    
    const needle = document.querySelector('.gauge-needle');
    const fill = gauge.querySelector('.gauge-fill');
    
    if (needle) {
        // Rotación de -90 (izquierda) a 90 (derecha) grados
        const rotation = (percentage / 100) * 180 - 90;
        needle.style.transform = `translate(-50%, -100%) rotate(${rotation}deg)`;
    }
    
    if (fill) {
        fill.style.stroke = color;
        const dashArray = 283; // Circunferencia aproximada (2 * PI * 45)
        const dashOffset = dashArray - (percentage / 100) * dashArray;
        fill.style.strokeDashoffset = dashOffset;
    }
}

// Manejar logout
function handleLogout() {
    // Guardar el email actualizado antes de limpiar
    const currentEmail = localStorage.getItem('userEmail');
    if (currentEmail) {
        localStorage.setItem('userEmailUpdated', currentEmail);
    }
    
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('authExpiry');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('authToken');
    window.location.href = '/lg';
}

// Configurar logout
function setupLogout() {
    const logoutLink = document.getElementById('logout-link');
    if (logoutLink) {
        logoutLink.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    }
}

// Editar email
function editEmail() {
    const currentEmail = document.getElementById('config-email-display').textContent;
    console.log('[EDIT EMAIL] Iniciando edición de correo electrónico');
    console.log('[EDIT EMAIL] Correo actual:', currentEmail);
    
    const newEmail = prompt('Ingresá tu nuevo correo electrónico:', currentEmail);
    
    if (!newEmail || newEmail.trim() === '') {
        console.log('[EDIT EMAIL] ❌ Operación cancelada: No se ingresó ningún correo');
        return;
    }
    
    const email = newEmail.trim();
    console.log('[EDIT EMAIL] Correo ingresado:', email);
    
    // Validar email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        console.log('[EDIT EMAIL] ❌ Error: Formato de correo inválido');
        console.log('[EDIT EMAIL] Correo rechazado:', email);
        showMessage('Por favor ingresá un correo electrónico válido', 'error');
        return;
    }
    
    // Si el email es el mismo, no hacer nada
    if (email.toLowerCase() === currentEmail.toLowerCase()) {
        console.log('[EDIT EMAIL] ⚠️ Advertencia: El correo ingresado es igual al actual');
        console.log('[EDIT EMAIL] Correo actual:', currentEmail);
        console.log('[EDIT EMAIL] Correo ingresado:', email);
        showMessage('El correo electrónico ingresado es el mismo que el actual', 'info');
        return;
    }
    
    // Mostrar confirmación antes de guardar
    const confirmMessage = `¿Confirmás que querés cambiar tu correo electrónico?\n\n` +
                          `Correo actual: ${currentEmail}\n` +
                          `Nuevo correo: ${email}`;
    
    console.log('[EDIT EMAIL] Mostrando confirmación al usuario');
    if (!confirm(confirmMessage)) {
        console.log('[EDIT EMAIL] ❌ Operación cancelada: Usuario rechazó la confirmación');
        console.log('[EDIT EMAIL] Correo que se iba a cambiar:', currentEmail, '→', email);
        return; // El usuario canceló
    }
    
    console.log('[EDIT EMAIL] ✅ Confirmación aceptada, procediendo a guardar');
    
    try {
        console.log('[EDIT EMAIL] Actualizando correo en la UI...');
        
        // Actualizar en la UI
        const emailDisplay = document.getElementById('config-email-display');
        if (!emailDisplay) {
            console.error('[EDIT EMAIL] ❌ Error: No se encontró el elemento config-email-display');
            throw new Error('Elemento config-email-display no encontrado');
        }
        emailDisplay.textContent = email;
        console.log('[EDIT EMAIL] UI actualizada correctamente');
        
        const emailFieldSecurity = document.getElementById('config-email-display-security');
        if (emailFieldSecurity) {
            emailFieldSecurity.value = email.toUpperCase();
            console.log('[EDIT EMAIL] Campo de seguridad actualizado');
        } else {
            console.warn('[EDIT EMAIL] ⚠️ Campo de seguridad no encontrado (puede ser normal)');
        }
        
        console.log('[EDIT EMAIL] Guardando en localStorage...');
        // Actualizar en localStorage (persistente incluso después del logout)
        localStorage.setItem('userEmail', email);
        localStorage.setItem('userEmailUpdated', email); // Guardar email actualizado de forma persistente
        window.configState.email = email;
        console.log('[EDIT EMAIL] ✅ Datos guardados en localStorage');
        console.log('[EDIT EMAIL] Correo guardado:', email);
        
        console.log('[EDIT EMAIL] Actualizando navbar y dropdown...');
        // Actualizar en otros lugares (navbar, dropdown)
        updateNavbarUserInfo({
            name: window.configState.name || localStorage.getItem('userName') || 'Usuario',
            email: email
        });
        console.log('[EDIT EMAIL] Navbar actualizado');
        
        // Actualizar también en la página principal si está abierta
        if (window.loadUserInfo && typeof window.loadUserInfo === 'function') {
            console.log('[EDIT EMAIL] Actualizando información en página principal...');
            window.loadUserInfo();
            console.log('[EDIT EMAIL] Página principal actualizada');
        }
        
        console.log('[EDIT EMAIL] ✅ Cambio de correo completado exitosamente');
        console.log('[EDIT EMAIL] Resumen:', {
            correoAnterior: currentEmail,
            correoNuevo: email,
            timestamp: new Date().toISOString()
        });
        
        // Mostrar alerta de confirmación
        alert('✅ Correo electrónico actualizado correctamente\n\n' +
              `Tu nuevo correo electrónico es: ${email}\n\n` +
              'Recordá que para iniciar sesión deberás usar este nuevo correo con tu contraseña actual.');
        
        // También mostrar mensaje visual
        showMessage('Correo electrónico actualizado correctamente', 'success');
        
    } catch (error) {
        console.error('[EDIT EMAIL] ❌ Error al guardar el correo:', error);
        console.error('[EDIT EMAIL] Stack trace:', error.stack);
        console.error('[EDIT EMAIL] Correo que se intentaba guardar:', email);
        showMessage('Error al actualizar el correo electrónico. Por favor, intentá nuevamente.', 'error');
    }
}

// Editar nombre
function editName() {
    const currentName = document.getElementById('config-name-display').textContent;
    const newName = prompt('Ingresá tu nuevo nombre:', currentName);
    
    if (!newName || newName.trim() === '') return;
    
    const name = newName.trim();
    
    // Actualizar en la UI
    document.getElementById('config-name-display').textContent = name;
    
    // Actualizar en localStorage
    localStorage.setItem('userName', name);
    window.configState.name = name;
    
    // Actualizar en otros lugares (navbar, dropdown)
    updateNavbarUserInfo({
        name: name,
        email: window.configState.email || localStorage.getItem('userEmail') || ''
    });
    
    // En producción, aquí harías una llamada al backend
    showMessage('Nombre actualizado correctamente', 'success');
}

// Editar teléfono
function editPhone() {
    const currentPhone = document.getElementById('config-phone-display').textContent;
    const newPhone = prompt('Ingresá tu nuevo número telefónico:', currentPhone);
    
    if (!newPhone || newPhone.trim() === '') return;
    
    const phone = newPhone.trim();
    
    // Validar formato básico de teléfono
    if (phone.length < 8) {
        showMessage('Por favor ingresá un número telefónico válido', 'error');
        return;
    }
    
    // Actualizar en la UI
    document.getElementById('config-phone-display').textContent = phone;
    
    // Actualizar en localStorage
    localStorage.setItem('userPhone', phone);
    
    // En producción, aquí harías una llamada al backend
    showMessage('Número telefónico actualizado correctamente', 'success');
}

// Función para mostrar mensajes
function showMessage(message, type = 'info') {
    // Crear elemento de mensaje
    const messageEl = document.createElement('div');
    messageEl.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#17a2b8'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        z-index: 10000;
        font-weight: 500;
        font-size: 0.95em;
        max-width: 400px;
    `;
    messageEl.textContent = message;
    document.body.appendChild(messageEl);
    
    setTimeout(() => {
        messageEl.style.opacity = '0';
        messageEl.style.transition = 'opacity 0.3s';
        setTimeout(() => {
            messageEl.remove();
        }, 300);
    }, 3000);
}

// Exportar funciones
window.configModule = {
    init: initConfig,
    switchTab: switchConfigTab,
    updateSecurityLevel: updateSecurityLevel,
    updateSecuritySettings: updateSecuritySettings,
    handleLogout: handleLogout,
    editEmail: editEmail,
    editName: editName,
    editPhone: editPhone
};


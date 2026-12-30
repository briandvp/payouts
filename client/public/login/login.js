// Login Page JavaScript

// Verificar si ya está autenticado
function checkAuth() {
    const isAuthenticated = localStorage.getItem('isAuthenticated') === 'true';
    const authExpiry = localStorage.getItem('authExpiry');
    
    if (isAuthenticated && authExpiry) {
        const now = new Date().getTime();
        if (now < parseInt(authExpiry)) {
            // Ya está autenticado, redirigir al inicio
            window.location.href = '/';
            return true;
        } else {
            // La sesión expiró
            localStorage.removeItem('isAuthenticated');
            localStorage.removeItem('authExpiry');
            localStorage.removeItem('userEmail');
        }
    }
    return false;
}

// Estado pendiente para verificación 2FA en el login
let pendingTwoFactorSession = null;
let backupCodeMode = false;

// Inicializar cuando la página carga
document.addEventListener('DOMContentLoaded', () => {
    // Verificar si ya está autenticado
    if (checkAuth()) {
        return;
    }

    setupLoginForm();
    setupTwoFactorLoginForm();
    setupPasswordToggle();
    setupGoogleLogin();
});

// Configurar formulario de login
function setupLoginForm() {
    const loginForm = document.getElementById('login-form');
    const loginButton = document.getElementById('login-button');
    const errorMessage = document.getElementById('login-error');

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;
        const rememberMe = document.getElementById('remember-me').checked;

        // Validación básica
        if (!email || !password) {
            showError('Por favor, completá todos los campos');
            return;
        }

        // Mostrar loading
        loginButton.disabled = true;
        loginButton.querySelector('.button-text').style.display = 'none';
        loginButton.querySelector('.button-loader').style.display = 'inline-block';
        hideError();

        try {
            // Intentar login
            const success = await performLogin(email, password);

            if (success) {
                const updatedEmail = localStorage.getItem('userEmailUpdated');
                const emailToSave = (updatedEmail && email.toLowerCase() === updatedEmail.toLowerCase()) 
                    ? updatedEmail 
                    : email;

                const expiryTime = rememberMe 
                    ? new Date().getTime() + (30 * 24 * 60 * 60 * 1000) // 30 días
                    : new Date().getTime() + (24 * 60 * 60 * 1000); // 1 día

                const requires2FA = await checkUserTwoFactorEnabled(emailToSave);
                if (requires2FA) {
                    showTwoFactorLoginStep({
                        email: emailToSave,
                        expiryTime,
                        provider: 'password'
                    });
                    loginButton.disabled = false;
                    loginButton.querySelector('.button-text').style.display = 'inline';
                    loginButton.querySelector('.button-loader').style.display = 'none';
                    return;
                }

                completeUserSession({
                    email: emailToSave,
                    expiryTime,
                    provider: 'password'
                });
            } else {
                showError('Credenciales incorrectas. Por favor, intentá nuevamente.');
                loginButton.disabled = false;
                loginButton.querySelector('.button-text').style.display = 'inline';
                loginButton.querySelector('.button-loader').style.display = 'none';
            }
        } catch (error) {
            console.error('Error en login:', error);
            showError('Error al iniciar sesión. Por favor, intentá nuevamente.');
            loginButton.disabled = false;
            loginButton.querySelector('.button-text').style.display = 'inline';
            loginButton.querySelector('.button-loader').style.display = 'none';
        }
    });
}

// Realizar login (puede conectarse a un API real)
async function performLogin(email, password) {
    // Por ahora, validación simple con datos dummy
    // En producción, esto se conectaría a un endpoint real del backend
    
    // Credenciales válidas (en producción esto vendría del backend)
    const validCredentials = {
        'brian7u7ramdon@gmail.com': 'admin123',
        'admin@payouts.com': 'admin123',
        'test@test.com': 'test123'
    };
    
    // Verificar si hay un email actualizado guardado
    const updatedEmail = localStorage.getItem('userEmailUpdated');
    
    // Si el email ingresado es el email actualizado, validar con el email original
    // Mapeo de emails actualizados a emails originales (para validación)
    let emailToValidate = email.toLowerCase();
    
    if (updatedEmail && email.toLowerCase() === updatedEmail.toLowerCase()) {
        // El usuario está intentando hacer login con el email actualizado
        // Validar con el email original (asumiendo que el original era brian7u7ramdon@gmail.com)
        // En producción, esto vendría de la base de datos
        emailToValidate = 'brian7u7ramdon@gmail.com';
    }

    // Simular delay de red
    await new Promise(resolve => setTimeout(resolve, 800));

    // Validar credenciales
    if (validCredentials[emailToValidate] === password || validCredentials[email.toLowerCase()] === password) {
        return true;
    }

    // Si hay un endpoint de login, intentar conectarse
    try {
        const API_BASE_URL = getApiUrl();
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        if (response.ok) {
            const data = await response.json();
            if (data.token) {
                localStorage.setItem('authToken', data.token);
                return true;
            }
        }
    } catch (error) {
        console.log('No hay endpoint de login disponible, usando validación local');
    }

    return false;
}

// Obtener URL del API
function getApiUrl() {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return 'http://localhost:3000/api';
    }
    return '/api';
}

// Configurar toggle de contraseña
function setupPasswordToggle() {
    const passwordInput = document.getElementById('password');
    const passwordToggle = document.getElementById('password-toggle');

    passwordToggle.addEventListener('click', () => {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        
        // Cambiar ícono
        const eyeIcon = passwordToggle.querySelector('.eye-icon');
        eyeIcon.textContent = type === 'password' ? '👁️' : '🙈';
    });
}

// Mostrar error
function showError(message) {
    const errorMessage = document.getElementById('login-error');
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
}

// Ocultar error
function hideError() {
    const errorMessage = document.getElementById('login-error');
    errorMessage.style.display = 'none';
}

// Manejar "Olvidé mi contraseña"
document.getElementById('forgot-password')?.addEventListener('click', (e) => {
    e.preventDefault();
    alert('Funcionalidad de recuperación de contraseña próximamente disponible.');
});

// El enlace de registro ahora apunta directamente a /login/register.html
// No necesitamos interceptar el clic, el navegador manejará la navegación

// Configurar login con Google
function setupGoogleLogin() {
    const googleButton = document.getElementById('google-login-button');
    
    if (!googleButton) {
        console.log('[GOOGLE LOGIN] Botón de Google no encontrado');
        return;
    }
    
    console.log('[GOOGLE LOGIN] Configurando login con Google...');
    
    // Esperar a que Google Identity Services esté cargado
    const initGoogleSignIn = () => {
        if (window.google && window.google.accounts) {
            console.log('[GOOGLE LOGIN] Google Identity Services cargado');
            
            // Inicializar Google Sign-In
            const clientId = window.GOOGLE_CONFIG?.CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
            
            if (clientId === 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com') {
                console.warn('[GOOGLE LOGIN] ⚠️ Client ID no configurado. Por favor, configura tu Client ID en /login/google-config.js');
            }
            
            window.google.accounts.id.initialize({
                client_id: clientId,
                callback: handleGoogleSignIn,
                auto_select: false,
                cancel_on_tap_outside: true
            });
            
            console.log('[GOOGLE LOGIN] Google Sign-In inicializado');
        } else {
            // Reintentar después de un breve delay
            setTimeout(initGoogleSignIn, 100);
        }
    };
    
    // Manejar clic en el botón de Google
    googleButton.addEventListener('click', () => {
        console.log('[GOOGLE LOGIN] Botón de Google clickeado');
        
        if (window.google && window.google.accounts) {
            const clientId = window.GOOGLE_CONFIG?.CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
            
            if (clientId === 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com') {
                alert('⚠️ Google Client ID no configurado.\n\nPor favor, configura tu Client ID en /login/google-config.js\n\nVer instrucciones en GOOGLE_SETUP.md');
                return;
            }
            
            // Usar el método renderButton() que maneja el flujo correctamente
            // Primero intentar mostrar One Tap
            window.google.accounts.id.prompt((notification) => {
                if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
                    // Si One Tap no está disponible, usar el flujo de popup
                    console.log('[GOOGLE LOGIN] One Tap no disponible, usando flujo de popup');
                    // Crear un div temporal para renderizar el botón
                    const tempDiv = document.createElement('div');
                    tempDiv.id = 'google-signin-temp';
                    document.body.appendChild(tempDiv);
                    
                    window.google.accounts.id.renderButton(
                        tempDiv,
                        {
                            type: 'standard',
                            theme: 'outline',
                            size: 'large',
                            text: 'signin_with',
                            width: 300,
                            callback: handleGoogleSignIn
                        }
                    );
                    
                    // Simular clic en el botón renderizado
                    setTimeout(() => {
                        const renderedButton = tempDiv.querySelector('div[role="button"]');
                        if (renderedButton) {
                            renderedButton.click();
                        } else {
                            // Fallback: usar el método directo
                            window.google.accounts.oauth2.initTokenClient({
                                client_id: clientId,
                                scope: 'email profile',
                                callback: handleGoogleTokenResponse,
                            }).requestAccessToken();
                        }
                    }, 100);
                }
            });
        } else {
            // Fallback: mostrar instrucciones
            console.warn('[GOOGLE LOGIN] Google Identity Services no está cargado');
            handleGoogleLoginManual();
        }
    });
    
    // Intentar inicializar cuando la página carga
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGoogleSignIn);
    } else {
        initGoogleSignIn();
    }
}

// Manejar respuesta de Google Sign-In (One Tap)
function handleGoogleSignIn(response) {
    console.log('[GOOGLE LOGIN] Respuesta recibida de Google');
    
    try {
        // Decodificar el JWT token
        const payload = JSON.parse(atob(response.credential.split('.')[1]));
        console.log('[GOOGLE LOGIN] Datos del usuario:', payload);
        
        const userEmail = payload.email;
        const userName = payload.name || payload.given_name || userEmail.split('@')[0];
        const userPicture = payload.picture;
        
        // Guardar sesión
        saveGoogleSession(userEmail, userName, userPicture);
        
    } catch (error) {
        console.error('[GOOGLE LOGIN] ❌ Error al procesar respuesta:', error);
        showError('Error al iniciar sesión con Google. Por favor, intentá nuevamente.');
    }
}

// Manejar token de OAuth2 (método alternativo)
function handleGoogleTokenResponse(tokenResponse) {
    console.log('[GOOGLE LOGIN] Token recibido');
    
    // Obtener información del usuario usando el token
    fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
            'Authorization': `Bearer ${tokenResponse.access_token}`
        }
    })
    .then(response => response.json())
    .then(data => {
        console.log('[GOOGLE LOGIN] Datos del usuario:', data);
        
        const userEmail = data.email;
        const userName = data.name || data.given_name || userEmail.split('@')[0];
        const userPicture = data.picture;
        
        // Guardar sesión
        saveGoogleSession(userEmail, userName, userPicture);
    })
    .catch(error => {
        console.error('[GOOGLE LOGIN] ❌ Error al obtener datos del usuario:', error);
        showError('Error al obtener información de Google. Por favor, intentá nuevamente.');
    });
}

// Guardar sesión de Google
async function saveGoogleSession(userEmail, userName, userPicture) {
    const expiryTime = new Date().getTime() + (30 * 24 * 60 * 60 * 1000); // 30 días

    const requires2FA = await checkUserTwoFactorEnabled(userEmail);
    if (requires2FA) {
        showTwoFactorLoginStep({
            email: userEmail,
            name: userName,
            picture: userPicture,
            expiryTime,
            provider: 'google'
        });
        return;
    }

    completeUserSession({
        email: userEmail,
        name: userName,
        picture: userPicture,
        expiryTime,
        provider: 'google'
    });
}

// Verificar si el usuario tiene 2FA activado en el backend
async function checkUserTwoFactorEnabled(email) {
    try {
        const response = await fetch(`${getApiUrl()}/security/2fa/status`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-User-Id': email.trim().toLowerCase()
            }
        });
        if (!response.ok) return false;
        const data = await response.json();
        return Boolean(data.enabled);
    } catch (error) {
        console.warn('[2FA LOGIN] No se pudo consultar el estado 2FA en el servidor:', error);
        return false;
    }
}

// Completar creación de sesión y redirigir
function completeUserSession(session) {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('authExpiry', session.expiryTime.toString());
    localStorage.setItem('userEmail', session.email);

    if (session.provider === 'google') {
        if (session.name) localStorage.setItem('userName', session.name);
        localStorage.setItem('userEmailUpdated', session.email);
        localStorage.setItem('authProvider', 'google');
        if (session.picture) localStorage.setItem('userPicture', session.picture);
    }

    window.location.href = '/';
}

// Mostrar paso de verificación 2FA en la pantalla de login
function showTwoFactorLoginStep(session) {
    pendingTwoFactorSession = session;
    backupCodeMode = false;

    const loginForm = document.getElementById('login-form');
    const twoFactorForm = document.getElementById('two-factor-login-form');
    const divider = document.getElementById('login-divider');
    const social = document.querySelector('.social-login');
    const footer = document.querySelector('.login-footer');
    const subtitle = document.querySelector('.login-subtitle');

    if (loginForm) loginForm.style.display = 'none';
    if (divider) divider.style.display = 'none';
    if (social) social.style.display = 'none';
    if (footer) footer.style.display = 'none';
    if (twoFactorForm) twoFactorForm.style.display = 'block';
    if (subtitle) subtitle.textContent = `Cuenta protegida: ${session.email}`;

    updateTwoFactorLoginModeUI();
    hideTwoFactorError();

    const codeInput = document.getElementById('login-2fa-code');
    if (codeInput) {
        codeInput.value = '';
        codeInput.focus();
    }
}

function updateTwoFactorLoginModeUI() {
    const codeInput = document.getElementById('login-2fa-code');
    const hint = document.getElementById('two-factor-login-hint');
    const label = document.getElementById('login-2fa-label');
    const toggleBtn = document.getElementById('toggle-backup-code-mode');

    if (!codeInput) return;

    if (backupCodeMode) {
        codeInput.placeholder = 'XXXX-XXXX';
        codeInput.maxLength = 12;
        codeInput.inputMode = 'text';
        codeInput.classList.add('backup-mode');
        if (label) label.textContent = 'Código de respaldo (un solo uso)';
        if (hint) hint.textContent = 'Ingresá uno de tus códigos de respaldo de 8 caracteres (ej. ABCD-1234).';
        if (toggleBtn) toggleBtn.textContent = 'Usar código de la app autenticadora';
    } else {
        codeInput.placeholder = '000000';
        codeInput.maxLength = 6;
        codeInput.inputMode = 'numeric';
        codeInput.classList.remove('backup-mode');
        if (label) label.textContent = 'Código de 6 dígitos';
        if (hint) hint.textContent = 'Ingresá el código de 6 dígitos generado por tu aplicación autenticadora.';
        if (toggleBtn) toggleBtn.textContent = 'Usar código de respaldo';
    }
    codeInput.value = '';
    codeInput.focus();
}

function showTwoFactorError(message) {
    const el = document.getElementById('two-factor-login-error');
    if (el) {
        el.textContent = message;
        el.style.display = 'block';
    }
}

function hideTwoFactorError() {
    const el = document.getElementById('two-factor-login-error');
    if (el) {
        el.style.display = 'none';
    }
}

function setupTwoFactorLoginForm() {
    const form = document.getElementById('two-factor-login-form');
    const codeInput = document.getElementById('login-2fa-code');
    const verifyBtn = document.getElementById('verify-2fa-button');
    const toggleModeBtn = document.getElementById('toggle-backup-code-mode');
    const cancelBtn = document.getElementById('cancel-2fa-login');

    if (!form || !codeInput) return;

    codeInput.addEventListener('input', () => {
        if (!backupCodeMode) {
            codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
        }
        hideTwoFactorError();
    });

    if (toggleModeBtn) {
        toggleModeBtn.addEventListener('click', () => {
            backupCodeMode = !backupCodeMode;
            hideTwoFactorError();
            updateTwoFactorLoginModeUI();
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            pendingTwoFactorSession = null;
            const loginForm = document.getElementById('login-form');
            const divider = document.getElementById('login-divider');
            const social = document.querySelector('.social-login');
            const footer = document.querySelector('.login-footer');
            const subtitle = document.querySelector('.login-subtitle');

            form.style.display = 'none';
            if (loginForm) loginForm.style.display = 'block';
            if (divider) divider.style.display = 'flex';
            if (social) social.style.display = 'block';
            if (footer) footer.style.display = 'block';
            if (subtitle) subtitle.textContent = 'Ingresá tus credenciales para acceder al sistema';
            hideTwoFactorError();
        });
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!pendingTwoFactorSession) return;

        const code = codeInput.value.trim();
        if (!backupCodeMode && !/^\d{6}$/.test(code)) {
            showTwoFactorError('Ingresá un código válido de 6 dígitos.');
            return;
        }
        if (backupCodeMode && code.replace(/[\s-]+/g, '').length !== 8) {
            showTwoFactorError('Ingresá un código de respaldo válido (formato XXXX-XXXX).');
            return;
        }

        verifyBtn.disabled = true;
        verifyBtn.querySelector('.button-text').style.display = 'none';
        verifyBtn.querySelector('.button-loader').style.display = 'inline-block';
        hideTwoFactorError();

        try {
            const response = await fetch(`${getApiUrl()}/security/2fa/verify`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-User-Id': pendingTwoFactorSession.email.trim().toLowerCase()
                },
                body: JSON.stringify({ code })
            });
            const data = await response.json();

            if (!response.ok || !data.valid) {
                throw new Error(data.error || 'Código inválido o expirado.');
            }

            completeUserSession(pendingTwoFactorSession);
        } catch (error) {
            showTwoFactorError(error.message || 'No se pudo verificar el código 2FA.');
            verifyBtn.disabled = false;
            verifyBtn.querySelector('.button-text').style.display = 'inline';
            verifyBtn.querySelector('.button-loader').style.display = 'none';
            codeInput.select();
            codeInput.focus();
        }
    });
}

// Método manual de login con Google (fallback/información)
function handleGoogleLoginManual() {
    console.log('[GOOGLE LOGIN] Mostrando instrucciones manuales');
    alert('Para usar el login con Google, necesitás configurar un Client ID de Google.\n\n' +
          'Pasos:\n' +
          '1. Ve a https://console.cloud.google.com/\n' +
          '2. Crea un proyecto o selecciona uno existente\n' +
          '3. Habilita Google+ API\n' +
          '4. Crea credenciales OAuth 2.0\n' +
          '5. Agrega http://localhost:8080 como origen autorizado\n' +
          '6. Reemplaza YOUR_GOOGLE_CLIENT_ID en login.js con tu Client ID real');
}


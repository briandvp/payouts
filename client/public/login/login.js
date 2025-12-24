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

// Inicializar cuando la página carga
document.addEventListener('DOMContentLoaded', () => {
    // Verificar si ya está autenticado
    if (checkAuth()) {
        return;
    }

    setupLoginForm();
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
                // Guardar sesión
                const expiryTime = rememberMe 
                    ? new Date().getTime() + (30 * 24 * 60 * 60 * 1000) // 30 días
                    : new Date().getTime() + (24 * 60 * 60 * 1000); // 1 día

                localStorage.setItem('isAuthenticated', 'true');
                localStorage.setItem('authExpiry', expiryTime.toString());
                
                // Si hay un email actualizado guardado y el usuario hizo login con ese email,
                // usar el email actualizado. Si no, usar el email ingresado.
                const updatedEmail = localStorage.getItem('userEmailUpdated');
                const emailToSave = (updatedEmail && email.toLowerCase() === updatedEmail.toLowerCase()) 
                    ? updatedEmail 
                    : email;
                
                localStorage.setItem('userEmail', emailToSave);

                // Redirigir al inicio
                window.location.href = '/';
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
function saveGoogleSession(userEmail, userName, userPicture) {
    const expiryTime = new Date().getTime() + (30 * 24 * 60 * 60 * 1000); // 30 días
    
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('authExpiry', expiryTime.toString());
    localStorage.setItem('userEmail', userEmail);
    localStorage.setItem('userName', userName);
    localStorage.setItem('userEmailUpdated', userEmail);
    localStorage.setItem('authProvider', 'google');
    if (userPicture) {
        localStorage.setItem('userPicture', userPicture);
    }
    
    console.log('[GOOGLE LOGIN] ✅ Sesión guardada correctamente');
    console.log('[GOOGLE LOGIN] Email:', userEmail);
    console.log('[GOOGLE LOGIN] Nombre:', userName);
    
    // Redirigir al inicio
    window.location.href = '/';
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


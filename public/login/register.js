// Register Page JavaScript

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

    setupRegisterForm();
    setupPasswordToggles();
    setupGoogleRegister();
});

// Configurar formulario de registro
function setupRegisterForm() {
    const registerForm = document.getElementById('register-form');
    const registerButton = document.getElementById('register-button');
    const errorMessage = document.getElementById('register-error');

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('register-name').value.trim();
        const email = document.getElementById('register-email').value.trim();
        const password = document.getElementById('register-password').value;
        const passwordConfirm = document.getElementById('register-password-confirm').value;
        const termsAccepted = document.getElementById('register-terms').checked;

        // Validación básica
        if (!name || !email || !password || !passwordConfirm) {
            showError('Por favor, completá todos los campos');
            return;
        }

        if (!termsAccepted) {
            showError('Debés aceptar los términos y condiciones');
            return;
        }

        // Validar email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            showError('Por favor ingresá un correo electrónico válido');
            return;
        }

        // Validar contraseña
        if (password.length < 8) {
            showError('La contraseña debe tener al menos 8 caracteres');
            return;
        }

        if (!/(?=.*[A-Z])/.test(password)) {
            showError('La contraseña debe contener al menos una mayúscula');
            return;
        }

        if (!/(?=.*[!@#$%^&*(),.?":{}|<>])/.test(password)) {
            showError('La contraseña debe contener al menos un carácter especial');
            return;
        }

        // Verificar que las contraseñas coincidan
        if (password !== passwordConfirm) {
            showError('Las contraseñas no coinciden');
            return;
        }

        // Mostrar loading
        registerButton.disabled = true;
        registerButton.querySelector('.button-text').style.display = 'none';
        registerButton.querySelector('.button-loader').style.display = 'inline-block';
        hideError();

        try {
            // Intentar registro
            const success = await performRegister(name, email, password);

            if (success) {
                // Guardar sesión
                const expiryTime = new Date().getTime() + (30 * 24 * 60 * 60 * 1000); // 30 días

                localStorage.setItem('isAuthenticated', 'true');
                localStorage.setItem('authExpiry', expiryTime.toString());
                localStorage.setItem('userEmail', email);
                localStorage.setItem('userName', name);
                localStorage.setItem('userEmailUpdated', email);
                localStorage.setItem('authProvider', 'email');

                // Mostrar mensaje de éxito
                alert('✅ Cuenta creada exitosamente\n\n' +
                      `Bienvenido/a, ${name}!\n\n` +
                      'Tu cuenta ha sido creada correctamente.');

                // Redirigir al inicio
                window.location.href = '/';
            } else {
                showError('Error al crear la cuenta. Por favor, intentá nuevamente.');
                registerButton.disabled = false;
                registerButton.querySelector('.button-text').style.display = 'inline';
                registerButton.querySelector('.button-loader').style.display = 'none';
            }
        } catch (error) {
            console.error('Error en registro:', error);
            showError('Error al crear la cuenta. Por favor, intentá nuevamente.');
            registerButton.disabled = false;
            registerButton.querySelector('.button-text').style.display = 'inline';
            registerButton.querySelector('.button-loader').style.display = 'none';
        }
    });
}

// Realizar registro (puede conectarse a un API real)
async function performRegister(name, email, password) {
    console.log('[REGISTER] Iniciando registro');
    console.log('[REGISTER] Nombre:', name);
    console.log('[REGISTER] Email:', email);
    
    // Verificar si el email ya existe (en producción esto vendría del backend)
    const existingEmails = [
        'brian7u7ramdon@gmail.com',
        'admin@payouts.com',
        'test@test.com'
    ];
    
    if (existingEmails.includes(email.toLowerCase())) {
        console.log('[REGISTER] ❌ Error: Email ya registrado');
        showError('Este correo electrónico ya está registrado');
        return false;
    }

    // Simular delay de red
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Si hay un endpoint de registro, intentar conectarse
    try {
        const API_BASE_URL = getApiUrl();
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, email, password })
        });

        if (response.ok) {
            const data = await response.json();
            console.log('[REGISTER] ✅ Registro exitoso desde API');
            return true;
        } else {
            const errorData = await response.json();
            console.log('[REGISTER] Error del API:', errorData);
            showError(errorData.message || 'Error al crear la cuenta');
            return false;
        }
    } catch (error) {
        console.log('[REGISTER] No hay endpoint de registro disponible, usando registro local');
        // En desarrollo, permitir registro local
        console.log('[REGISTER] ✅ Registro local exitoso');
        return true;
    }
}

// Obtener URL del API
function getApiUrl() {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return 'http://localhost:3000/api';
    }
    return '/api';
}

// Configurar toggles de contraseña
function setupPasswordToggles() {
    const passwordInput = document.getElementById('register-password');
    const passwordToggle = document.getElementById('register-password-toggle');
    const passwordConfirmInput = document.getElementById('register-password-confirm');
    const passwordConfirmToggle = document.getElementById('register-password-confirm-toggle');

    passwordToggle?.addEventListener('click', () => {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        const eyeIcon = passwordToggle.querySelector('.eye-icon');
        eyeIcon.textContent = type === 'password' ? '👁️' : '🙈';
    });

    passwordConfirmToggle?.addEventListener('click', () => {
        const type = passwordConfirmInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordConfirmInput.setAttribute('type', type);
        const eyeIcon = passwordConfirmToggle.querySelector('.eye-icon');
        eyeIcon.textContent = type === 'password' ? '👁️' : '🙈';
    });
}

// Mostrar error
function showError(message) {
    const errorMessage = document.getElementById('register-error');
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
}

// Ocultar error
function hideError() {
    const errorMessage = document.getElementById('register-error');
    errorMessage.style.display = 'none';
}

// Configurar registro con Google
function setupGoogleRegister() {
    const googleButton = document.getElementById('google-register-button');
    
    if (!googleButton) {
        console.log('[GOOGLE REGISTER] Botón de Google no encontrado');
        return;
    }
    
    console.log('[GOOGLE REGISTER] Configurando registro con Google...');
    
    // Esperar a que Google Identity Services esté cargado
    const initGoogleSignIn = () => {
        if (window.google && window.google.accounts) {
            console.log('[GOOGLE REGISTER] Google Identity Services cargado');
            
            // Inicializar Google Sign-In
            const clientId = window.GOOGLE_CONFIG?.CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
            
            if (clientId === 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com') {
                console.warn('[GOOGLE REGISTER] ⚠️ Client ID no configurado. Por favor, configura tu Client ID en /login/google-config.js');
            }
            
            window.google.accounts.id.initialize({
                client_id: clientId,
                callback: handleGoogleRegister,
                auto_select: false,
                cancel_on_tap_outside: true
            });
            
            console.log('[GOOGLE REGISTER] Google Sign-In inicializado');
        } else {
            // Reintentar después de un breve delay
            setTimeout(initGoogleSignIn, 100);
        }
    };
    
    // Manejar clic en el botón de Google
    googleButton.addEventListener('click', () => {
        console.log('[GOOGLE REGISTER] Botón de Google clickeado');
        
        if (window.google && window.google.accounts) {
            const clientId = window.GOOGLE_CONFIG?.CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
            
            if (clientId === 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com') {
                alert('⚠️ Google Client ID no configurado.\n\nPor favor, configura tu Client ID en /login/google-config.js\n\nVer instrucciones en GOOGLE_SETUP.md');
                return;
            }
            
            // Usar el método prompt() que maneja el flujo correctamente
            window.google.accounts.id.prompt((notification) => {
                if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
                    // Si One Tap no está disponible, usar el flujo de popup
                    console.log('[GOOGLE REGISTER] One Tap no disponible, usando flujo de popup');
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
                            text: 'signup_with',
                            width: 300,
                            callback: handleGoogleRegister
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
            console.warn('[GOOGLE REGISTER] Google Identity Services no está cargado');
            handleGoogleRegisterManual();
        }
    });
    
    // Intentar inicializar cuando la página carga
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGoogleSignIn);
    } else {
        initGoogleSignIn();
    }
}

// Manejar registro con Google (One Tap)
function handleGoogleRegister(response) {
    console.log('[GOOGLE REGISTER] Respuesta recibida de Google');
    
    try {
        // Decodificar el JWT token
        const payload = JSON.parse(atob(response.credential.split('.')[1]));
        console.log('[GOOGLE REGISTER] Datos del usuario:', payload);
        
        const userEmail = payload.email;
        const userName = payload.name || payload.given_name || userEmail.split('@')[0];
        const userPicture = payload.picture;
        
        // Guardar sesión (registro automático con Google)
        saveGoogleSession(userEmail, userName, userPicture, true);
        
    } catch (error) {
        console.error('[GOOGLE REGISTER] ❌ Error al procesar respuesta:', error);
        showError('Error al registrarse con Google. Por favor, intentá nuevamente.');
    }
}

// Manejar token de OAuth2 (método alternativo)
function handleGoogleTokenResponse(tokenResponse) {
    console.log('[GOOGLE REGISTER] Token recibido');
    
    // Obtener información del usuario usando el token
    fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
            'Authorization': `Bearer ${tokenResponse.access_token}`
        }
    })
    .then(response => response.json())
    .then(data => {
        console.log('[GOOGLE REGISTER] Datos del usuario:', data);
        
        const userEmail = data.email;
        const userName = data.name || data.given_name || userEmail.split('@')[0];
        const userPicture = data.picture;
        
        // Guardar sesión (registro automático con Google)
        saveGoogleSession(userEmail, userName, userPicture, true);
    })
    .catch(error => {
        console.error('[GOOGLE REGISTER] ❌ Error al obtener datos del usuario:', error);
        showError('Error al obtener información de Google. Por favor, intentá nuevamente.');
    });
}

// Guardar sesión de Google (para registro o login)
function saveGoogleSession(userEmail, userName, userPicture, isRegister = false) {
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
    
    console.log('[GOOGLE REGISTER] ✅ Sesión guardada correctamente');
    console.log('[GOOGLE REGISTER] Email:', userEmail);
    console.log('[GOOGLE REGISTER] Nombre:', userName);
    console.log('[GOOGLE REGISTER] Es registro:', isRegister);
    
    // Mostrar mensaje de éxito
    if (isRegister) {
        alert('✅ Cuenta creada exitosamente con Google\n\n' +
              `Bienvenido/a, ${userName}!\n\n` +
              'Tu cuenta ha sido creada y ya estás autenticado.');
    }
    
    // Redirigir al inicio
    window.location.href = '/';
}

// Método manual de registro con Google (fallback/información)
function handleGoogleRegisterManual() {
    console.log('[GOOGLE REGISTER] Mostrando instrucciones manuales');
    alert('Para usar el registro con Google, necesitás configurar un Client ID de Google.\n\n' +
          'Pasos:\n' +
          '1. Ve a https://console.cloud.google.com/\n' +
          '2. Crea un proyecto o selecciona uno existente\n' +
          '3. Habilita Google+ API\n' +
          '4. Crea credenciales OAuth 2.0\n' +
          '5. Agrega http://localhost:8080 como origen autorizado\n' +
          '6. Reemplaza YOUR_GOOGLE_CLIENT_ID en register.js con tu Client ID real');
}


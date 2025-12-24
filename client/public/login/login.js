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

// Manejar registro
document.querySelector('.register-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    alert('Funcionalidad de registro próximamente disponible.');
});


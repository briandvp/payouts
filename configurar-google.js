#!/usr/bin/env node

/**
 * Script para configurar el Client ID de Google OAuth
 * Uso: node configurar-google.js TU_CLIENT_ID_AQUI
 */

const fs = require('fs');
const path = require('path');

// Obtener el Client ID del argumento de línea de comandos
const clientId = process.argv[2];

if (!clientId) {
    console.log('❌ Error: Debes proporcionar el Client ID de Google');
    console.log('');
    console.log('Uso: node configurar-google.js TU_CLIENT_ID_AQUI');
    console.log('');
    console.log('Ejemplo:');
    console.log('  node configurar-google.js 123456789-abcdefghijklmnop.apps.googleusercontent.com');
    process.exit(1);
}

// Validar formato básico del Client ID
if (!clientId.includes('.apps.googleusercontent.com')) {
    console.log('⚠️  Advertencia: El Client ID no parece tener el formato correcto');
    console.log('   Formato esperado: xxxxxx-xxxxx.apps.googleusercontent.com');
    console.log('');
}

// Ruta del archivo de configuración
const configPath = path.join(__dirname, 'client', 'public', 'login', 'google-config.js');

// Leer el archivo actual
let configContent = fs.readFileSync(configPath, 'utf8');

// Reemplazar el Client ID
const oldClientId = 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
const newConfigContent = configContent.replace(
    `CLIENT_ID: '${oldClientId}'`,
    `CLIENT_ID: '${clientId}'`
);

// Verificar que se hizo el reemplazo
if (configContent === newConfigContent) {
    console.log('❌ Error: No se pudo encontrar el placeholder para reemplazar');
    console.log('   Verifica que el archivo google-config.js tenga el formato correcto');
    process.exit(1);
}

// Escribir el archivo actualizado
fs.writeFileSync(configPath, newConfigContent, 'utf8');

console.log('✅ Client ID configurado exitosamente!');
console.log('');
console.log(`   Client ID: ${clientId}`);
console.log(`   Archivo: ${configPath}`);
console.log('');
console.log('📝 Próximos pasos:');
console.log('   1. Reinicia el servidor si está corriendo');
console.log('   2. Ve a http://localhost:8080/lg');
console.log('   3. Prueba el login con Google');
console.log('');


# 🚀 Guía Rápida: Configurar Google OAuth

## Paso 1: Obtener el Client ID de Google

### 1.1. Abre Google Cloud Console
Abre tu navegador Brave (normal, no automatizado) y ve a:
```
https://console.cloud.google.com/apis/credentials
```

### 1.2. Crear un Proyecto (si no tienes uno)
1. Haz clic en el selector de proyectos (arriba a la izquierda, dice "Seleccionar un proyecto")
2. Haz clic en **"NUEVO PROYECTO"**
3. Nombre del proyecto: `Payouts App`
4. Haz clic en **"CREAR"**
5. Espera unos segundos y selecciona el proyecto recién creado

### 1.3. Configurar la Pantalla de Consentimiento OAuth
1. En el menú lateral izquierdo, ve a **"APIs y servicios"** > **"Pantalla de consentimiento OAuth"**
2. Selecciona **"Externo"** (o "Interno" si tienes Google Workspace)
3. Haz clic en **"CREAR"**
4. Completa los campos obligatorios:
   - **Nombre de la aplicación**: `Payouts`
   - **Correo electrónico de asistencia al usuario**: Tu email (ej: `1brianone1@gmail.com`)
   - **Correo electrónico del desarrollador**: Tu email
5. Haz clic en **"GUARDAR Y CONTINUAR"**
6. En **"Scopes"**, haz clic en **"GUARDAR Y CONTINUAR"** (no necesitas agregar nada por ahora)
7. En **"Usuarios de prueba"**, agrega tu email (`1brianone1@gmail.com`) si estás en modo de prueba
8. Haz clic en **"GUARDAR Y CONTINUAR"**
9. Revisa y haz clic en **"VOLVER AL PANEL"**

### 1.4. Crear las Credenciales OAuth 2.0
1. En el menú lateral, ve a **"APIs y servicios"** > **"Credenciales"**
2. Haz clic en **"+ CREAR CREDENCIALES"** (arriba)
3. Selecciona **"ID de cliente de OAuth 2.0"**

4. En el formulario que aparece:
   - **Tipo de aplicación**: Selecciona **"Aplicación web"**
   - **Nombre**: `Payouts Web Client`

5. En **"Orígenes autorizados de JavaScript"**, haz clic en **"+ AGREGAR URI"** y agrega:
   ```
   http://localhost:8080
   ```
   Luego agrega otro:
   ```
   http://127.0.0.1:8080
   ```

6. En **"URI de redirección autorizados"**, haz clic en **"+ AGREGAR URI"** y agrega:
   ```
   http://localhost:8080
   ```
   Luego agrega otro:
   ```
   http://127.0.0.1:8080
   ```

7. Haz clic en **"CREAR"**

8. **¡IMPORTANTE!** Se abrirá un modal con tu Client ID. **CÓPIALO COMPLETO**
   - Formato: `xxxxxx-xxxxx.apps.googleusercontent.com`
   - Ejemplo: `123456789-abcdefghijklmnop.apps.googleusercontent.com`

## Paso 2: Configurar el Client ID en el Código

Una vez que tengas el Client ID, dímelo y yo lo configuraré automáticamente en el archivo `google-config.js`.

O si prefieres hacerlo manualmente:
1. Abre el archivo `client/public/login/google-config.js`
2. Reemplaza `YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com` con tu Client ID real
3. Guarda el archivo

## Paso 3: Probar el Login con Google

Después de configurar el Client ID:
1. Reinicia el servidor si está corriendo
2. Ve a `http://localhost:8080/lg`
3. Haz clic en **"Continuar con Google"** o **"Registrarse con Google"**
4. Deberías ver la pantalla de login de Google
5. Después de autenticarte, serás redirigido a la aplicación

## ⚠️ Notas Importantes

- **Modo de Prueba**: Si tu aplicación está en modo de prueba, solo los usuarios agregados en "Usuarios de prueba" podrán iniciar sesión.
- **Dominios**: Los dominios `localhost:8080` y `127.0.0.1:8080` solo funcionan en desarrollo local.
- **Producción**: Para producción, necesitarás agregar tu dominio real en "Orígenes autorizados de JavaScript".

## 🆘 Si Tienes Problemas

- **Error "invalid_client"**: Verifica que el Client ID esté correctamente copiado (sin espacios)
- **Error "redirect_uri_mismatch"**: Verifica que las URIs estén exactamente como se muestran arriba
- **No aparece el botón de Google**: Abre la consola del navegador (F12) y revisa si hay errores


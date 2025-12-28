# 🚀 Guía de Deploy en Vercel - Payouts

Esta guía documenta los errores comunes y sus soluciones para asegurar un deploy exitoso en Vercel.

## ⚠️ Errores Comunes y Soluciones

### 1. Error: Loop infinito en página de login (`/lg`)

**Síntoma:**
- La página se recarga infinitamente
- No se puede acceder al login
- Errores en consola relacionados con redirecciones

**Causa:**
- `app.js` se ejecutaba en todas las páginas, incluyendo `/lg`
- `app.js` verifica autenticación y redirige a `/lg` si no está autenticado
- Esto creaba un loop: `/lg` → carga `app.js` → redirige a `/lg` → loop infinito

**Solución:**
1. Agregar protección en `app.js` para no ejecutarse en páginas de login:
   ```javascript
   // En client/public/app.js y public/app.js
   document.addEventListener('DOMContentLoaded', () => {
       // No ejecutar si estamos en la página de login
       if (window.location.pathname === '/lg' || window.location.pathname.startsWith('/login/')) {
           return;
       }
       // ... resto del código
   });
   ```

2. Configurar rewrite en `vercel.json`:
   ```json
   {
     "rewrites": [
       {
         "source": "/lg",
         "destination": "/login/login.html"
       }
     ]
   }
   ```

**Archivos afectados:**
- `client/public/app.js`
- `public/app.js` (se genera con `npm run build`)
- `vercel.json`

---

### 2. Error: 404 en endpoints de API (`/api/transactions`)

**Síntoma:**
- Errores 404 al hacer fetch a `/api/transactions`
- `allTransactions.forEach is not a function`
- `transactions.filter is not a function`
- La aplicación no carga datos

**Causa:**
- Las rutas de Express tenían prefijo `/api/transactions`
- Vercel rewrite `/api/(.*)` → `/api/index.ts` ya maneja el prefijo `/api`
- El handler recibía `/transactions` pero Express buscaba `/api/transactions`
- Desajuste entre la URL que llega y las rutas configuradas

**Solución:**
1. **Rutas de Express SIN prefijo `/api`**:
   ```typescript
   // En api/index.ts
   // ❌ INCORRECTO:
   app.use('/api/transactions', createTransactionRoutes(transactionController));
   
   // ✅ CORRECTO:
   app.use('/transactions', createTransactionRoutes(transactionController));
   app.use('/reports', createReportRoutes(reportController));
   ```

2. **Handler que maneja correctamente la URL**:
   ```typescript
   // El handler debe extraer la parte después de /api/
   const originalUrl = req.url || '/';
   let urlToUse = originalUrl;
   if (originalUrl.startsWith('/api/')) {
     urlToUse = originalUrl.substring(5); // Remover '/api/'
   }
   ```

**Archivos afectados:**
- `api/index.ts`

---

### 3. Error: Archivos faltantes en `public/`

**Síntoma:**
- Página de login no carga (`/lg` devuelve 404)
- Archivos CSS/JS no se encuentran
- Estilos rotos

**Causa:**
- El script de build solo copiaba `index.html`, `app.js`, `styles.css`
- No copiaba carpetas `login/`, `config/`, `estadisticas/`
- Vercel sirve archivos desde `public/`, no desde `client/public/`

**Solución:**
Actualizar el script de build en `package.json`:
```json
{
  "scripts": {
    "build": "node -e \"const fs=require('fs');const path=require('path');function copyRecursive(src,dest){if(!fs.existsSync(dest))fs.mkdirSync(dest,{recursive:true});const entries=fs.readdirSync(src,{withFileTypes:true});for(const entry of entries){const srcPath=path.join(src,entry.name);const destPath=path.join(dest,entry.name);if(entry.isDirectory()){copyRecursive(srcPath,destPath);}else{fs.copyFileSync(srcPath,destPath);}}}if(!fs.existsSync('public'))fs.mkdirSync('public',{recursive:true});['index.html','app.js','styles.css'].forEach(f=>{try{fs.copyFileSync(path.join('client/public',f),path.join('public',f));}catch(e){}});if(fs.existsSync('client/public/login'))copyRecursive('client/public/login','public/login');if(fs.existsSync('client/public/config'))copyRecursive('client/public/config','public/config');if(fs.existsSync('client/public/estadisticas'))copyRecursive('client/public/estadisticas','public/estadisticas');\""
  }
}
```

**Archivos afectados:**
- `package.json`

---

## ✅ Checklist Pre-Deploy

Antes de hacer deploy, verifica:

### 1. Configuración de Vercel (`vercel.json`)
- [ ] Rewrite `/api/(.*)` → `/api/index.ts` configurado
- [ ] Rewrite `/lg` → `/login/login.html` configurado
- [ ] Headers CORS configurados

### 2. Archivos de Build
- [ ] Ejecutar `npm run build` antes de commit
- [ ] Verificar que `public/` contiene:
  - [ ] `index.html`, `app.js`, `styles.css`
  - [ ] Carpeta `login/` con todos sus archivos
  - [ ] Carpeta `config/` con todos sus archivos
  - [ ] Carpeta `estadisticas/` con todos sus archivos

### 3. Código de API (`api/index.ts`)
- [ ] Rutas de Express **SIN** prefijo `/api`:
  - [ ] `/transactions` (no `/api/transactions`)
  - [ ] `/reports` (no `/api/reports`)
- [ ] Handler maneja correctamente la extracción de URL
- [ ] Logs de debugging incluidos

### 4. Código Frontend (`client/public/app.js`)
- [ ] Protección para no ejecutarse en `/lg` o `/login/*`
- [ ] `API_BASE_URL` detecta correctamente producción vs desarrollo
- [ ] Manejo de errores en `loadTransactions()`

### 5. Variables de Entorno en Vercel
- [ ] `DATABASE_URL` configurada (PostgreSQL/Neon)
- [ ] `FRONTEND_URL` configurada (opcional, para CORS)
- [ ] `NODE_ENV=production` (se configura automáticamente)

---

## 🔧 Comandos Importantes

### Build local (antes de commit)
```bash
npm run build
```

### Verificar estructura de `public/`
```bash
# Windows PowerShell
Get-ChildItem -Recurse public

# Linux/Mac
ls -R public
```

### Verificar que las rutas están correctas
```bash
# Verificar que api/index.ts no tiene /api/ en las rutas
grep -n "app.use('/api" api/index.ts
# No debería encontrar nada

# Verificar que tiene /transactions y /reports
grep -n "app.use('/" api/index.ts
# Debería mostrar /transactions y /reports
```

---

## 🧪 Pruebas Post-Deploy

Después del deploy, verificar:

1. **Página de Login:**
   - [ ] `https://tu-dominio.vercel.app/lg` carga sin loops
   - [ ] El formulario de login funciona
   - [ ] No hay errores en consola

2. **API Endpoints:**
   - [ ] `https://tu-dominio.vercel.app/api/health` responde OK
   - [ ] `https://tu-dominio.vercel.app/api/transactions` devuelve array (puede estar vacío)
   - [ ] No hay errores 404 en consola del navegador

3. **Aplicación Principal:**
   - [ ] Después de login, redirige correctamente
   - [ ] Las transacciones se cargan (o muestra "No hay registros")
   - [ ] No hay errores `forEach is not a function`
   - [ ] No hay errores `filter is not a function`

4. **Logs de Vercel:**
   - [ ] Revisar logs en Vercel Dashboard → Functions → Logs
   - [ ] Verificar que no hay errores de base de datos
   - [ ] Verificar que las rutas se están manejando correctamente

---

## 📝 Estructura Correcta del Proyecto

```
payouts/
├── api/
│   └── index.ts          # Handler de Vercel (rutas SIN /api/)
├── client/
│   └── public/           # Código fuente del frontend
│       ├── app.js        # Con protección para /lg
│       ├── index.html
│       ├── login/
│       ├── config/
│       └── estadisticas/
├── public/               # Archivos para Vercel (generados con npm run build)
│   ├── app.js
│   ├── index.html
│   ├── login/
│   ├── config/
│   └── estadisticas/
├── server/               # Código del servidor (usado por api/index.ts)
├── package.json          # Con script de build actualizado
└── vercel.json           # Con rewrites configurados
```

---

## 🐛 Debugging

### Si la API devuelve 404:

1. **Verificar logs de Vercel:**
   - Dashboard → Functions → Logs
   - Buscar `[Vercel Handler]` para ver qué URL está recibiendo

2. **Verificar rutas en `api/index.ts`:**
   ```typescript
   // Debe ser:
   app.use('/transactions', ...)  // ✅
   // NO:
   app.use('/api/transactions', ...)  // ❌
   ```

3. **Verificar handler:**
   - El handler debe extraer correctamente la parte después de `/api/`
   - Los logs deberían mostrar: `Original URL: /api/transactions, Adjusted URL: /transactions`

### Si hay loop infinito en login:

1. **Verificar `app.js`:**
   ```javascript
   // Debe tener esta protección:
   if (window.location.pathname === '/lg' || window.location.pathname.startsWith('/login/')) {
       return;
   }
   ```

2. **Verificar `vercel.json`:**
   ```json
   {
     "rewrites": [
       {
         "source": "/lg",
         "destination": "/login/login.html"
       }
     ]
   }
   ```

3. **Verificar que `login.html` NO carga `app.js`:**
   - `login.html` solo debe cargar `login.js`
   - No debe tener `<script src="app.js">`

---

## 📚 Referencias

- [Vercel Serverless Functions](https://vercel.com/docs/functions)
- [Vercel Rewrites](https://vercel.com/docs/configuration#rewrites)
- [Express en Vercel](https://vercel.com/guides/using-express-with-vercel)

---

## ✅ Resumen de Cambios Críticos

1. **Rutas Express:** Sin prefijo `/api/` (Vercel ya lo maneja)
2. **Protección en app.js:** No ejecutar en páginas de login
3. **Script de build:** Copiar todas las carpetas necesarias
4. **vercel.json:** Rewrites para `/lg` y `/api/*`
5. **Handler:** Extraer correctamente la URL después de `/api/`

---

**Última actualización:** Después de resolver errores de deploy en Vercel
**Mantener actualizado:** Cada vez que se encuentre un nuevo error o solución


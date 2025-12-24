import express from 'express';
import path from 'path';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir archivos estáticos desde la carpeta public
app.use(express.static(path.join(__dirname, '../public')));

// Ruta de login - servir login.html
app.get('/lg', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'login', 'login.html'));
});

// Ruta de registro - servir register.html
app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'login', 'register.html'));
});

// Middleware para verificar autenticación en rutas protegidas
const requireAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  // En una aplicación real, esto verificaría tokens JWT o sesiones
  // Por ahora, permitimos acceso directo (la verificación se hace en el frontend)
  next();
};

// Ruta principal - servir index.html (protegida)
app.get('/', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'index.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🌐 Cliente corriendo en http://localhost:${PORT}`);
  console.log(`📱 Abre tu navegador en http://localhost:${PORT}`);
  console.log(`🔗 Conectado al servidor backend en http://localhost:3000`);
});


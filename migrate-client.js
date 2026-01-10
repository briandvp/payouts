const fs = require('fs');
const path = require('path');

function copyRecursive(src, dest) {
    if (!fs.existsSync(dest)) {
        fs.mkdirSync(dest, { recursive: true });
    }
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyRecursive(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

// Ensure public directory exists
if (!fs.existsSync('public')) {
    fs.mkdirSync('public', { recursive: true });
}

console.log('Starting migration...');

// Copy specific files
['index.html', 'app.js', 'styles.css'].forEach(f => {
    try {
        const src = path.join('client/public', f);
        const dest = path.join('public', f);
        if (fs.existsSync(src)) {
            fs.copyFileSync(src, dest);
            console.log(`Copied ${f}`);
        } else {
            console.log(`Skipped ${f} (not found)`);
        }
    } catch (e) {
        console.error(`Error copying ${f}:`, e.message);
    }
});

// Copy specific directories
const directoriesToCopy = ['login', 'config', 'estadisticas'];
directoriesToCopy.forEach(dir => {
    const srcDir = path.join('client/public', dir);
    const destDir = path.join('public', dir);
    if (fs.existsSync(srcDir)) {
        copyRecursive(srcDir, destDir);
        console.log(`Copied directory ${dir}`);
    } else {
        console.log(`Skipped directory ${dir} (not found)`);
    }
});

console.log('Migration complete.');

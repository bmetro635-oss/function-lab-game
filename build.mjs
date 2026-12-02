import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function stripImportsExports(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(const|let|var|function|class)\s+/gm, '$1 ');
}

const css = fs.readFileSync(path.join(__dirname, 'src/styles.css'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, 'src/template.html'), 'utf8');

const jsFiles = [
  'src/math-engine.js',
  'src/question-generators.js',
  'src/game-state.js',
  'src/sound.js',
  'src/graph-canvas.js',
  'src/app.js'
];

const bundledJS = `(function () {\n'use strict';\n` +
  jsFiles
    .map((rel) => `// --- ${rel} ---\n` + stripImportsExports(fs.readFileSync(path.join(__dirname, rel), 'utf8')))
    .join('\n\n') +
  `\nif (document.readyState === 'loading') {\n  document.addEventListener('DOMContentLoaded', initFunctionLabApp);\n} else {\n  initFunctionLabApp();\n}\n})();\n`;

const finalHTML = template
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => bundledJS);

const outPath = path.join(__dirname, 'index.html');
fs.writeFileSync(outPath, finalHTML, 'utf8');
console.log(`Built standalone offline game -> ${outPath} (${(Buffer.byteLength(finalHTML) / 1024).toFixed(1)} KB)`);

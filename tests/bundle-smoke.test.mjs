import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = '/Users/meirambektilegen/.gemini/antigravity/scratch/function-lab-game';
const outHtml = path.join(rootDir, 'index.html');

test('build.mjs generates a 100% offline self-contained index.html with valid JS and all game screens', () => {
  execFileSync(process.execPath, [path.join(rootDir, 'build.mjs')], { cwd: rootDir });
  assert.ok(fs.existsSync(outHtml), 'index.html must be created');

  const html = fs.readFileSync(outHtml, 'utf8');
  assert.ok(!/https?:\/\//i.test(html), 'must contain zero external http/https URLs for 100% offline classroom reliability');

  for (const requiredId of [
    'screen-lobby',
    'screen-stage1',
    'screen-stage2',
    'screen-stage3',
    'screen-sandbox',
    'screen-summary',
    'modal-cheatsheet'
  ]) {
    assert.ok(html.includes(`id="${requiredId}"`), `missing UI container #${requiredId}`);
  }

  assert.ok(html.includes('Функция зертханасы'), 'includes Kazakh title');
  assert.ok(html.includes('7-сынып'), 'explicitly labeled for 7th grade');

  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'inline script block present');
  // Syntax check inline bundle
  assert.doesNotThrow(() => new Function(scriptMatch[1]), 'inline JavaScript bundle parses cleanly without syntax errors');
});

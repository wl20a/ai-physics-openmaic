import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { build } from 'esbuild';
import JSZip from 'jszip';

import { upgradeScene } from './upgrade-scene.mjs';

const require = createRequire(import.meta.url);
const { assembleStandaloneHtml } = require('../../lib/export/standalone-html/assemble.ts');
const file = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const root = file('../../');
const [originalPath, tailwindPath, documentOutput, previewOutput, archiveOutput] = process.argv.slice(2);
if (!originalPath || !tailwindPath || !documentOutput || !previewOutput || !archiveOutput) {
  throw new Error('Usage: build-course.mjs DOCUMENT TAILWIND OUTPUT_DOCUMENT OUTPUT_HTML OUTPUT_ZIP');
}
const read = (target) => readFile(target, 'utf8');
const [source, tailwind, panel, style, echartsLicense, echartsNotice, tailwindLicense, built] = await Promise.all([
  read(originalPath), read(tailwindPath), read(file('./panel.html')), read(file('./panel.css')),
  read(path.join(root, 'node_modules/echarts/LICENSE')), read(path.join(root, 'node_modules/echarts/NOTICE')),
  read(path.join(root, 'node_modules/@tailwindcss/browser/LICENSE')),
  build({
    entryPoints: [file('./browser.mjs')], absWorkingDir: root, bundle: true, write: false,
    platform: 'browser', format: 'iife', globalName: 'OpenMAICPhysicsCharts', minify: true,
    target: 'es2020', legalComments: 'eof',
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
]);
const doc = JSON.parse(source);
if (doc.scenes.length !== 1 || doc.scenes[0].content.type !== 'interactive') {
  throw new Error('Expected the original single-scene interactive classroom.');
}
const notices = [
  'Apache ECharts', echartsLicense, echartsNotice, 'Tailwind CSS Browser', tailwindLicense,
].join('\n');
const html = upgradeScene(doc.scenes[0].content.html, {
  tailwind, bundle: built.outputFiles[0].text, panel, style, notices,
});
const now = Date.now();
const stageId = 'stage-curves-' + randomUUID().replaceAll('-', '').slice(0, 12);
const title = doc.scenes[0].title + ' · 默认物理曲线';
Object.assign(doc.stage, { id: stageId, name: doc.stage.name + ' · 双图联动版', createdAt: now, updatedAt: now });
Object.assign(doc.scenes[0], { id: 'scene-' + stageId, stageId, title, createdAt: now, updatedAt: now });
Object.assign(doc.scenes[0].content, { html, url: '' });
// Treat a copied classroom as its own authored document, independently of its origin run.
if (doc.outline) {
  const prior = doc.outline;
  doc.outline = {
    outlines: prior.outlines.map((item) => ({ ...item, title })),
    createdAt: now,
    updatedAt: now,
    generationComplete: true,
  };
}
const manifest = {
  formatVersion: 1,
  exportedAt: new Date(now).toISOString(),
  appVersion: '1.6.1',
  stage: {
    name: doc.stage.name, description: doc.stage.description,
    language: 'zh-CN', style: doc.stage.style, createdAt: now, updatedAt: now,
  },
  agents: [],
  scenes: doc.scenes.map(({ type, title, order, content }) => ({
    type, title, order, content, actions: [],
  })),
  mediaIndex: {},
};
const [playerScript, playerStyle, locale, openmaicLicense] = await Promise.all([
  read(path.join(root, 'public/vendor/standalone-player/player.min.js')),
  read(path.join(root, 'public/vendor/standalone-player/player.min.css')),
  read(path.join(root, 'lib/i18n/locales/zh-CN.json')),
  read(path.join(root, 'LICENSE')),
]);
const preview = assembleStandaloneHtml({
  manifest, config: { strings: JSON.parse(locale).export.htmlPlayer },
  playerScript, playerStyle, lang: 'zh-CN',
}).replace(/<!doctype html>/i, (tag) => tag + '\n<!-- OpenMAIC MIT license\n' + openmaicLicense.replaceAll('--', '- -') + '\n-->');
const zip = new JSZip();
zip.file('manifest.json', JSON.stringify(manifest));
await Promise.all([
  writeFile(documentOutput, JSON.stringify(doc), 'utf8'),
  writeFile(previewOutput, preview, 'utf8'),
  zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }).then((bytes) => writeFile(archiveOutput, bytes)),
]);
console.log(stageId);

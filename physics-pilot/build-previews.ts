import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import JSZip from 'jszip';

import { assembleStandaloneHtml } from '../lib/export/standalone-html/assemble';
import { STANDALONE_PLAYER_ASSETS } from '../lib/export/standalone-html/contract';
import type { ClassroomManifest } from '../lib/export/classroom-zip-types';

const root = process.cwd();
const output = path.resolve(process.argv[2] ?? '..');

async function main() {
  const [playerScript, playerStyle, locale, license] = await Promise.all([
    readFile(path.join(root, 'public', STANDALONE_PLAYER_ASSETS.script), 'utf8'),
    readFile(path.join(root, 'public', STANDALONE_PLAYER_ASSETS.style), 'utf8'),
    readFile(path.join(root, 'lib/i18n/locales/zh-CN.json'), 'utf8'),
    readFile(path.join(root, 'LICENSE'), 'utf8'),
  ]);
  const config = { strings: JSON.parse(locale).export.htmlPlayer };
  const variations = [
    ['baseline', 'baseline-native'],
    ['experiment', 'verified-native'],
  ];
  for (const [source, target] of variations) {
    const archive = await JSZip.loadAsync(
      await readFile(path.join(output, 'openmaic-incline-' + source + '.maic.zip')),
    );
    const member = archive.file('manifest.json');
    if (!member) throw new Error('缺少课堂清单。');
    const manifest = JSON.parse(await member.async('text')) as ClassroomManifest;
    // The companion generator authors these media-free fixtures on this machine.
    const html = assembleStandaloneHtml({
      manifest,
      config,
      playerScript,
      playerStyle,
      lang: 'zh-CN',
    });
    const notice = '<!-- OpenMAIC MIT license\n' + license.replaceAll('--', '- -') + '\n-->';
    const withNotice = html.replace(/<!doctype html>/i, (tag) => tag + '\n' + notice);
    await writeFile(path.join(output, 'openmaic-incline-' + target + '.html'), withNotice, 'utf8');
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

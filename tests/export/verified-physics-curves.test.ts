import { readFile, writeFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { createVerifiedIncline } from '@/lib/server/agent-runtime/physics-incline';
import { inlineExportHtmlAssets } from '@/lib/export/inline-assets';
import { assembleStandaloneHtml } from '@/lib/export/standalone-html/assemble';

const output = process.env.OPENMAIC_CURVE_TEST_OUTPUT;

it.runIf(Boolean(output))('exports a verified incline with its real ECharts bundle', async () => {
  const model = {
    angle_deg: 30,
    friction: 0.2,
    mass_kg: 2,
    initial_speed: 1,
    distance_m: 2,
    gravity: 10,
  };
  const scene = await createVerifiedIncline(model);
  const route = '/vendor/interactive/echarts@6.0.0/dist/echarts.min.js';
  const chartBytes = await readFile('public' + route);
  const { html, report } = await inlineExportHtmlAssets(
    scene.html,
    {
      baseUrl: 'http://127.0.0.1:8840',
      fetcher: async (url) =>
        new URL(url, 'http://127.0.0.1:8840').pathname === route
          ? { bytes: chartBytes, contentType: 'application/javascript' }
          : null,
    },
    true,
  );
  expect(report.failed).toEqual([]);
  expect(report.inlined.some((url) => url.includes(route))).toBe(true);
  expect(html).not.toContain('src="' + route);
  const [playerScript, playerStyle, locale] = await Promise.all([
    readFile('public/vendor/standalone-player/player.min.js', 'utf8'),
    readFile('public/vendor/standalone-player/player.min.css', 'utf8'),
    readFile('lib/i18n/locales/zh-CN.json', 'utf8'),
  ]);
  await writeFile(
    output!,
    assembleStandaloneHtml({
      manifest: {
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        appVersion: '1.6.1',
        stage: {
          name: '固定斜面 · 自动默认曲线验证',
          language: 'zh-CN',
          createdAt: 0,
          updatedAt: 0,
        },
        agents: [],
        mediaIndex: {},
        scenes: [
          {
            type: 'interactive',
            title: '固定斜面',
            order: 0,
            content: { type: 'interactive', url: '', html, widgetType: 'simulation' },
            actions: [],
          },
        ],
      },
      config: { strings: JSON.parse(locale).export.htmlPlayer },
      playerScript,
      playerStyle,
      lang: 'zh-CN',
    }),
    'utf8',
  );
});

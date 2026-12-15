import { describe, expect, it, vi } from 'vitest';
import { generateSceneContent, installDefaultPhysicsCurves } from '@openmaic/generation';

const fixture = `<!doctype html><html><head><title>Motion</title></head><body>
<section data-openmaic-physics-curves hidden></section>
<script type="application/json" id="openmaic-physics-curve-config">{"quantities":{"time":"t / s","speed":"v / m/s"},"curves":[]}</script>
<script>
const samples = [[0, 0], [1, 2], [2, null], [3, 5]];
const config = JSON.parse(document.getElementById('openmaic-physics-curve-config').textContent);
window.openmaicPhysicsCurves?.publish(config.curves.map(({x,y}) => ({
  id: 'speed-time', title: 'Speed vs time', x: config.quantities[x], y: config.quantities[y], points: samples,
})));
</script></body></html>`;

describe('on-demand graphs in simulation generation', () => {
  it('starts with an empty selection and installs the shared renderer', async () => {
    const ai = vi.fn(async (_system: string, _user: string) => fixture);
    const result = await generateSceneContent(
      {
        id: 'one',
        title: 'Motion',
        type: 'interactive',
        order: 1,
        description: 'Collect speed over time',
        keyPoints: ['motion'],
        widgetType: 'simulation',
        widgetOutline: { concept: 'motion' },
      },
      ai,
    );
    expect(ai.mock.calls[0]?.[0]).toContain('Do not show any plots by default');
    expect(result).toMatchObject({ widgetType: 'simulation' });
    const html = result && 'html' in result ? result.html : '';
    expect(html).toContain('/vendor/interactive/echarts@6.0.0/dist/echarts.min.js');
    expect(html.indexOf('data-openmaic-default-curve-runtime')).toBeLessThan(
      html.indexOf('const samples'),
    );
    expect(html).toContain('connectNulls: false');
    expect(installDefaultPhysicsCurves(html)).toBe(html);
  });

  it('leaves HTML without a model-published data series alone', () => {
    const html = '<html><head></head><body><canvas></canvas></body></html>';
    expect(installDefaultPhysicsCurves(html)).toBe(html);
  });
});

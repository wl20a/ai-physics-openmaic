import { describe, expect, it, vi } from 'vitest';
import { generateSceneContent, installDefaultPhysicsCurves } from '@openmaic/generation';

const fixture = `<!doctype html><html><head><title>Motion</title></head><body>
<section data-openmaic-physics-curves></section>
<script>
const samples = [[0, 0], [1, 2], [2, null], [3, 5]];
window.openmaicPhysicsCurves?.publish([{id: 'speed-time', title: 'Speed vs time', x: 't / s', y: 'v / m/s', points: samples}]);
window.openmaicPhysicsCurves?.cursor('speed-time', 1);
</script></body></html>`;

describe('default graphs in simulation generation', () => {
  it('guides the model to choose and publish question-specific curves, then installs the renderer', async () => {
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
    expect(ai.mock.calls[0]?.[0]).toContain('one or two default graphs');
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

import { htmlNodes, patchHtml } from './interactive-library-mapper.js';
import { interactiveLibraryUrl } from './interactive-libraries.js';

const MARKER = 'data-openmaic-default-curve-runtime';

/** A presentation adapter only: every point is supplied by the scene's model. */
const RUNTIME = String.raw`
(() => {
  const charts = new Map();
  const accent = '#38bdf8';
  const finite = (value) => typeof value === 'number' && Number.isFinite(value);
  function clean(input) {
    if (!Array.isArray(input)) return [];
    const ids = new Set();
    const output = [];
    for (const chart of input.slice(0, 2)) {
      if (!chart || typeof chart.id !== 'string' || !/^[a-z0-9_-]{1,32}$/.test(chart.id) ||
          ids.has(chart.id) || typeof chart.title !== 'string' ||
          typeof chart.x !== 'string' || typeof chart.y !== 'string' ||
          !Array.isArray(chart.points) || chart.points.length > 5000) continue;
      const points = chart.points.filter((p) => Array.isArray(p) && p.length === 2 &&
        finite(p[0]) && (p[1] === null || finite(p[1])));
      if (!points.some((p) => finite(p[1]))) continue;
      const events = (Array.isArray(chart.events) ? chart.events : []).slice(0, 12)
        .filter((e) => e && finite(e.x) && typeof e.label === 'string')
        .map((e) => ({ name: e.label.slice(0, 30), xAxis: e.x }));
      ids.add(chart.id);
      output.push({ id: chart.id, title: chart.title.slice(0, 80), x: chart.x.slice(0, 45),
        y: chart.y.slice(0, 45), points: [...points].sort((a, b) => a[0] - b[0]), events });
    }
    return output;
  }
  function guides(chart) {
    const data = chart.events.slice();
    if (finite(chart.cursor)) data.push({ xAxis: chart.cursor, label: { show: false },
      lineStyle: { type: 'solid', color: accent } });
    return { silent: true, animation: false, symbol: 'none', label: { rotate: 0, formatter: '{b}' }, data };
  }
  let root;
  function update(input) {
    if (!window.echarts || !document.body) return;
    const data = clean(input);
    if (!root && !data.length) return;
    root = root || document.querySelector('[data-openmaic-physics-curves]');
    if (!root) {
      root = document.createElement('section');
      // Some older simulations use body itself as a row. Place the plots below that row.
      if (getComputedStyle(document.body).display === 'flex' &&
          getComputedStyle(document.body).flexDirection.startsWith('row')) {
        root.style.flexBasis = '100%';
        document.body.style.flexWrap = 'wrap';
      }
      document.body.append(root);
    }
    root.classList.add('openmaic-default-curves');
    root.hidden = !data.length;
    for (const [id, entry] of charts) {
      if (data.some((item) => item.id === id)) continue;
      entry.observer.disconnect();
      entry.chart.dispose();
      entry.card.remove();
      charts.delete(id);
    }
    for (const spec of data) {
      let entry = charts.get(spec.id);
      if (!entry) {
        const card = document.createElement('article');
        const heading = document.createElement('h3');
        const host = document.createElement('div');
        host.className = 'openmaic-default-curve-plot';
        card.append(heading, host);
        root.append(card);
        const chart = window.echarts.init(host, null, { renderer: 'svg' });
        const observer = new ResizeObserver(() => chart.resize());
        observer.observe(host);
        entry = { card, heading, chart, host, cursor: null };
        charts.set(spec.id, entry);
      }
      Object.assign(entry, { events: spec.events });
      entry.heading.textContent = spec.title;
      entry.chart.setOption({
        animation: false, aria: { enabled: true }, textStyle: { color: '#66758c' },
        grid: { left: 54, right: 26, top: 36, bottom: 43 },
        tooltip: { trigger: 'axis', renderMode: 'richText' },
        xAxis: { type: 'value', name: spec.x, nameLocation: 'middle', nameGap: 26 },
        yAxis: { type: 'value', name: spec.y },
        series: [{ id: 'curve', type: 'line', data: spec.points, showSymbol: false, smooth: false,
          connectNulls: false, lineStyle: { color: accent, width: 2 }, markLine: guides(entry) }],
      }, { notMerge: true });
    }
  }
  window.openmaicPhysicsCurves = {
    publish(data) {
      if (document.body) update(data);
      else document.addEventListener('DOMContentLoaded', () => update(data), { once: true });
    },
    cursor(id, x) {
      const entry = charts.get(id);
      if (!entry || !finite(x) || x === entry.cursor) return;
      entry.cursor = x;
      entry.host.dataset.cursor = String(x);
      entry.chart.setOption({ series: [{ id: 'curve', markLine: guides(entry) }] }, { silent: true });
    },
  };
})();
`;

const STYLE =
  '.openmaic-default-curves{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;width:100%;box-sizing:border-box;padding:8px 0}.openmaic-default-curves[hidden]{display:none}.openmaic-default-curves article{min-width:0;border:1px solid #64748b55;border-radius:10px;padding:10px}.openmaic-default-curves h3{margin:0;font:600 14px system-ui,sans-serif}.openmaic-default-curve-plot{width:100%;height:210px}';

export function installDefaultPhysicsCurves(html: string): string {
  if (html.includes(MARKER) || !html.includes('openmaicPhysicsCurves')) return html;
  const nodes = htmlNodes(html);
  const head = nodes.find((node) => 'tagName' in node && node.tagName === 'head');
  const headLocation = head?.sourceCodeLocation;
  const start =
    headLocation && 'startTag' in headLocation ? headLocation.startTag?.endOffset : undefined;
  const source = interactiveLibraryUrl('echarts');
  const injection =
    '\n<script ' +
    MARKER +
    ' src="' +
    source.replace(/&/g, '&amp;').replace(/"/g, '&quot;') +
    '"></script>\n<style>' +
    STYLE +
    '</style>\n<script>' +
    RUNTIME +
    '</script>\n';
  if (start !== undefined) return patchHtml(html, [{ start, end: start, text: injection }]);
  const body = nodes.find((node) => 'tagName' in node && node.tagName === 'body');
  const bodyLocation = body?.sourceCodeLocation;
  const at =
    bodyLocation && 'startTag' in bodyLocation ? bodyLocation.startTag?.startOffset : undefined;
  return at === undefined
    ? html
    : patchHtml(html, [{ start: at, end: at, text: '<head>' + injection + '</head>' }]);
}

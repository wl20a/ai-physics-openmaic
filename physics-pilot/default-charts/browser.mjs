import { init, use } from 'echarts/core';
import { LineChart, ScatterChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, MarkLineComponent, DataZoomComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';
export { makeArc } from './arc.mjs';

use([LineChart, ScatterChart, GridComponent, TooltipComponent, MarkLineComponent, DataZoomComponent, SVGRenderer]);

const ink = '#e2e8f0';
const muted = '#a3b5cd';
const grid = '#24334a';
const cyan = '#56d9ed';
const amber = '#fbbf67';

const format = (value, places = 2) => Number.isFinite(value) ? value.toFixed(places) : '—';
const axis = (name) => ({
  type: 'value', name, nameLocation: 'end', nameGap: 8,
  axisLabel: { color: muted, hideOverlap: true },
  nameTextStyle: { color: muted },
  axisLine: { show: true, lineStyle: { color: '#41526b' } },
  splitLine: { lineStyle: { color: grid } },
});

function base(x, y) {
  return {
    animation: false,
    textStyle: { color: ink, fontFamily: 'Microsoft YaHei, system-ui, sans-serif', fontSize: 11 },
    grid: { top: 27, bottom: 31, left: 46, right: 49 },
    xAxis: axis(x), yAxis: axis(y),
    tooltip: {
      trigger: 'axis',
      renderMode: 'richText',
      confine: true,
      axisPointer: { type: 'line', lineStyle: { color: '#627d9d' } },
      textStyle: { color: ink }, backgroundColor: '#1a2940', borderColor: grid,
    },
  };
}

function markerSet(data) {
  return { silent: true, symbol: 'none', animation: false, label: { color: muted, fontSize: 10 }, data };
}

function guideAt(x, label) {
  return { name: label, xAxis: x, label: { show: false },
    lineStyle: { color: cyan, type: 'solid' } };
}

const eventNames = { B: 'B 点', sync: '共速', C: 'C 点', top: '顶端', detach: '脱离', turn: '停止' };

export function mountDefaultCharts(root, seekTime) {
  const timeHost = root.querySelector('#physics-speed-chart');
  const massHost = root.querySelector('#physics-pressure-chart');
  const timeReadout = root.querySelector('#physics-time-readout');
  const massReadout = root.querySelector('#physics-mass-readout');
  const timeChart = init(timeHost, null, { renderer: 'svg' });
  const massChart = init(massHost, null, { renderer: 'svg' });
  let events = [];
  let timeLimit = 0;
  let cursorAt = -Infinity;
  let frame = 0;
  let pending;
  let dataReady = false;
  let pointerDown = null;

  const observeResize = new ResizeObserver(() => {
    timeChart.resize();
    massChart.resize();
  });
  observeResize.observe(timeHost);
  observeResize.observe(massHost);

  const zr = timeChart.getZr();
  zr.on('mousedown', (event) => { pointerDown = [event.offsetX, event.offsetY]; });
  zr.on('click', (event) => {
    if (!dataReady || !pointerDown) return;
    const pt = [event.offsetX, event.offsetY];
    const moved = Math.hypot(pt[0] - pointerDown[0], pt[1] - pointerDown[1]);
    pointerDown = null;
    if (moved > 5 || !timeChart.containPixel({ gridIndex: 0 }, pt)) return;
    const t = timeChart.convertFromPixel({ xAxisIndex: 0 }, pt[0]);
    if (Number.isFinite(t)) seekTime(Math.max(0, Math.min(timeLimit, t)));
  });

  function setTime(t, speed) {
    if (!dataReady) return;
    pending = [t, speed];
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const [at, value] = pending;
      if (at === cursorAt && timeReadout.dataset.speed === String(value)) return;
      cursorAt = at;
      timeReadout.dataset.time = String(at);
      timeReadout.dataset.speed = String(value);
      timeReadout.textContent = format(at, 3) + ' s · ' + format(value) + ' m/s';
      timeChart.setOption({ series: [{ id: 'speed', markLine: markerSet([...events, guideAt(at, '当前')]) }] }, { silent: true });
    });
  }

  function setData({ trajectory, massSamples, mass, pressure }) {
    if (!trajectory.samples.length) return;
    const byTime = new Map();
    for (const item of trajectory.samples) {
      if (Number.isFinite(item.t) && Number.isFinite(item.v)) byTime.set(item.t, item.v);
    }
    const checkpoints = new Map();
    for (const event of trajectory.keys) {
      const near = [...checkpoints.keys()].find((time) => Math.abs(time - event.t) < 0.001);
      const x = near ?? event.t;
      const label = eventNames[event.id] ?? event.label;
      checkpoints.set(x, checkpoints.has(x) ? checkpoints.get(x) + ' / ' + label : label);
    }
    events = [...checkpoints].map(([xAxis, name], i) => ({
      name, xAxis, label: { show: true, rotate: 0, formatter: '{b}', position: i % 2 ? 'insideEndBottom' : 'insideEndTop' },
      lineStyle: { color: '#7584a9', type: 'dashed' },
    }));
    timeLimit = trajectory.T;
    cursorAt = -Infinity;
    const timeOptions = base('t / s', 'v / m/s');
    timeOptions.xAxis.min = 0;
    timeOptions.xAxis.max = trajectory.T;
    timeChart.setOption({
      ...timeOptions,
      dataZoom: [{ type: 'inside', xAxisIndex: 0, filterMode: 'none' }],
      series: [{
        id: 'speed', name: '对地速率', type: 'line', showSymbol: false, smooth: false, connectNulls: false,
        data: [...byTime], lineStyle: { color: cyan, width: 2 },
        markLine: markerSet(events),
      }],
    }, { notMerge: true });
    const massOptions = base('m / kg', 'N顶 / N');
    massOptions.xAxis.min = massSamples[0][0];
    massOptions.xAxis.max = massSamples[massSamples.length - 1][0];
    massOptions.yAxis.min = 0;
    if (massSamples.every((point) => point[1] === null)) {
      massOptions.yAxis.max = 1;
    }
    massChart.setOption({
      ...massOptions,
      series: [
        { id: 'pressure', name: '顶端压力', type: 'line', showSymbol: false, smooth: false, connectNulls: false,
          data: massSamples, lineStyle: { color: amber, width: 2 },
          markLine: markerSet([guideAt(mass, '当前质量')]) },
        { id: 'selected-mass', name: '当前质量', type: 'scatter', tooltip: { show: false },
          data: pressure == null ? [] : [[mass, pressure]], symbolSize: 8, itemStyle: { color: '#fff2c9' } },
      ],
    }, { notMerge: true });
    massReadout.dataset.mass = String(mass);
    massReadout.dataset.pressure = pressure == null ? '' : String(pressure);
    massReadout.dataset.gaps = String(massSamples.filter((point) => point[1] === null).length);
    massReadout.textContent = format(mass) + ' kg · ' + (pressure == null ? '未到顶' : format(pressure) + ' N');
    dataReady = true;
    timeReadout.dataset.eventCount = String(trajectory.keys.length);
  }

  return { setData, setTime };
}

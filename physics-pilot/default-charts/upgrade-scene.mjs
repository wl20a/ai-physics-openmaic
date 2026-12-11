const TAILWIND_TAG = '<script src="/vendor/interactive/@tailwindcss/browser@4.1.18/dist/index.global.js"></script>';

function script(code) {
  if (/<\/script/i.test(code)) throw new Error('Bundle contains a closing script tag.');
  return '<script>\n' + code + '\n</script>';
}

/** Upgrade the single known conveyor/semicircle scene. Stop on an unexpected source revision. */
export function upgradeScene(html, { tailwind, bundle, panel, style, notices }) {
  if (html.includes('id="physics-default-curves"')) throw new Error('Charts are already mounted.');
  let result = html.replace(/\r\n/g, '\n');
  function replace(expected, next) {
    if (result.split(expected).length !== 2) throw new Error('Scene boundary changed: ' + expected.slice(0, 85));
    result = result.replace(expected, () => next);
  }
  function between(begin, end, body) {
    const a = result.indexOf(begin);
    const b = result.indexOf(end, a + begin.length);
    if (a < 0 || b < 0 || result.indexOf(begin, a + 1) >= 0) {
      throw new Error('Scene interval changed: ' + begin);
    }
    result = result.slice(0, a) + body + result.slice(b);
  }

  const legal = '<!-- Third-party notices\n' + notices.replaceAll('--', '- -') + '\n-->';
  replace(TAILWIND_TAG, legal + '\n' + script(tailwind) + '\n' + script(bundle));
  replace('</style>\n</head>', style + '\n</style>\n</head>');
  replace('  <main id="stage">', '  <div id="physics-chart-layout">\n  <main id="stage">');
  replace('  </main>\n</div>\n\n<script type="application/json"', '  </main>\n' + panel + '\n  </div>\n</div>\n\n<script type="application/json"');

  between(
    '    const k = m / (m + M);',
    '    /* --- 采样 --- */',
    '    const arc = OpenMAICPhysicsCharts.makeArc({ ...P, vC });\n' +
    '    const { k, drift: aC, speed: uOf, limit: arcEnd } = arc;\n\n',
  );
  replace('vx: aC + uStart * Math.cos(0), vy: uStart * Math.sin(0),\n      v: Math.hypot(aC + uStart, 0), vrel: uStart,',
    'vx: aC + (1 - k) * uStart, vy: 0,\n      v: aC + (1 - k) * uStart, vrel: uStart,');
  replace('while (alpha < Math.PI - 1e-9 && guard < 300000)', 'while (alpha < arcEnd - 1e-9 && guard < 300000)');
  replace('if (alpha + dA > Math.PI) {\n        dA = Math.PI - alpha;', 'if (alpha + dA > arcEnd) {\n        dA = arcEnd - alpha;');
  between(
    '    const reachedTop = alpha >= Math.PI - 1e-6;',
    '    return {\n      samples: samples,',
    [
      "    const reachedTop = arc.end === 'top' && alpha >= Math.PI - 1e-6;",
      '    const vrelTop = uOf(Math.PI);',
      '    const Ntop = reachedTop ? arc.topPressure : null;',
      '    const T = samples[samples.length - 1].t;',
      "    const endId = reachedTop ? 'top' : (arc.end === 'detach' ? 'detach' : 'turn');",
      "    const endLabel = { top: '到达最高点', detach: '与轨道脱离', turn: '沿轨道上升停止' }[endId];",
      '    const keys = [',
      "      { id: 'B', label: '到达 B 点', t: t1 },",
      "      ...(Math.abs(vC - v0) < 1e-8 ? [{ id: 'sync', label: '与传送带共速', t: t1 + tAcc }] : []),",
      "      { id: 'C', label: '到达 C 点', t: t1 + t2 },",
      '      { id: endId, label: endLabel, t: T },',
      '    ];',
      '',
    ].join('\n'),
  );
  replace('trackShift: trackX\n', 'trackShift: trackX, endId: endId\n');
  replace("    if (id === 'sync') {\n      const dirTxt", "    if (id === 'sync') {\n      if (ph.tAcc <= 1e-9) return '<strong>进入传送带时已经共速</strong><p>物块匀速前进，传送带上没有相对滑动。</p>';\n      const dirTxt");
  replace(" + ' m/s 加速至 v = ' + f2(ph.vC)", " + ' m/s 变为 v = ' + f2(ph.vC)");
  replace("+ f2(ph.Wf) + ' J（摩擦力对物块做正功）</div>';", "+ f2(ph.Wf) + ' J' + (ph.Wf > 1e-9 ? '（摩擦力做正功）' : ph.Wf < -1e-9 ? '（摩擦力做负功）' : '（摩擦力做功为零）') + '</div>';");
  replace("    if (id === 'top') {\n      if (!ph.reachedTop)", "    if (id === 'detach') return '<strong>与轨道脱离</strong><p>此处轨道压力降为零，沿轨道运动演示结束。</p>';\n    if (id === 'turn') return '<strong>沿轨道上升停止</strong><p>滑块的相对速率降为零，未到达轨道最高点。</p>';\n    if (id === 'top') {\n      if (!ph.reachedTop)");
  const topChecks = result.match(/k\.id === 'top'/g);
  if (topChecks?.length !== 3) throw new Error('Playback boundary changed.');
  result = result.replaceAll("k.id === 'top'", "k.id === traj.phys.endId");
  replace("    draw();\n    publishCurrentState();", "    draw();\n    publishCurrentState();\n    charts.setTime(sim.t, sampleAt(sim.t).v);");
  replace('    updateKeyResults();\n    resetSimulation();', '    updateKeyResults();\n    refreshCharts();\n    resetSimulation();');

  between(
    "  $('timeline').addEventListener('input', function (e) {",
    "  document.querySelectorAll('.cp-btn').forEach(function (b) {\n    b.addEventListener",
    [
      '  function seekSimulation(value) {',
      '    if (!traj || !Number.isFinite(value)) return;',
      '    cancelAnimationFrame(frameId);',
      '    sim.t = Math.max(0, Math.min(traj.T, value));',
      "    $('timeline').value = String(sim.t);",
      '    sim.running = false;',
      '    sim.ended = sim.t >= traj.T - 1e-9;',
      '    sim.paused = !sim.ended;',
      '    activeCheckpoint = null;',
      "    $('formula-card').setAttribute('hidden', '');",
      "    highlightCheckpointButton('');",
      '    render();',
      '  }',
      "  $('timeline').addEventListener('input', (event) => seekSimulation(event.target.valueAsNumber));",
      '',
      '  function refreshCharts() {',
      "    const range = VAR_DEFS.find((entry) => entry.key === 'm');",
      '    const count = Math.round((range.max - range.min) / range.step);',
      '    const massSamples = Array.from({ length: count + 1 }, (_, index) => {',
      '      const m = Number((range.min + index * range.step).toFixed(6));',
      '      // The original incline and belt equations are independent of m.',
      '      return [m, OpenMAICPhysicsCharts.makeArc({ ...params, m, vC: traj.phys.vC }).topPressure];',
      '    });',
      '    charts.setData({ trajectory: traj, massSamples, mass: params.m, pressure: traj.phys.Ntop });',
      "    document.querySelectorAll('.cp-btn').forEach((button) => {",
      '      button.disabled = !traj.keys.some((event) => event.id === button.dataset.cp);',
      "      button.title = button.disabled ? '当前参数下没有发生这个事件' : '';",
      '    });',
      '  }',
      '',
      '',
    ].join('\n'),
  );
  replace('  buildSliders();\n  buildPresets();\n\n  traj = buildTrajectory(params);',
    "  buildSliders();\n  buildPresets();\n\n  const charts = OpenMAICPhysicsCharts.mountDefaultCharts($('physics-default-curves'), seekSimulation);\n  traj = buildTrajectory(params);\n  refreshCharts();");
  return result;
}

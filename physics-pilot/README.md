# AI Physics Agent 接入 OpenMAIC 试验

固定上游提交 `0c481be0428c303f241f8608189b6b9883f52f92`。试验以同一节高一斜面摩擦课作对照。两版共用讲解与练习，实验版在中间加一页可调参仿真。

## 体验同一节课

| 文件 | 内容 |
| --- | --- |
| [OpenMAIC 对照版](../../openmaic-incline-baseline-native.html) | 原生播放器展示讲解和自测 |
| [OpenMAIC 实验版](../../openmaic-incline-verified-native.html) | 原生播放器展示讲解、斜面实验和自测 |
| [对照版课堂包](../../openmaic-incline-baseline.maic.zip) | 用 OpenMAIC 的「导入课堂」入口载入 |
| [实验版课堂包](../../openmaic-incline-experiment.maic.zip) | 同一节课，增加经验证的实验场景 |

HTML 双击即可打开。实验页把坡度从 30° 调到 0°，在动摩擦系数 0.20 的条件下，加速度从 3.268 m/s² 变为 −2.000 m/s²，滑块由可达目标变成途中停止。两版的测试题相同。HTML 由固定提交的 OpenMAIC 组装器和本地构建的同版本播放器生成。 [组装器源码](https://github.com/THU-MAIC/OpenMAIC/blob/0c481be0428c303f241f8608189b6b9883f52f92/lib/export/standalone-html/assemble.ts) · [官方 OpenMAIC 课堂](https://open.maic.chat/classroom/OpyU9ENsCmUHu--uhdSZC)

## 接入范围

OpenMAIC 工作台的 `generate_scene` 增加显式 `physicsIncline` 输入，只在开启试验时向 Agent 提供。现有课程所有者检查、串行写入和检查点继续负责保存。传入的条件由 Python 校验，原型求解器给出轨迹，独立验算器用能量和运动关系复核。通过后才组装固定交互模板并写入原生课堂，普通课程生成沿用上游逻辑。初始数值带证据 ID，浏览器调参在已登记范围内重复求解。

试验模型限于固定斜面上已沿坡向下滑动的单物体。初速度为零、出界值或验证失败的场景拒绝生成。改变实验基准条件须重新调用带参数的生成路径。课堂试验生成仍需教师审阅，正式发布前要验证工作台联调及各编辑入口的证据一致性。

## 本机运行和复现

在仓库根目录执行。先按 OpenMAIC 原版流程配置 PostgreSQL 的 `DATABASE_URL`；真实 Agent 生成还需要获准的模型配置。固定本地账号和模型密钥保存在本机环境配置中。

```powershell
pnpm install --frozen-lockfile
uv sync --project physics-pilot --locked
node --experimental-strip-types physics-pilot/verify.mjs
uv run --project physics-pilot --locked python physics-pilot/make_demo.py ..
node scripts/build-standalone-player.mjs
node node_modules/tsx/dist/cli.mjs physics-pilot/build-previews.ts ..
$env:OPENMAIC_PHYSICS_PILOT = '1'
$env:NEXT_PUBLIC_WORKBENCH_ENABLED = 'true'
pnpm dev --hostname 127.0.0.1
```

可先不开启 `OPENMAIC_PHYSICS_PILOT`，从本地 OpenMAIC 导入两个 ZIP，检查普通课堂和实验课堂的表现。启用试验后，在工作台给出完整条件并请 Agent 添加确定性仿真实验。样例条件见对照课第一页。 [OpenMAIC 本地启动文档](https://github.com/THU-MAIC/OpenMAIC/blob/0c481be0428c303f241f8608189b6b9883f52f92/packages/docs/content/docs/getting-started.mdx)

在已构建依赖的仓库根目录复跑课件工具和离线导出测试。

```powershell
$env:OPENMAIC_TEST_PHYSICS = '1'
node node_modules/vitest/vitest.mjs run tests/agent-runtime/generation-tools.test.ts tests/export/standalone-html.test.ts
```

## 当前验证

- 官网上的原版课堂已实际打开并渲染课程内容。本地固定提交也已启动，使用独立 PostgreSQL 测试库通过原生文档 API 保存两版课件，并在原生课堂页面加载讲解和仿真。
- Node 调用本机 Python 的计算桥通过基准数值、停止事件、越界输入和取消测试。
- 原生生成工具和离线导出相关的 102 项测试通过。新增测试经原生课程工具调用 Python，核对已写入的证据和交互场景，并验证无效输入被拒绝、重跑时场景不重复。
- 两份课堂包的讲解和测验内容一致，实验包中的 HTML 与单页样例一致。
- 两份对照 HTML 在原生 OpenMAIC 播放器中验证。Chromium 和 Edge 断网测试包括翻页、作答、仿真调参、停止、步进和重置，零 HTTP 请求。
- 真实模型能否自主选用 `physicsIncline` 待使用获准端点验证。本轮使用本地测试数据和仿真工具，未将课件上传到公共站点。

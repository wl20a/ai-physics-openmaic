# OpenMAIC 默认物理曲线

本例为「斜面—传送带—可动圆弧轨道」课堂生成一份带两张默认曲线的副本。默认图由 Apache ECharts 绘制。

- **物块对地速率 (v–t)**。从原交互场景的轨迹采样绘制。时间轴、关键时刻按钮和曲线游标共用场景时钟。点击曲线区域可定位动画。
- **轨道顶端压力 (N顶–m)**。沿物块质量滑块的离散取值扫描，其他条件固定。每个点用与动画相同的圆弧动力学判据确定是否能到顶，未到顶时保留空值并断线。当前质量用标记线和有效压力点标明。
- 传送带共速标记只在实际发生时显示。圆弧段演示覆盖滑块的首次上升，失去接触或上升停止会结束沿轨道的动画。力学模型使用题设里的光滑可动轨道。
- 曲线适配器接受现有轨迹 `{ samples: [{t,v}], keys: [{id,label,t}], T }`、质量采样点和回调 `seekTime(t)`。现有 OpenMAIC 持久化仍用 `interactive` 场景的 `content.html`，实验的教学动作和界面继续使用原有结构。
- 浏览器运行时打包 ECharts 所需模块。成品脚本和页面样式随场景内联，独立 HTML 通过 OpenMAIC 原生组装器生成。

## 复现

在 OpenMAIC 工作区根目录先构建上游独立播放器资源。保留原课程文档 JSON，以及原交互场景所引用的本机 Tailwind Browser 资源，然后执行：

```powershell
node --test physics-pilot/default-charts/arc.test.mjs
node --import tsx physics-pilot/default-charts/build-course.mjs <原文档.json> <tailwind-browser.js> <副本.json> <预览.html> <课堂.maic.zip>
```

生成器只处理已核对的这一种场景，原页面结构变更时会停下检查。命令生成一份带新 ID 的课程文档、一份可导入的课堂 ZIP 和一份独立 HTML。课堂 ZIP 可通过 OpenMAIC「导入课堂」打开。其它题型的默认曲线可继续复用绘图适配器，并各自提供自己的物理模型与曲线数据。

## 本轮验证

- 本机 OpenMAIC 中的副本通过曲线点击定位、关键时刻跳转、质量扫描和未发生事件测试。副本为私有课堂，原课件文档保持一致。
- Chromium 和 Edge 从文件打开独立课件，断网测试通过，HTTP 请求为零。
- 物理单测覆盖原题顶端压力 3.00 N、提前失去接触、低速停止和恰好能到顶时压力 0 N。

## 对话按需出图

新实验保留绘图区，初始不显示曲线。在工作台对话里用 @ 选中课堂，再说明页码和所需横纵轴。Agent 从课堂结构读取场景提供的物理量，然后用 patch_stage 的 set_physics_curves 操作更新选择。最多保留两张，空选择清空曲线。

场景用与动画相同的模型采样，通过 window.openmaicPhysicsCurves.publish 交给 ECharts。改参数后重新采样。首版支持单次轨迹内的量，尚无跨多次模型运行的参数扫描。原有课堂和上面的综合题离线示例沿用各自保存的图表。

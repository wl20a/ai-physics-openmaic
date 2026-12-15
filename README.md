# AI Physics

AI Physics 是面向高中物理备课的交互实验与课堂工作台。老师可以上传题目截图或 PDF，生成带滑块、动画和实时读数的实验，再用课堂内的对话调整演示。

![AI Physics](public/ai-physics-wordmark.png)

## 当前功能

- **上传题目生成实验**。优先生成可操作的实验页，可继续添加讲解和练习。
- **按需绘图**。在支持绘图的实验中，可以用对话选择仿真模型已有的物理量，并随调参更新曲线。
- **课堂修改对话**。通过课堂右上角的按钮展开或收起对话，用于修改当前课堂。
- **本地账号和课库**。支持注册、登录及退出，账号之间的课堂数据独立保存。

## 运行方式

本仓库提供源码。目前的桌面版在 Windows 本机运行，使用 PostgreSQL 保存账号和课件。部署需要配置数据库和生成模型服务。依赖安装、数据库和模型配置可参考[上游运行说明](README.OpenMAIC.md)，物理实验原型与验证步骤可参考[物理实验开发说明](physics-pilot/README.md)。

部署 AI Physics 工作台时，需启用工作台、Agent 和账号功能。以下配置作为启动前的环境变量，在生产构建前也应设置公开工作台开关。

    NEXT_PUBLIC_WORKBENCH_ENABLED=true
    OPENMAIC_AGENT_RUNTIME_ENABLED=true
    AI_PHYSICS_ACCOUNTS=1
    OWNER_ANONYMOUS_PREMINT=false
    OPENMAIC_PHYSICS_PILOT=1

账号启用后访问部署地址的 /login。源码分发范围为此仓库内的代码和文档，桌面启动器与运行数据存放在本机安装目录。

## 上游与许可

AI Physics 基于 [THU-MAIC/OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) 二次开发。原项目版权声明与 MIT 许可证见 [LICENSE](LICENSE)，原项目介绍见[上游 README](README.OpenMAIC.md)。仓库内第三方组件沿用各自的许可证。

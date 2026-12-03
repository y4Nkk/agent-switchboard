# 界面截图与演示数据

截图使用简体中文界面。中英文 README 共用这里的图片，官网展示同源副本。

- 2026 年 12 月 2 日从当日桌面端前端源码截取了供应商列表、切换预览、共用客户端配置、新建供应商、编辑供应商和模型路由。
- 本机网关和请求性能于 2026 年 12 月 3 日从 v0.3.40 前端源码截取。
- 其余图片于 2026 年 11 月 27 日从 v0.3.36 前端源码截取。

## 截图来源

- 使用临时浏览器配置目录、独立无头 Chromium 和本机前端服务。截图加载项目的 React 页面、样式、字体与 SVG。
- Tauri 调用由内存中的演示数据响应。页面请求只允许访问本机预览服务。捕获过程未启动原生后端，也未读写个人配置、凭据、会话或扩展库。
- 供应商档案、模型和端点为示例，例如 Atlas、Nova、Orion、Lyra，`atlas-code`、`orion-mini`、`https://atlas.example/v1`。配置和备份使用 `C:/Demo/` 下的示例路径。
- 用量、额度、延迟、请求结果、检测结果及仓库扫描均为模拟读数。鹈鹕画面来自项目内置的参考动画。

## 图片索引

| 图片 | 展示内容 |
| --- | --- |
| `providers.png` | Codex 与 Claude 当前连接、演示档案和余额 |
| `switch-preview.png` | 切换差异、脱敏候选配置及备份位置 |
| `client-configuration.png` | 从供应商编辑打开的共用客户端配置，展示子 agent、默认权限档案和安全与审批 |
| `provider-new.png` | 新建 Codex 供应商的默认运行参数和共用客户端配置入口 |
| `provider-edit.png` | 编辑 Codex 供应商的运行参数、待保存变更和逐项撤销 |
| `usage.png` | 五项累计读数、52 周 Token 活动、按模型日趋势和占比 |
| `request-performance.png` | 生成结果与网络尝试、耗时区间柱图、Token 用量和请求质量 |
| `gateway.png` | 网关运行、实际连接、监控图表和展开的 429 请求记录 |
| `radar.png` | 检测设置、鹈鹕参考画面和模拟批次结果 |
| `radar-history.png` | 模拟历史记录及时间、档案、状态筛选 |
| `model-routing.png` | 供应商编辑器里的主模型、跨档案子 agent 路由及悬浮操作 |
| `extensions.png` | Skills 扩展库、客户端启停、搜索和新建入口 |
| `skill-market.png` | Skills 仓库扫描结果、各请求阶段和一键解决 |
| `extension-deployment.png` | 部署与诊断的目标、状态、版本与来源 |

更新图片时，将同一 PNG 同步到 `website/public/media/screenshots/`，并按实际画面更新中英文 README、官网 `website/src/content/site-content.ts` 的说明与像素尺寸。

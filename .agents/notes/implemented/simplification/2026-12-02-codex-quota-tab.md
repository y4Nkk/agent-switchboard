# Agent Note: 运行监控聚焦 Codex 额度

Status: implemented

## Problem

运行监控的供应商额度总览重复展示供应商列表与托盘中的读数，并另有一套跨档案刷新操作。公开重置信号和官方账号额度都属于 Codex，原页签名称容易让用户预期能查看两个客户端的额度。

## Decision

运行监控使用「Codex 额度」与 “Codex quota”。页签上方展示公开重置信号，下方展示官方账号额度，两块面板各自提供刷新。供应商读数在供应商列表与托盘展示，由逐档案操作和后台调度刷新。供应商列表使用单档案命令读取本地缓存，按当前查询摘要匹配快照并返回结构化错误。

## Related decisions

[独立工作面板](../feature/2026-11-27-usage-workspace-panels.md)定义工作区布局与刷新位置。[读取性能](../architecture/2026-11-25-usage-workspace-read-performance.md)记录其他页签的分页与采样。[当前工作区架构](../architecture/2026-10-13-desktop-workspace-uiux.md)定义共享导航和数据展示边界。

## Alternatives considered

- 沿用「重置与额度」可以在入口同时点明重置和额度。读数已经收敛到 Codex，标出客户端更便于定位。
- 让供应商列表继续通过原批量命令读取一个档案，可以减少原生接口改动。该命令还会接受没有使用场景的批量输入，单档案接口更直接。

## Consequences

打开页签只读取公开信号和官方账号额度的数据。查看多家供应商时，需要在供应商列表逐项查看或刷新。跨档案核对成为明确需求时，可重新评估聚合视图。

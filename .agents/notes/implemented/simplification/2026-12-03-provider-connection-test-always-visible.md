# Agent Note: 供应商编辑器常驻连接测试

Status: implemented

## Problem

新增和编辑第三方供应商时，用户需要点击「测试供应商」才看得到测试类型和操作。连接分区需要在表单打开时直接提供这些操作。

## Decision

Codex 和 Claude Code 的第三方供应商编辑器在连接字段下直接显示「连接测试」设置卡片。`ProviderTestContent` 共用「连通性测试」与「真实请求」页签及各自的字段提示。编辑器的连接分区可见时挂载测试内容，测试使用当前草稿并由用户点击相应按钮启动。供应商列表通过 `ProviderTestPanel` 在行内显示带关闭按钮的测试面板。

## Related decisions

- [统一容器折叠](../architecture/2026-10-14-unified-collapsible-primitive.md)记录编辑器测试原先使用的折叠契约和行内面板的生命周期。
- [界面文案密度](2026-10-13-ui-copy-density-reduction.md)要求字段提示贴近对应操作。

## Alternatives considered

- 默认展开并保留显隐控件。用户可以临时缩短表单，但控件仍允许隐藏测试，与这次要求的常驻交互冲突。
- 直接嵌入供应商列表面板。可以复用整个面板，但列表面板有自己的标题与关闭按钮，放入编辑器会出现两层标题和额外的关闭入口。

## Consequences

测试操作随连接分区直接呈现，其高度计入表单滚动区。离开连接分区时测试内容卸载。连接信息不足时，由相应页签显示需要填写的字段。

## Verification

核对两端新增和编辑入口、行内测试的关闭入口以及废弃文案的引用，运行 `git diff --check` 和 `npm run verify-notes`。

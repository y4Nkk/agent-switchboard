# Agent Note: 表格纵向滚动按工作面归属

Status: implemented

## Problem

共享 Table 对所有使用方创建 `overflow: auto`，没有区分自然展开的模块表格与占满工作区的主列表。扩展库在 Table 外再次纵向滚动；弹窗主体是可收缩的 flex 容器，直接子表格可能收缩出第二条纵向滚动条。日额度明细的 18rem 上限和用量统计的私有滚动、sticky 规则也绕开了统一归属。

## Decision

Table 唯一拥有表格标记、行内展开和横向平移。`flex: none` 保留内容高度，内层 `.asb-scroll-viewport` 提供横向平移和键盘停靠。表格随页面、WorkspaceSubpage 或 AppDialog 主体自然展开，纵向滚动由工作面拥有。用量表与日额度明细也按该契约展开。

原本有界的扩展表格是该契约的例外。[扩展库与市场卡片](../feature/2026-12-01-extension-result-cards.md)接管该入口，结果、加载、失败与空态由扩展库的共享视口承载，Table 回到单一横向平移契约。

## Related notes

- [共享返回顶部](../feature/2026-10-16-global-back-to-top.md)补充滚动原语与按钮，沿用本篇的纵向归属决定。
- [Table 的滚动面与展开行](../../implemented/feature/2026-10-15-table-owned-scroll-region.md)部分重叠：继续拥有唯一表格 DOM、横向平移和 renderExpansion，本篇替换其无差别两轴滚动及模块私有高度、sticky 的决定；两篇保留独立理由并互链。
- [备份历史页面滚动](../../implemented/feature/2026-10-14-backup-history-page-scroll.md)决定保持，默认模式落实其自然展开契约。
- [滚动条显隐](../../implemented/feature/2026-10-14-autohide-ink-scrollbars.md)保持，无需改动视觉所有者。其他检索命中为网关宽度或扩展操作事实，与纵向归属无关。

## Alternatives considered

- 保留通用 auto，仅删除扩展库外壳：改动最小，但弹窗 flex 收缩、日额度高度限制仍能引入模块内纵向滚动，无法确立统一契约。
- 所有表格都随页面展开：契约最简单，但主列表会带走搜索与分类上下文，不能满足已确认的扩展列表工作面。
- 从祖先类名推断滚动模式：业务调用零改动，但把布局意图藏在选择器中，用量页这类结构变化会留下失效规则，因此使用一个显式类型化模式。

## Consequences

表格在 flex 主体内按内容高度展开。长日额度明细增加页面高度，表格仍保留共享键盘停靠点。

## Verification

初次落地时，`npm run verify-notes` 与 `git diff --check` 通过。源码检索确认旧扩展滚动壳、data-view 分支和用量私有表头与高度规则移除，当时的有界视口仅由扩展主列表使用。全库数据表格由 Table 渲染，另一个 `<table>` 属于 DatePicker 日历。React 静态复核确认滚动面有键盘停靠与可访问名称。

按项目规则不运行当前请求未授权的编译、类型检查和自动化测试；真实 WebView 的长列表、窄窗、矮窗、键盘及横向平移效果尚未验收。

旧扩展表格的全宽布局曾使用隔离 Chromium 验证两类长列表。纵向滚动条贴工作区右边缘，720px 样例可横向平移并固定表头和过滤结果注脚。

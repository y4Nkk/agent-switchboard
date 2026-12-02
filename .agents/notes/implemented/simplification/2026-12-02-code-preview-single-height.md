# Agent Note: 代码预览固定高度，移除展开收起按钮

Status: implemented

## Problem

只读代码预览带一个高度档位切换：内容超过 12 行时标题行出现「展开查看」，把同一个滚动元素的上限从 16rem 提到 65dvh，再点「收起预览」回到 16rem。按钮随 `CodePreview` 出现在所有只读预览面——通用配置文件弹窗的真实配置、手动修改与自动修复候选、切换确认与配置应用预览里的候选文件、云端备份指南的初始化 SQL、客户端软件的安装器输出——每一处都为它维护 `expanded` 状态、`aria-controls` 接线和一条专属样式，而它改变的只是滚动框的高度，内容在两档里都能滚动读到。用户要求移除这个按钮功能。

## Decision

`CodePreview` 只有一种形态：标题行是目标、行数和复制按钮，主体保持 16rem 上限并在内部滚动，滚动区可键盘聚焦；`fitContent` 只服务于按内容撑开的短代码（客户端配置的分组代码弹窗）。组件没有展开状态、切换按钮、`aria-controls` 接线或 `.is-expanded` 样式，不持有任何 state。`common.expandPreview` / `common.collapsePreview` 的唯一消费者是更新历史的 `CollapsibleTrigger`。

候选文件的「查看完整候选文件」是预览整体的显隐，继续由 `CollapsibleSection` 承担。

同主题笔记审计：[全局折叠原语](../architecture/2026-10-14-unified-collapsible-primitive.md)部分重叠——它曾把代码预览的高度档位列为折叠范围外的交互家族，本篇移除该交互，两篇互链；[云端备份的配置指南弹窗](../feature/2026-11-25-cloud-backup-setup-guide-dialog.md)与[桌面工作区视觉与交互所有权](../architecture/2026-10-13-desktop-workspace-uiux.md)只引用 `CodePreview` 标题行的事实，已就地更新；[双客户端安装识别与显式更新](../feature/2026-11-04-client-software-version-management.md)与[工作区复用分组设置布局](../feature/2026-11-27-client-configuration-grouped-form.md)只把 `CodePreview` 当复用组件，无关；[供应商高级设置完整显示](2026-10-13-provider-advanced-settings-always-visible.md)对表单披露区做同类的展开收起移除，相邻不覆盖；`proposed/`、`rejected/` 无命中。

## Alternatives considered

- **只在通用配置文件弹窗隐藏按钮，其他预览面保留** — 需求来自这个弹窗，其他面不受影响，长文件在那些面仍有看全的入口。否决：要移除的是按钮功能本身，而它由共享组件唯一拥有；按调用方加开关等于为一个已判定不需要的功能保留状态、文案和样式的维护面。
- **删除按钮并固定为大档位或按内容撑开** — 没有切换，长文件也能一次读完。否决：需求是移除按钮，不是改预览尺寸；65dvh 或无上限会让上百行的配置文件撑满弹窗，把切换确认与配置应用预览里的其余内容推离首屏，短代码已有 `fitContent`。

## Consequences

- **收益**：所有代码预览面的标题行只剩行数与复制，行为一致；`CodePreview` 是无状态组件，长文件仍可在框内滚动或复制后阅读。
- **代价与已知上限**：上百行的文件只能在 16rem 的框内滚动阅读，没有一次看全的入口。若这种阅读方式成为问题，改 `styles/base/settings-preview.css` 里 `.asb-filepreview-body` 的上限一处即可；重新引入展开收起前先确认改上限不够用。

## Verification

`CodePreview` 没有单元测试。按项目约束不运行类型检查、构建和自动化测试。静态核对：`CodePreview.tsx` 中 `expanded`、`is-expanded`、`aria-controls`、`useId` 零残留且每个导入都有使用点；`.asb-filepreview-body.is-expanded` 在 `src/`、`tests/`、`scripts/` 零引用；`common.expandPreview` / `common.collapsePreview` 的消费者只剩更新历史；`npm run verify-notes` 通过。运行界面的实际表现没有在运行中的应用里看过。

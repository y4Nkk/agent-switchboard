# Agent Note: 用途路由以目标卡片直接编辑

Status: implemented

## Problem

表格和单行检查器将去向与改动分开。把插座和线缆放进原表格行仍保留了同一条拥挤的读数轴，窄窗也难以同时辨认用途、状态和模型。

## Decision

Codex 和 Claude 的供应商编辑器使用同一种用途卡片。卡片先显示用途和状态，再显示带 SVG 的目标和可用的模型及来源选择。主模型由模型目录设置。Claude 的 Fable 继承复用实际路由解析，当 Opus 的目标不可用时两个去向均显示原因。

Claude 的用途卡通过共享 `ModelPicker` 搜索当前来源的模型。候选取自 `sourceModels`，选择结果写入同一份路由草稿。自动和继承 Opus 通过用途卡的状态控件恢复。离开模型页签时关闭选择器，切换来源时重新按该来源显示候选。

## Related decisions

[供应商配置减负](2026-11-16-provider-configuration-relief.md)拥有目录和预设，本篇接管配置用途表格。[图形化模型路由](../architecture/2026-10-26-graphical-model-routing.md)与[供应商统一编辑](../architecture/2026-11-13-provider-routing-editor-integration.md)拥有档案草稿和保存边界。[模型配置集中到供应商编辑器](../simplification/2026-12-03-remove-gateway-saved-model-plans.md)将用途卡片收敛到供应商编辑器。[网关空间拓扑](2026-10-12-gateway-spatial-topology.md)拥有实时连接图。

## Alternatives considered

React Flow 式自由画布擅长表达任意节点和分支。此处用途由客户端定义，固定卡片让用户在当前卡片完成配置，也适配键盘和窄窗口布局。图标和材料参考 [React Flow](https://reactflow.dev/examples/styling/turbo-flow)、[Excalidraw](https://github.com/excalidraw/excalidraw) 与 [Apple Freeform](https://www.apple.com/newsroom/2022/12/apple-launches-freeform-a-powerful-new-app-designed-for-creative-collaboration/)。

逐个展开模型标签可以直接点选。Claude 的长目录会在多个用途卡重复占用空间，共享搜索选择器把候选集中在同一个入口。

## Consequences

用户可以在同一张卡片查看当前去向、选择来源和模型。图面使卡片比原表格更高，窄内容区单列呈现，长名换行，状态与错误均有对应文字。

## Historical verification

在模拟应用中由网关进入 Codex 子 agent 和 Claude Fable，确认定位、直接点选模型与继承转换。780 像素深色窗口中，卡片单列重排，无横向溢出。失效的 Opus 和继承它的 Fable 各显示原因。内置浏览器的截图复核覆盖了共享按钮的深色底色。

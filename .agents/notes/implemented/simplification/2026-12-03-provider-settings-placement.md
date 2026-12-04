# Agent Note: 供应商设置按用途归位

Status: implemented

## Problem

供应商编辑器把备注、Responses 请求模式和官方额度刷新间隔归到同一张「高级设置」卡。使用其他 API 格式时整张卡只显示备注。连接测试使用草稿的请求模式，但该控件排在测试之后。官方刷新间隔有两个编辑入口，列表入口在 Claude 档案集合查找 Codex 官方档案，查不到时退出保存。

## Decision

备注是档案资料，作为可选文本框直接显示在「基本资料」末尾。Responses 请求模式紧跟「API 格式」显示，在「连接测试」之前绑定同一草稿。缺少 Responses 选项时，请求模式一行提示重新选择格式。各项设置沿用共享输入控件与浅层分组。

Codex 官方额度刷新间隔在已保存档案的「订阅额度」面板编辑。输入旁显示分钟单位和手动刷新条件。元数据保存从所属客户端的档案集合取出同一份档案和文件修订，用已有的档案保存接口提交间隔。官方编辑器保存仍携带快照中的间隔，并通过已有的文件修订检查。

## Related decisions

- [供应商编辑器一击化](../architecture/2026-11-20-editor-one-click-controls.md)定义常驻、直接编辑的控件。
- [供应商配置减负](../feature/2026-11-16-provider-configuration-relief.md)定义模型能力与连接选项的归属。
- [常驻连接测试卡片](2026-12-03-provider-connection-test-always-visible.md)使用连接配置中的当前草稿。

## Alternatives considered

- 压缩现有高级设置卡片。可以集中浏览低频字段，但请求模式仍排在使用它的测试后面，有些档案仍需为了备注显示一整张卡。
- 在官方编辑器和额度面板都保留间隔控件。新建时可以一并设定，但同一数值会分别走草稿保存和列表即时保存。额度面板提供统一的读数与设置入口。

## Consequences

首次保存 Codex 官方档案时采用手动刷新，之后在列表配置自动刷新。编辑连接时，依次选择适用的请求模式并测试。备注随档案资料保存。

## Verification

核对 Codex 与 Claude Code 的新增和编辑入口、Responses 分支、官方额度的档案查找与修订检查，以及移除组件、样式和文案后的引用。执行差异和笔记结构检查。

[历史快照：供应商高级设置完整显示](../../archived/simplification/2026-10-13-provider-advanced-settings-always-visible.md)

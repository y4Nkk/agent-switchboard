# Agent Note: 侧栏 GitHub 反馈入口

Status: implemented

## Problem

用户需要从软件内找到报告问题和建议功能的入口，并在离开当前窗口前决定是否打开 GitHub。

## Decision

`SideNav` 在更新与设置之间显示「反馈」，复用侧栏按钮和折叠提示。点击后用共享 `ConfirmSheet` 说明将打开项目反馈页，默认聚焦「取消」。只有「打开 GitHub」调用 Tauri opener，请默认浏览器打开项目 Issues 列表，便于先搜索已有反馈。打开期间防止重复提交，原生打开失败时保留弹窗与诊断，允许重试。浏览器开发环境在同一次确认点击中请求打开新标签页。

[侧栏交互](../../implemented/feature/2026-11-12-flclash-sidebar-interaction.md)提供图标轴线、折叠提示与按钮反馈。[更新后确认重启](../../implemented/feature/2026-11-16-update-restart-confirmation.md)使用同一确认组件，更新任务与反馈各自持有状态。

## Alternatives considered

- 点击侧栏按钮直接打开 Issues 能少一步操作。用户要求在外部浏览器打开前先看到目标和用途，因此保留确认。
- 系统确认框自带按钮和键盘导航。应用已有统一的确认组件，使用它可沿用软件主题、按钮和焦点行为。

## Consequences

用户多一次确认操作，可以先了解跳转的用途并取消。应用能观测系统打开请求的结果，GitHub 页面加载由浏览器负责。

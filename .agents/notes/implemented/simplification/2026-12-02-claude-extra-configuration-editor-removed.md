# Agent Note: 通用配置文件弹窗移除 Claude 额外通用配置编辑器

Status: implemented

## Problem

通用配置文件弹窗在 Claude 下比 Codex 多一个模块「ASB 管理的额外通用配置」：点「编辑额外通用配置」进入一段自由 JSON 文本，保存时经专用命令 `parse_claude_extra_configuration` 校验，结果并入客户端设置草稿，再回到页面用「保存并预览应用」写入。它是应用内修改已保存额外通用配置的唯一入口，为此在前端单独维护一份草稿状态、脏标记与忙碌上报、应用请求里的 `claudeExtra` 分支和待应用计数里的一项。用户逐个收敛这个弹窗的模块时要求移除它。

## Decision

通用配置文件弹窗只有「当前机器真实配置」一个模块，Codex 与 Claude 相同。`ClaudeExtraConfigurationEditor`、面板与工作区的 `onClaudeExtraChange` / `onExtraEditStateChange`、`useClientSettings` 的 `changeClaudeExtra` 与 `claudeExtra` 草稿字段、`sameClaudeExtra`、前端 `parseClaudeExtraConfiguration` 绑定，以及只服务于该编辑器的 8 个文案键全部删除。客户端设置草稿只含目录设置、权限档案与沿用文件值；待应用数量只数设置、沿用文件值、子 agent 运行设置与权限档案；手动编辑的帮助文案不再指向这个模块。

已保存在 ASB 设置中的 Claude 额外通用配置原样保留：供应商切换与客户端配置应用继续投影它，恢复弹窗里的「清空 ASB 管理的额外通用配置」是应用内移除它的唯一入口，并且只在已保存内容非空时出现。应用请求类型 `ClientConfigurationChanges.claudeExtra` 仍是后端契约的一部分，前端没有生产者。

后端还有两条只为这条编辑链路服务的路径：`parse_claude_extra_configuration` 命令已无调用方；应用请求的 `claude_extra` 字段被核心 crate 的测试辅助函数 `project_test_preferences` 用来投影带额外配置的设置，删除它要改写该辅助函数和依赖它的测试。

同主题笔记审计：[客户端配置四入口由互斥内联展开改为 AppDialog](../feature/2026-11-23-client-configuration-entry-dialogs.md)部分重叠——它记录通用配置弹窗叠加 Claude 额外配置编辑的忙碌状态，事实句已就地更新，两篇互链；[工作区复用分组设置布局](../feature/2026-11-27-client-configuration-grouped-form.md)把结构化额外配置计为一个编辑项，已就地更新；[当前客户端配置的类型与模型偏好契约](../feature/2026-10-12-current-client-configuration-contract.md)拥有通用额外配置的投影语义，不受影响；`proposed/`、`rejected/`、`archived/` 无命中。

## Alternatives considered

- **只摘掉模块，保留前端草稿链路和解析绑定** — 改动最小，恢复入口时重新挂载组件即可。否决：入口删除后这条链路的每个环节都没有调用方，是没有消费者的残留；恢复应走版本历史，而不是留一条不可达的通路。
- **连后端一起删到没有「额外通用配置」概念** — 没有任何残留路径，也不用再向用户解释一份看不见的已保存数据。否决：解析命令可以随手删；应用请求字段牵动核心 crate 的测试辅助函数，需要在获准运行 `cargo test` 的前提下改写测试；已保存的额外通用配置是否继续写入真实文件属于持久化数据的业务含义，超出移除弹窗模块的范围。这三件事留待用户决定，见后果一节。

## Consequences

- **收益**：弹窗在两个客户端下结构一致；前端少一份草稿状态、一条脏标记来源和一个只在 Claude 生效的回调；通用配置弹窗的关闭确认只剩手动编辑一种来源。
- **代价与已知上限**：Claude 额外通用配置没有编辑入口，已保存的内容只能整体清空；后端两条路径暂时无人调用。重访信号：用户决定是否彻底移除「额外通用配置」——届时删除解析命令，改写 `project_test_preferences` 后删除应用请求字段，并对已保存数据的投影与清空流程单独拍板。

## Verification

编辑器、面板草稿模型和应用流程都没有单元测试。按项目约束不运行类型检查、构建和自动化测试。静态核对：被删的组件、回调、状态字段、比较函数、解析绑定和 8 个文案键在 `src/`、`tests/`、`scripts/` 零引用；`useClientSettings.ts` 与 `ClientConfigurationApply.tsx` 的每个导入都有使用点；剩余的 `claudeExtra` 读取只有恢复流程的计数与两个契约类型字段；`npm run verify-notes` 通过。运行界面的实际表现没有在运行中的应用里看过。

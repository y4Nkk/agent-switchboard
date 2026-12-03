# Agent Note: 请求性能使用单页报表

Status: implemented

## Problem

生成结果和网络尝试分段切换。趋势、模型对比和请求记录还有页签及指标下拉框，连续排查一次请求需要多次切换。混合原生操作的总览可显示样本数和缺失读数，单条趋势也可能跨操作连接相邻的桶。

## Decision

一次只读查询同时投影生成结果和网络尝试。分位数按客户端、观测范围与原生操作计算，模型比较再按模型分组。分布按范围统计实际成功观测的请求耗时和首 Token 样本。分桶边界由后端定义，下界包含、上界不包含，缺字段不计入。请求明细按原生观测时间与身份倒序分页。Token、费用、失败、重试和模型筛选前的来源覆盖与各项读数来自同一快照。

一个连续面板显示性能概览、模型对比和请求记录。借鉴 New API 概览，原生操作和各模型组常显带单位的读数，伴随分位数和样本覆盖放在对应读数的悬停提示中。借鉴 Sub2API 运维页，耗时用按区间计数的柱图，失败用类别环图。缺失读数标明原因，实际 0 ms 纳入耗时统计，速度要求正数完整耗时。Token 类别以独立数值展示，重试显示分母，缺尝试次数时标注未报告。

模型与请求各自分页。请求条目常显已上报的耗时、首 Token、首内容、速度、输入输出量和结果，展开查看原生时间、事件、身份与费用。采集状态、配置预览与原生字段边界由[原生性能事实](../architecture/2026-11-10-native-opentelemetry-request-performance.md)持有，分页快照由[用量工作区读取性能](../architecture/2026-11-25-usage-workspace-read-performance.md)持有。

## Alternatives considered

- 把现有两个范围面板同时挂载能沿用旧控件及图表。两份报告会发起重复读取，仍需要逐个选指标，且可能来自不同采样时刻。
- 时间序列可定位突增发生的时间，逐行刻度可比较几种耗时。页面实际预览中的断点和刻度遮蔽了数值，用户要求移除，报表使用耗时区间分布与紧凑读数。
- 共享表格能在同一行扫描精确值。实际预览的大面积表格让强弱和时延差异难以一眼判断，用户要求用图形比较并直接标注读数。

## Consequences

同一个筛选范围下浏览两类观测、分布、模型对比和记录。采集仍使用客户端 OpenTelemetry，Codex 生成缺少完整耗时会标明原因。分布支持识别耗时集中区间，定位单笔异常时可展开该条记录的原生时间。

模型和请求沿用有界分页，查询变化重置页码。窄容器让并列统计换行，单条记录保留紧凑读数。读取失败保留同筛选条件的上次快照。

## Verification

现有报表与接收器用例覆盖不同原生操作、0 ms、区间边界、同快照分页和两种观测入报表。浏览器用隔离演示数据检查图表渲染和键盘展开。原生桌面采集与 Rust 用例尚未运行。

[New API 性能概览](https://github.com/QuantumNous/new-api/blob/5911c8cca84a5efc3b39d63499aaf0116cd061df/web/src/features/dashboard/components/models/performance-overview.tsx#L86-L131)

[Sub2API 时延分布](https://github.com/Wei-Shaw/sub2api/blob/667902572f6d8a064dd29cbdd05609acc549f7d6/frontend/src/views/admin/ops/components/OpsLatencyChart.vue#L34-L77) · [失败构成](https://github.com/Wei-Shaw/sub2api/blob/667902572f6d8a064dd29cbdd05609acc549f7d6/frontend/src/views/admin/ops/components/OpsErrorDistributionChart.vue#L139-L155)

[历史快照：请求性能更多指标常显细分与计量范围滑动切换](../../archived/feature/2026-11-12-request-performance-breakdown-and-scope-slide.md)

[历史快照：请求性能以趋势与比例建立信息层级](../../archived/feature/2026-11-12-request-performance-visual-hierarchy.md)

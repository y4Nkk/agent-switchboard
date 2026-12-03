# Agent Note: 编码进程资源监控的原生采样与唯一归属

Status: implemented

## Problem

模型用量、额度和检测结果不能说明本机软件的 CPU、内存和进程规模。设置中的运行环境只拥有应用元数据，存储管理只拥有磁盘容量和维护；向这些读取器追加进程采样会混合生命周期和事实来源。

按进程名称或全部后代直接求和，会误认 Node/WebView、把桌面外壳计入编码引擎，或者将本软件发起的 Codex 检测同时计入两款软件。PID 复用、exec、更换父进程、权限限制和平台界面进程差异又会让基线、归属及零值失真。

安装后的进程审查还暴露出三类识别缺口：桌面下载和编辑器内置的引擎不在本软件 PATH；`codex-*` 前缀把任务辅助程序及系统服务当成引擎；未先核实用户就按名称分派读取错误，导致系统服务污染当前用户的观测状态。Claude Code 的编辑器、桌面下载及版本入口遵循相同边界，不能只为一条 Codex 路径打补丁。

## Decision

资源占用归运行监控工作区的独立 `resources` 页签，位于服务状态之后、降智雷达之前。固定三组为 Agent Switchboard、Codex、Claude Code；用户确认的边界是编码进程和任务子进程，包括桌面界面中运行的本机编码进程。桌面/编辑器/终端外壳和整个 WSL、容器或远端环境不整体计入。

概览按 CPU、驻留内存和进程数各绘制一个分段环。三个软件的已测读数共用整机分母，图例与弧段顺序一致。软件选择区使用[共享折叠控件](2026-10-14-unified-collapsible-primitive.md)打开当前软件的进程明细。每个进程显示 CPU 与内存读数、PID、用途及归属依据，沿用同一样本与每页 50 条的分页。

软件分别使用青、蓝、紫。整机 CPU 容量为 100%，内存与进程分母取同一次原生读取的物理内存总字节和系统进程总数。系统忙碌 CPU、可用内存用于区分灰色的其他占用和空闲或可用资源。归属不完整时标示未归属部分，分母缺失或已测合计超出分母时保留原始读数并提示占比不可用。实际零值保留数值，缺少读数时在数值位置直接显示采样状态或未检测到等原因，部分测量用斜纹与文字说明。图形直接更新。

`src-tauri/src/resource_monitor/` 是身份、归属、差分和指标完整性的唯一所有者。三平台原生采集共用一个契约，前端只保留当前阅读选择、最新三行汇总和最多 50 条明细。运行配置、原始会话、凭据和业务数据库不参与采集或写入。没有资源历史数据库、常驻采样线程、旧 API 别名、旧客户端 JS 兼容表或第二条采样路径。

### 原生实现与覆盖

| 平台 | 当前采集来源 | 事实边界 |
| --- | --- | --- |
| Windows | WTS 原生进程表的用户 SID 与 ToolHelp 拓扑；打开后复核令牌、映像路径、完整创建 FILETIME；GetProcessTimes；PDH `Working Set - Private` 专用工作集（每轮一次全表快照，快照前后核对同一 PID 的完整创建 FILETIME，身份变化或退出时保留该指标的具体原因）；全部处理器组的在线逻辑核数 | 先区分当前用户、其他用户和身份未核实；用户未核实的候选只形成枚举覆盖提示，不能按名称派发 AccessDenied；WebView2 Environment8 关联当前应用环境，合并主窗和托盘并去重，API 不列 crashpad，只有可证实父链才补入 |
| macOS | libproc 按当前有效 UID 枚举；BSD 身份、路径和 task 资源；Mach 时间基准换算 | 先收窄用户范围再读拓扑，读数前后复核用户及身份；公开接口不能证明全部 WebKit 辅助进程归属，界面覆盖明确为 partial，不调用私有 selector |
| Linux | 当前 `/proc` 的 status 有效 UID、exe、stat 身份/父子关系、CPU tick 和 RSS 页数 | 使用有效 UID 而非可能因不可转储而变为 root 的目录所有者；核验 `/proc/self` 与应用 PID namespace 一致，权限、namespace 边界和近似 RSS 明示；可证实的 WebKit 后代正常计入，界面整体仍标部分覆盖 |

采集复用现有 `windows-sys`、`windows`、`webview2-com` 和 `libc`。Windows 清单明确声明 Performance、RemoteDesktop 与 ProcessStatus feature。ProcessStatus 的 K32GetPerformanceInfo 提供物理内存与系统进程总数，没有新增 crate 或包版本变动。WTS 分配的进程表和所有原生句柄在当前采集内释放。原生计数不通过 PowerShell、CIM、`ps` 或 `tasklist` 子进程执行。

界面线程只取得 WebView 关联的进程键，包含 PID 与当时的原生创建标识；阻塞采集再次比对身份和 WebView 映像。一个进程身份读取失败不丢弃已核实的其他界面进程。原生枚举与资源计数在阻塞池运行，不持有采样状态锁等待 UI 返回。

两个窗口的关联请求同时等待，重新进入显示上次采样及其时间。[用量工作区的读取性能](2026-11-25-usage-workspace-read-performance.md)拥有打开计时与读取顺序。

### 身份与归属

纯安装身份的文件布局、原生包和编辑器包证据由 `client_software/identity` 共享拥有；`resource_monitor/executables` 保留资源分组投影；更新占用检查只读候选映像名与可证实映像路径，不再复用用户范围与出生身份（见[更新占用守卫](../bug-fix/2026-11-09-update-occupancy-guard.md)）。边界见[客户端版本管理](../feature/2026-11-04-client-software-version-management.md)。该次提取未重跑自动化测试，历史验证结果不代表新增更新路径已验收。

- 系统拓扑包含 PID、PPID、候选名称与用户范围证据。身份和资源只读取当前用户的候选编码程序、自身界面、必要的已确认后代及上轮记录，不读取全机命令行、环境或内存映射。其他用户不参与错误归属；尚未核实用户的候选保留枚举覆盖限制，不冒充已知属于某款软件。
- 客户端根由实际运行映像与安装证据相互印证：规范 PATH 和固定原生入口、用户目录中的桌面下载、原生版本入口、编码 bundle，以及运行映像所属的 npm/编辑器包清单、Codex 原生发布清单与入口布局。包清单最多读取六级父目录、单文件 256 KiB，不依赖编辑器安装根或扩展版本号，也不扫描全部安装目录。Codex 原生清单只接受当前 layoutVersion 1、codex variant 与相符的 bin 入口，因此自定义原生发布安装根不依赖 PATH。当前 Claude npm 分发是原生程序，Codex npm 的 Node 启动外壳不向上并入编码引擎；未知映像仍明确报告无法核实。
- 包清单只拥有实际匹配的入口布局。Codex 编辑器包把发布产物平铺到 `bin/<target>/` 并携带仍声明 `bin/codex` 的原生清单副本；该副本不拥有平铺入口，按编辑器本身的包清单核实。原生发布入口才接受原生清单，不把复制的发布描述误当成编辑器目录事实，也不接受未知原生布局版本。
- 精确引擎名称、WinGet 发布的 Codex x64/ARM64 主映像名及 Claude 版本入口进入根识别。带架构后缀的 Windows 主程序还需核实安装入口或 WinGet 包位置。通用版本名本身不是 Claude 归属证据，`codex-*` 辅助程序不是独立引擎。已核实引擎下的辅助程序与任务继续沿父链归属，共享服务或桌面外壳的独立辅助程序不因前缀被认领。识别失败和外壳边界也阻止错误提示沿原始父链泄漏到上游软件。
- 已核实的相同进程身份和映像直接复用根归属；只有新的或改变的候选才创建入口目录。目录扫描不成为每两秒重复的固定成本。
- 进程键为 PID 加原生出生标识：Windows 完整 FILETIME、macOS 秒/微秒、Linux starttime。跨 IPC 使用不透明字符串，避免 JavaScript 整数精度损失。
- 最近的已识别软件根拥有进程。Agent Switchboard → Codex → 构建任务的链中，后两者只属于 Codex；同组多实例和嵌套根取并集，一个进程键在一轮中只有一个所有者。
- 无法核实的候选编码根、明确排除的外壳以及经应用打开的浏览器宿主形成归属边界，其子树不能继续向上计入 Switchboard（浏览器宿主见[归属边界](../bug-fix/2026-11-20-browser-host-ownership-boundary.md)）。边界内部另有已确认编码根时，仍由该根独立拥有任务。
- 父子连接核验身份和出生顺序，断裂、循环和被复用父 PID 不建立新归属。重新托管的进程只有出生标识和映像仍相同时才保留此前证实的归属；当前已确认的软件根优先。原引擎消失后，仍能查证父链的新任务继承最近祖先已核实的归属。恢复会话启动的交互终端在启动处登记，扫描在该实例截断向上归属，内部已核实的编码引擎独立计数。Linux 的 Z、X 和 x 状态已退出，进程枚举和读数复核都将其排除。
- 归属、映像和 CPU 基线保存在同一份当前进程记录中；每轮替换并释放已退出记录。软件归属变化使 CPU 区间失效，不能把旧软件的累计时间记给新软件。
- 共享服务不因名称或连接关系被认领。两轮间完全启动并退出的短命任务不在当前占用快照的完整性承诺中。

### 指标语义

CPU 按 `100 × Δ(userCpu + kernelCpu) / (ΔmonotonicTime × onlineLogicalCpuCount)` 归一化到整机容量。Windows 时间单位是 100ns，macOS task 计数按 Mach timebase 转纳秒，Linux 按系统 tick 单位转换。累计时间、真实每进程区间和在线核数均由后端拥有；前端不硬编码两秒分母或另存计数器。

首次、重新进入、间隔异常、睡眠或墙钟变化、计数回退及 CPU 拓扑变化均显式重建区间。成功测得的零值才是 0%；预热、拒绝访问、已退出和不可用不序列化为零。调度计时粒度造成接近满载的微小舍入允许收敛到 100%，明显越界则拒绝本轮 CPU。内存和进程数独立读取。Windows 以系统时间或多处理器组的 PDH 计数计算整机 CPU；macOS 读取 Mach 主机负载，空闲页与非活跃页合计作为可用内存估算，系统进程按所有用户枚举；Linux 读取 procfs 的 CPU 与内存统计，在可确认的完整 PID 视图中计数。预热汇总保留实际已识别且尚未取得 CPU 差分的进程数量，以及同一轮的覆盖诊断。

驻留内存按字节在后端汇总，界面读数与环形图刻度统一按十进制 MB/GB 显示。Windows 统计各进程专用工作集（PDH `Working Set - Private`，与任务管理器「内存」列同口径）：不含共享页，多进程合计不重复计页，WebView2 等多进程软件不再因共享运行时页显示约一倍虚高。macOS 与 Linux 仍统计驻留集、包含共享页，Linux RSS 使用内核近似计数。序列化字段名保持 `residentBytes`（专用工作集本身是驻留页的独占子集，名称在三个平台都为真），跨平台口径差异由页面按平台区分的常显说明承担，不由字段名伪装统一。任何平台都不等于关闭可释放容量。每个指标独立表达 measured、partial、unavailable，包含已测/缺失进程数量及具体原因；未知全量不能变成一个无条件总量。

相关枚举和识别成功且没有进程才显示“未检测到”；候选身份受限显示“无法确认”。平台或权限限制存在时显示“已识别进程合计”，局部读取失败保留正常指标。

### 单一读取与界面生命周期

`read_resource_usage` 接收明确的 `resetInterval` 和可选明细 `{ group, page }`；请求与明细拒绝未知字段，页码从 1 开始，页大小固定 50。Rust 类型位于 `resource_monitor/types.rs`，TypeScript 映射及调用位于 `src/api/resource-usage.ts`，统一由 `client.ts` 导出。原生命令注册与浏览器开发桥接共用同一读取实现。

响应拥有单调 sampleId、展示时间、nextReadInMs、平台覆盖、整机容量与使用情况、固定三组汇总和选中明细；汇总与明细来自同一不可变样本，越界页码由后端收敛。原生命令在进入阻塞池前合并在途读取，同轮任一调用要求重建 CPU 基线时，采集完成后统一生成预热样本，再按各自明细选择分页；期限内复用当前样本。超时只报告采样仍在继续，底层任务真正结束前保持唯一在途所有权。

`use-resource-usage.ts` 的可见生命周期复用共享 `useReadQueue`。`resource-usage-reader.ts` 统一入口、手动刷新、明细变更、约两秒期限和失败五秒重试；一个执行中任务、一个最新待执行请求。隐藏或离开立即取消未开始的请求和定时器，代次拒绝迟到结果；重新进入建立 CPU 基线，明细翻页和手动刷新不重置基线。失败保留带原时间的上次结果，不把它计入新样本。

调度器把首次、手动、明细请求的前台反馈与自动采样的内部进行状态分开。自动读取不发布加载状态；首次仅在没有结果时显示骨架，手动刷新只驱动固定宽度的刷新按钮，明细切换只驱动对应明细。同软件翻页期间保留上一次接受的整份样本及明细，明确标注请求页与实际展示页，切换期间保持已有进程明细的滚动高度；切换软件不展示另一组的旧明细，后端页码修正仍只随当前请求提交。一次可见周期的重置标志在首次成功的原生响应返回时消费，先于当前选择是否接受结果的判断；被新选择作废的首次成功结果也已经建立了原生区间，后续请求不得再次重置。首次请求失败则保留重置要求，避免把隐藏前的区间当成恢复后的新读数。手动反馈在后续明细请求替换时保持到最新请求完成，防止按钮提前恢复。错误只在成功接受新结果后清除，自动重试不先清空错误。

概览图保留稳定的软件键，明细保留原生进程键和当前选择，自动更新保留图表和折叠区域。资源面板进入后以既有结果或错误决定继续挂载，页签隐藏和窗口隐藏只停止读取，不卸载已有阅读内容，避免因卸载重建而重新播放展开动画、替换焦点节点或清空明细滚动容器。固定绘图区、按钮宽度、数值和说明空间承担视觉稳定性；采样时间由共享 Time 以秒精度显示，直接使用后端 sampledAt，不加前端时钟。后台读取不把整页标记 busy，也不逐轮发布辅助技术状态；明确的首次、手动和明细操作各自拥有反馈。

原生主窗口可见性由 `workspace_visibility.rs` 读取实际 visible/minimized 状态并发布失效事实；显示、托盘隐藏、关闭吸收、快捷键和窗口事件均接入同一入口。`workspace-visibility.ts` 合并原生状态与 document 可见性，`use-workspace-visibility.ts` 将该状态交给 React，所有原有工作区共用一个订阅来源；失焦不等于隐藏。初始查询与事件按顺序核验。订阅或初始查询失败时共享来源报告原因，并在文档可见时每五秒重试，文档恢复可见时立即重连。资源页允许手动重试，最后一个订阅者离开后释放事件和定时器，迟到结果只属于发起它的订阅。资源命令还在原生侧拒绝隐藏窗口的读取。浏览器开发独立使用 document 可见性，明确只计原生后端、不认领用户整个浏览器。

概览和进程明细使用图表，选择与翻页复用 Collapsible 和 Pagination；一次展开一款软件。动作位于页头导航右侧，采样时间为次级状态，不将每两秒数值变化逐次播报给辅助技术。读取受限在所属指标和行说明，不向全局信息持续刷通知。README 两种语言与 DESIGN 同批更新当前事实。

### 相邻决定

- [本地资源的有界读取与显式回收](2026-10-14-bounded-local-resources.md) 继续拥有既有读取边界、磁盘容量和维护，本篇增加当前进程度量，不接管或归档该决定。
- [桌面工作区 UI/UX](2026-10-13-desktop-workspace-uiux.md) 继续拥有导航与页面状态，本篇补充共享可见性来源，不建立独立导航或可见性副本。
- [会话与用量读取索引](2026-10-22-incremental-session-read-index.md) 继续拥有持久调用索引；资源占用不接入其数据库，不混合计费口径。
- 提案转入本实现笔记；没有其他同主题旧实现被保留，没有需要迁移的资源历史或旧资源 API。

## Alternatives considered

- 按 PowerShell 或终端程序名整体排除可以直接消除恢复会话的多计，但编码引擎也会调用同一程序执行真实任务。启动记录将边界限定为用户打开的那个交互终端。

- 单一 loading 最容易接线，能在任意读取时显示统一反馈；但定时采样会反复改变按钮、整页 busy 与错误区域，因此由同一调度器区分请求来源，删除原全局 loading 字段，不保留双套状态。
- 独立软件卡能集中查看单款软件的数据，但在三款软件之间比较数值需要反复定位指标。每个指标一幅图便于在同一刻度上比较三款软件的圆弧占比。
- 按软件峰值调整刻度能放大小读数，但同样的字节数会随其他软件的负载改变占比。物理内存总量为整机比较提供稳定分母。
- 表格适合查找精确数值。用户要求概览和明细直接采用图表，数值标签随图形显示。
- 独立环带便于逐项读取单个软件指标，但不体现它们在整机中的份额。原生分母与软件读数随同一份样本传递；Linux 和 macOS 的驻留内存含共享页，内存分解是估算。
- 实时折线能表现趋势；但当前契约只保存最近一份快照，连接离散、隐藏期间中断的读数会暗示连续历史。因此本次只呈现当前占用，不新增历史采样事实。
- `sysinfo` 提供成熟的跨平台枚举和指标接口，能减少 FFI；但研究时核实的 Windows 内存读取失败可能留下初始零或旧值，公开数值接口不足以表达本轮逐指标错误。外加原生校验会形成重复采集，因此维护三个窄平台实现，保留错误及出生标识。
- PowerShell/CIM/`ps` 易于独立验证和快速接入；但进程启动、服务权限、文本格式、超时和单位差异会进入常态读取路径，因此不作为产品采样入口。
- 常驻后台采样再广播事件适合连续性能历史和离页曲线；当前目标是可见时查看占用，因此使用拉取，避免常驻扫描、租约、订阅和历史数据库。
- 按名称和全部后代求和最容易覆盖常见场景；但会误认通用运行时、共享服务并重复计算检测进程，因此只使用可证实身份和最近软件根。
- 只追加具体版本的目录白名单改动最少；但桌面下载、编辑器更新和自定义扩展目录仍会漏报，因此包安装按所属清单与入口布局核实，固定下载目录只锚定实际用户目录，不保留旧的宽泛路径子串识别。
- 要求提权能读取更多系统服务；但服务不属于当前用户编码任务，提权还会掩盖错误分组，因此原生枚举先提供用户范围，只有已确认属于当前用户的进程失败才派发该软件的读取错误。
- 各平台分别使用 private bytes、footprint、PSS 更接近各自系统工具；其最强理由是每个平台都能拿到最诚实的单进程数值。最初因此选择统一的驻留内存口径并常显共享页说明；2026-10-28 修订为：Windows 单平台改用专用工作集——实测 WebView2 多进程把共享页重复计入约一倍（安装实例工作集合计 436 MiB，专用工作集合计 224.9 MiB），统一口径在该平台掩盖而非揭示事实，而任务管理器「内存」列本就是专用工作集。不逐平台各用 private/footprint/PSS 的理由维持不变：三个私有口径互不可比；Linux/macOS 维持驻留集避免引入本机无法验证的口径迁移，差异改由平台条件文案明示。
- Windows 维持 PDH 每轮一次的 `\Process(*)\Working Set - Private` 全表快照。快照内按实例位置关联 PID 与字节数，跨快照先后核实同一 PID 的创建时间和存活状态。格式化数组缓冲按 f64 对齐分配。`PdhGetFormattedCounterArrayW` 返回的实例名省略 #N，同名进程不能按名称转 HashMap；同一次 collect、同一个 Process 对象的 PID/内存数组按实例位置联接，并校验数量及名称对应，失败槽也保留位置，禁止过滤后错位。读取时进程仍存在而本轮未获得计数，应明确 CollectionFailed，不能假称进程已退出。2026-11-03 [内存生命周期验收](2026-11-03-frontend-runtime-memory-lifecycle.md)在多个同名 WebView2 进程中复现并修复此缺口。
- `GetProcessMemoryInfo` 的 `PrivateUsage` 是私有提交字节，不能用作驻留内存；较新的公开 `PROCESS_MEMORY_COUNTERS_EX2.PrivateWorkingSetSize` 可直接读专用工作集，但要求 Windows 10/11 22H2 的 2023-09 累积更新。直接采用它的最强理由是按句柄读取且不需实例联接；当前没有授权收窄产品系统要求，因此只用于本机隔离验收的独立参照，不增加生产双读或回退路径。逐页 QueryWorkingSet 虽支持旧系统，却需要更高读取权限并随页面数扫描，不适合作为本轮两秒采样的替换。
- 私有 WKWebView selector 可得到部分进程 ID；但它是非公开契约，也不能证明所有共享辅助进程的独占归属，因此无法确认时明确展示子集。

## Consequences

- 当前源码拥有三平台采集、唯一归属、指标有效性、同源分页、窗口隐藏控制、命令与开发桥接和双语页面；旧的运行环境及存储管理不承担第二套资源事实。没有新依赖版本、设置迁移、持久化历史或真实客户端写入。
- 原生 FFI 的维护成本高于单一跨平台库；平台 API、安装布局或 OS 计数变化必须更新对应实现和夹具，不能增加猜测或双读路径。
- macOS/Linux 界面覆盖当前是可证实子集，不能把它包装成整款软件全量。权限、命名空间和短命任务也限制观测范围；扩展到持续追踪或跨 WSL/远端采集会改变产品范围。
- Windows 驻留内存为专用工作集、合计不重复计页；macOS/Linux 含共享页且 Linux 计数近似。Windows 显示值约为原工作集合计的一半，属口径修正而非内存下降；页面数值不形成释放空间承诺。
- `resource_monitor/tests.rs`、`sampling/tests.rs` 及平台内测试记录嵌套软件根、PID/映像变化、父 PID 复用、断裂/循环父链、错误不变零、严格请求、并发单槽、实际 CPU 区间、软件归属改变、墙钟/睡眠、明细分页和 Mach 单位的回归用例。
- `tests/resource-usage-reader.test.ts` 记录可见进入、周期读取、隐藏停止、最新明细选择、迟到响应、失败保留与重试的用例。测试不发起模型请求，也不写真实配置。
- 原生读取烟测在各平台直接枚举并读取当前测试进程，核实稳定的创建身份、映像路径、驻留内存、在线处理器数和不倒退的 CPU 累计计数；它补足模拟观测夹具无法覆盖的 FFI 与权限边界，不写真实配置。
- `process_tree_tests.rs` 将当前测试程序复制到独立临时目录，按两款客户端的编辑器原生入口建立包身份，并启动真实引擎、辅助程序和任务进程树。每个入口复制独立映像，避免 macOS 对同一硬链接节点返回共享的原始名称或路径，真实进程身份必须对应实际入口；最近软件根拥有全部任务，名为系统服务的独立测试子进程不因前缀转入 Codex。测试不运行真实客户端、不读取模型凭据、不发起模型调用，退出信号、子进程等待和限定等待时间共同清理夹具。
- `executables/tests.rs` 与 `client_software/identity/installations/tests.rs` 记录桌面下载、版本入口、自定义编辑器根、当前 npm 原生布局、外壳和伪装目录、错误清单与原生格式的回归用例；`discovery/tests.rs` 记录两款客户端的任务归属、外部用户、未核实用户、真实受限错误和错误边界。所有文件夹夹具均在临时目录内创建，Windows 本地隔离 CI 已执行通过。

### 验证边界

2026-12-03 的修订新增了 WinGet 双架构入口与伪装目录、恢复终端及普通任务、原引擎退出后新生的任务、工作集采样期间进程退出或身份变化、Linux 僵尸、并发重建 CPU 基线和窗口可见性重连的回归用例。本轮核对了调用链与差异，尚未运行新增用例、编译或三平台桌面验收。

2026-10-28 的专用工作集口径修订以只读 PowerShell 实测当前安装实例确认：8 进程（1 主程序 + 7 msedgewebview2）、工作集合计 436 MiB、专用工作集合计 224.9 MiB，逐进程角色（渲染 91.1/29、GPU 42.3、主程序 35.4、浏览器 21.2 MiB）与 UI 阅读一致；同轮实测验证了 `Working Set - Private` 性能计数器在本机可用。本次请求未要求编译或自动化测试，PDH 采样路径与平台条件文案的新用例尚未执行；下述发布测试结果属于改动前的证据。

当前静默采样改动新增请求来源、重置标志消费、失败提示保留、迟到明细、可见周期和内存坐标的回归用例；本次请求未要求运行编译或自动化测试，这些新用例尚未执行。下述发布测试结果属于改动前的证据，不覆盖本次生命周期与展示改动。

2026-10-26 的识别修复先以本机只读原生审查确认：运行中的 7 个 Codex 引擎属于当前用户且可读取，其中桌面下载和 VS Code 内置映像均不在已安装 Switchboard 的 PATH；Claude Code 已安装编辑器内置原生程序及独立桌面下载。WTS 原生接口成功提供当前用户进程身份，系统 Codex 沙盒服务没有当前用户证据，不能按名称分派 AccessDenied。随后按用户明确授权执行 Windows 隔离 CI，真实进程树测试验证两款引擎及其辅助任务的唯一归属。测试不启动真实模型任务或修改客户端配置；macOS/Linux 的原生行为由各自 CI 验证，不能以 Windows 结果代替。

2026-10-26 的圆环呈现与左对齐改动先以源 CSS 与隔离静态 DOM 检查浅色、深色英文、窄容器、部分读数、全部缺失、首次采样与真实零值，静态截图中的数据是示例。后续 Windows 隔离 CI 通过笔记门禁、51 项前端测试、774 项 Rust 测试、类型检查和生产前端构建；三个被忽略的测试入口由对应进程测试显式启动，不代表遗漏场景。静态预览与自动化结果不替代安装后桌面交互验收。下述 44/723 项是此前采集实现的证据。

Windows 本地隔离 CI 通过笔记门禁、44 项前端测试、723 项 Rust 测试、类型检查与生产前端构建；资源归属、分页、采样有效性和当前真实进程读取用例均通过。两个被忽略的 Rust 用例是由所属测试显式调用的子进程入口。配置、凭据和本地应用目录均指向隔离临时路径，不运行真实模型请求。

最初受限执行环境的本机 HTTP 用例不能连接，停止该次隔离任务后在允许本机连接的执行环境重跑共用门禁通过；没有为环境限制放宽产品逻辑或测试断言。源码审查、自动化测试与安装交互分别报告，不互相替代。

2026-11-03 的[内存生命周期验收](2026-11-03-frontend-runtime-memory-lifecycle.md)补充通过完整 CI（839 项 Rust、62 项前端及类型/构建）、两个真实同名测试进程的 PDH 覆盖，以及隔离 Windows 程序的主窗/托盘进程去重。生产 PDH 与独立 PROCESS_MEMORY_COUNTERS_EX2 对照的 9 个进程均为 measured，最大采样差约 0.39 MiB；真实关闭到托盘、最小化、恢复、密集窗口切换与反复进入后回收也通过。完整证据位于 `.tmp/memory-verification-20261103/`，不将调试构建数字当作发布包性能承诺。

尚未实测的运行验收包括：三平台真实原生安装识别、实际检测跨软件归属、macOS/Linux 覆盖提示、全局快捷键恢复，以及数小时运行下的句柄/任务趋势。受控负载仅使用隔离夹具，不自动调用模型或写客户端文件。

性能目标仍待实测：约 1000 个系统进程、两秒刷新时，采样 p95 ≤200ms，监控增量 CPU <整机 0.5%，额外常驻内存 <16MiB。当前没有声称这些目标已通过，也不通过放宽阈值隐藏缺口。

### 外部研究依据

- WinGet 清单列出 x64 和 ARM64 的原生主程序及其命令别名，便携安装器在卸载记录中登记包标识及安装目录。[Codex 安装清单](https://github.com/microsoft/winget-pkgs/blob/master/manifests/o/OpenAI/Codex/0.163.0/OpenAI.Codex.installer.yaml)、[WinGet 便携安装器](https://github.com/microsoft/winget-cli/blob/master/src/AppInstallerCLICore/PortableInstaller.cpp)
- Windows 运行中进程的退出时间未定义。采集器对进程句柄执行零超时等待来确认存活。[GetProcessTimes](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getprocesstimes)、[WaitForSingleObject](https://learn.microsoft.com/en-us/windows/win32/api/synchapi/nf-synchapi-waitforsingleobject)

- [Tauri 进程模型](https://tauri.app/concept/process-model/)、[WebView2 Environment8](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2environment8)：原生核心、环境进程集合及 crashpad 边界。
- [GetProcessTimes](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getprocesstimes)、[GetProcessMemoryInfo](https://learn.microsoft.com/en-us/windows/win32/api/psapi/nf-psapi-getprocessmemoryinfo)：创建时刻、累计 CPU、工作集与失败。
- [PdhGetFormattedCounterArrayW](https://learn.microsoft.com/en-us/windows/win32/api/pdh/nf-pdh-pdhgetformattedcounterarrayw)、[PdhAddEnglishCounterW](https://learn.microsoft.com/en-us/windows/win32/api/pdh/nf-pdh-pdhaddenglishcounterw)：本地化无关的计数器路径、格式化数组缓冲尺寸与实例名映射；`Working Set - Private` 即任务管理器「内存（专用工作集）」列的数据源。
- [重复实例名称](https://learn.microsoft.com/en-us/windows/win32/perfctrs/handling-duplicate-instance-names)、[PROCESS_MEMORY_COUNTERS_EX2](https://learn.microsoft.com/en-us/windows/win32/api/psapi/ns-psapi-process_memory_counters_ex2)：同名实例不能合并，新按句柄接口的系统版本要求与独立验收参照。
- [WTSEnumerateProcessesExW](https://learn.microsoft.com/en-us/windows/win32/api/wtsapi32/nf-wtsapi32-wtsenumerateprocessesexw)、[WTS_PROCESS_INFO_EXW](https://learn.microsoft.com/en-us/windows/win32/api/wtsapi32/ns-wtsapi32-wts_process_info_exw)：原生用户 SID、跨会话权限边界与当前用户范围；SID 缺失不等同于当前用户访问受限。
- [Apple proc_info.h](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/sys/proc_info.h)、[bsd_kern.c](https://github.com/apple-oss-distributions/xnu/blob/main/osfmk/kern/bsd_kern.c)：进程身份、task 累计 Mach 时间及驻留计数；换算使用当前 SDK timebase。
- [Linux proc 文档](https://www.kernel.org/doc/html/latest/filesystems/proc.html)：身份、PID 复用、权限和 RSS 近似性。
- [Codex npm 入口](https://github.com/openai/codex/blob/main/codex-cli/bin/codex.js)、[Claude Code npm 分发](https://code.claude.com/docs/en/setup#install-with-npm)：当前原生启动边界。
- [sysinfo Windows 实现](https://github.com/GuillaumeGomez/sysinfo/blob/master/src/windows/process.rs)、[WKWebView 私有头文件](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/Cocoa/WKWebViewPrivate.h)：被否方案的错误保真与非公开接口约束。

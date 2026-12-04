<p align="center">
  <img src="src/assets/app-icon.svg" width="96" alt="Agent Switchboard logo">
</p>

<h1 align="center">Agent Switchboard</h1>

<p align="center">
  A local configuration console for <strong>Codex</strong> and <strong>Claude Code</strong>.<br>
  Manage providers, preview configuration changes, recover from switches, and track usage and probe history.
</p>

<p align="center"><sup>English · <a href="README.zh-CN.md">简体中文</a></sup></p>

Save models, connection details, and runtime parameters as provider profiles, then inspect the files and changes before switching. Client settings, Skills, MCP, session records, and usage monitoring share one desktop app.

## Download and install

- Agent Switchboard 使用自己的内置目录和匹配规则，按完整 API 地址与协议补全已知模型参数。Codex 的「获取模型」直接读取所配置的上游，并检查搜索和图像接口。Chat 兼容按供应商与协议填充，手动值随档案保存。维护目录使用 `node scripts/update-provider-catalog.mjs <本地快照> <来源>` 离线导入 models.dev 数据。仅刷新报价时加 `--prices-only`。


Download an installer for your system and processor from [GitHub Releases](https://github.com/y4Nkk/agent-switchboard/releases). The table lists the project's packaging platforms; check the selected release's Assets for available files. This README describes the current source; consult the corresponding release notes for features in a published version.

| Platform | File to choose | Installation |
| --- | --- | --- |
| Windows x64 | `*windows-x86_64-nsis.exe` | Run the installer; the default NSIS version installs for the current user with a selectable directory |
| macOS Apple Silicon | `*aarch64*.dmg` | Open the disk image and drag the app into Applications |
| macOS Intel | `*x86_64*.dmg` | Open the disk image and drag the app into Applications |
| Linux x64 | `*x86_64*.deb` or `*x86_64*.AppImage` | Use a package installer on Debian/Ubuntu; grant an AppImage execute permission before running it |

The custom Windows installer requires .NET Framework 4.8.1. The app requires Microsoft Edge WebView2 Runtime; the installer attempts to download and install it when missing. The Linux `.deb` depends on WebKitGTK 4.1. `Source code` archives are for development; `.sig`, `latest.json`, and updater archives belong to the update process.

Before a manual Windows installation, review the destination and choose **Install** or **Update**. The per-user installer lets you select a folder. The MSI installer uses its managed location and requests administrator approval. Updates started inside the app begin automatically at the existing location. The installer shows the current status and progress while it runs.

After a successful installation, choose **Open app** or **Later**. After an update, choose **Restart now** or **Later**. **Later** closes the installer. An installation retry keeps the original install or update intent. If the app fails to open, the installer keeps the completed installation and offers **Retry opening** or **Retry restart**. Select the information button beside the retry action to see and copy the full error.

## First use

Install and configure the Codex or Claude Code client you want to use, and have your provider URL, authentication details, and model names ready. Degradation radar also requires an executable local Codex CLI.

1. Create a profile in **Providers**, or import existing local configuration.
2. Set its protocol, authentication, and model. Use **Client configuration** to adjust shared settings, sub-agent runtime settings, and global instructions as needed.
3. Preview the switch, review the redacted diff, target files, and backup location, then confirm. Switching preserves configuration keys outside the profile's ownership.
4. After using the client, check consumption and quotas in **Monitoring**, and local conversations in **Sessions**.
5. To undo a configuration change, open **Settings → Backups → Local backups** and restore the corresponding record.

Missing configuration, syntax errors, and external edits surface specific explanations. Errors whose meaning cannot be established are never silently overwritten.

Client configuration opens a grouped form with values from the user file. **Save and preview** reviews the edited fields together before applying them. Choose **Keep file value and release from ASB** to remove the saved shared setting and leave the file value in place for subsequent switches. The native-defaults preview also lets you select which additional unmanaged fields to remove.

**Configuration sources** checks the local CLI and a chosen working directory. Switch between Sources and Configuration values and use the same scope and refresh controls on either tab. Codex reports merged configuration, provenance, managed requirements, and Windows sandbox readiness through its App Server. The user-level permission profile selector lists recognized global profiles allowed by policy and checks legacy sandbox conflicts before confirming. Claude Code shows readable settings files. Use `/status` in the target Claude Code session to confirm what loaded. [Codex App Server](https://learn.chatgpt.com/docs/app-server) · [Codex permission profiles](https://learn.chatgpt.com/docs/permissions) · [Claude Code settings precedence](https://code.claude.com/docs/en/settings)

When Codex's user configuration contains legacy sandbox settings, **Repair legacy sandbox settings** opens the migration dialog. Choose a profile permitted on this device and review the diff. Confirming backs up the file, sets the new default profile, and removes the old sandbox settings from both the file and Agent Switchboard's saved shared settings.

Codex exposes notification method and timing, automatic recaps, syntax themes, `tui.disable_paste_burst`, `features.view_image`, and typed granular approval. Provider parameters include ultrafast mode and the post-turn compaction threshold. [Codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference)

Claude shared settings include permission modes and rules, additional directories, sandbox controls, input mode, reduced motion, manual `!` commands, retention, project-relative plans directories, attribution, and update channel. File-tool read and write restrictions outside working directories require Claude Code 2.1.257 and 2.1.314 respectively. Bash sandboxing applies when running Claude Code on macOS, Linux, or WSL 2. An explicit empty attribution disables it. Removing the user field lets the client resolve attribution from other sources. [Claude Code settings reference](https://code.claude.com/docs/en/settings-reference) · [Claude Code sandboxing](https://code.claude.com/docs/en/sandboxing)

**Provider → Runtime parameters** edits Claude built-in or custom output styles, prompt-cache lifetimes, effort ceilings, and per-model default effort, ceiling, and compaction window. Per-model defaults accept `low`, `medium`, `high`, and `xhigh`; ceiling `max` means no cap. Compaction windows accept 100,000–1,000,000 tokens or native `"auto"`, distinct from inheriting a global value. These fields reuse the existing fragment and leaf manifest, follow gateway model routes, and restore with their route. Valid native top-level `effortLevel` is preserved; its applicability depends on model and settings scope. No parallel model-preference store is introduced.

Application-owned data is checked automatically at startup and after local changes. The app backs up the original directory before converting unambiguous renames and newly typed fragment fields. It rejects conflicts and client-level fields in provider fragments. Restoring user defaults also removes retired client keys. Writes reconcile affected fragment manifests against current ownership and use the shared preview, confirmation, backup, and recovery flow.

## Client software versions

**Settings → Client Tools → Software versions** compares each Codex CLI / Claude Code CLI installation with the official latest release and its original channel. It distinguishes multiple installations, the launcher ASB uses, Claude `stable` / `latest`, outdated metadata, and channels waiting for a newer official release. A native file picker can include another installation for the current app session.

Updates require a reviewed plan and use the existing native installer, Node/npm environment and registry, Homebrew cask, or verified per-user WinGet package. The backend rechecks installation identity, version, policy, proxy settings, and running processes, then verifies the same launcher after installation. Only preparation can be cancelled; client updates and ASB's own updater are mutually exclusive. The last operation survives a restart for inspection, without automatically rerunning an interrupted installer. Desktop apps, editor extensions, protected/system installations, and unconfirmed managers receive update guidance. WSL, containers, and remote hosts remain separate environments. Third-party installers retain responsibility for their own files, dependencies, and recovery.

Client update journals accept only the current structured format. Older versions or invalid records are reported and preserved without conversion; related updates stop until the task state is resolved.

## Interface preview

These screenshots show the desktop frontend in an isolated browser with mock data. Provider profiles, model identifiers, balances, token counts, requests, and probe records are illustrative. The screenshots use the Simplified Chinese interface. [Screenshot dates and data notes](docs/screenshots/README.md) · [Changelog](CHANGELOG.md)

**Providers**

Inspect active Codex and Claude Code connections, models, profiles, and quota readings.

![Providers workspace with demo profiles, active connections, and simulated balances](docs/screenshots/providers.png)

<details>
<summary>View a switch preview</summary>

Review the target file, backup location, and each edited field before applying a switch.

![Switch preview for model, reasoning effort, and endpoint changes](docs/screenshots/switch-preview.png)

</details>

**Client configuration**

Edit grouped user-level settings and review pending changes together before applying them.

![Shared client configuration showing subagents, permission profiles, and security settings](docs/screenshots/client-configuration.png)

**Monitoring**

Consumption shows cumulative metrics, a 52-week token activity view, daily model trends, and model shares.

![Simulated consumption with an activity heatmap, daily model trends, and usage shares](docs/screenshots/usage.png)

<details>
<summary>View request performance and degradation radar</summary>

Filter request performance by client and model. The radar shows reference artwork, probe results, and filterable history.

![Demo request performance showing generation results, network attempts, latency histograms, token usage, and request quality](docs/screenshots/request-performance.png)

![Degradation radar with probe setup, pelican reference artwork, and simulated results](docs/screenshots/radar.png)

![Simulated probe history with time, profile, and status filters](docs/screenshots/radar-history.png)

</details>

**Extension library and marketplace**

Switch between Skills and MCP, manage client deployments, and create extensions or check updates beside search.

![Skills in the extension library with client toggles and deployment actions](docs/screenshots/extensions.png)

<details>
<summary>View a repository scan and deployment details</summary>

Scan results show repository progress, request stages, and available recovery actions. Deploy & diagnose opens on the Deploy tab, with Diagnostics and Manage alongside it.

![Skills marketplace with repository scan progress, request details, and a recovery action](docs/screenshots/skill-market.png)

![Deploy and diagnose view with mock deployment targets and version information](docs/screenshots/extension-deployment.png)

</details>

**Local gateway**

Inspect the listener, live connections, and request monitoring in one workspace.

![Demo local gateway with listener status, live connections, request charts, and an expanded request](docs/screenshots/gateway.png)

<details>
<summary>View provider model and routing controls</summary>

Open Models & routing in the provider editor to view and configure model destinations.

![Provider model and routing controls with a cross-profile default subagent model](docs/screenshots/model-routing.png)

</details>

## Core features

| Location | What you can do |
| --- | --- |
| Providers | Create, edit, reorder, import, and delete profiles; convert a saved provider into a new profile for the other client; manage models, authentication, protocols, model mappings, and runtime parameters; diagnose configuration and connections, preview repairs and undo them; export provider SQL files |
| Local gateway | Inspect the listener, live routes, and recent requests |
| Client configuration | Edit user-file settings by field, inspect configuration sources, choose a Codex permission profile, and preview a restore |
| Extensions | Manage Skills and MCP by client and project, browse the marketplace, check updates, and recover failed repository scans |
| Sessions | Full-text search and message navigation, project groups, pins, tags, local aliases, time filters, and bulk organization; resume or delete sessions, export Markdown, and save prompts or answers as snippets |
| Monitoring | Inspect consumption, request performance, quotas, reset times, OpenAI service status, and local coding-process resources. Run degradation radar and browse probe history. |
| Settings → Client tools | Save and restore Codex work scenarios; manage Claude client integration |
| Settings → Preferences | Follow the system, Simplified Chinese, or English for the interface; select 90%, 100%, 110%, or 125% interface scale, record a global shortcut, choose the startup page, and choose how the window appears at login |
| Settings → Diagnostics | Inspect configuration and environment issues and browse a stable, paginated runtime log |
| Settings → About | Check for signed updates, track or cancel downloads, and browse bundled release history by version and publication date |
| Sidebar → Feedback | Confirm opening the project's GitHub Issues page in your default browser to report a problem or suggest a feature |

**Copy providers between clients.** Use **Copy to Claude** on the Codex tab or **Copy to Codex** on the Claude tab. The button sits between **Import & export** and the new-provider button. Select one or more providers, then review and save each target draft in order. The picker retains its opening source list and revisions; background refreshes do not replace selections. Each draft retains its source's upstream protocol, endpoint and static authentication. Starting a save immediately locks skip and end actions. Failed saves keep the current draft and restore actions; skip discards only that draft, and ending keeps completed additions without processing remaining selections. Unsupported or changed sources show a specific reason and can be skipped or reloaded for retry. Reload reads the source through existing read-only provider commands; read failures and deleted sources are reported without reusing stale data. Invalid conversion responses never open blank drafts. The summary counts additions and skips separately. Sources stay unchanged; saving never activates new profiles or adds them to a failover queue. Codex aliases resolve to actual upstream model IDs. Claude-to-Codex conversion requires explicit model limits and capability declarations before saving; absent source facts are never presented as discovered capabilities. The editor lists settings that cannot cross clients. Optional usage-query copies start with manual refresh only. Official logins, managed accounts, Claude cloud SDK connections and Gemini Native cannot be converted through this API-key workflow. Enabling the result uses the existing switch preview, confirmation and recovery flow; protocol conversion may require the local gateway.

**Settings → About** shows real download bytes and a progress bar for application updates. A percentage appears only when the server provides a total size; downloading, signature verification, cancellation, and installation have distinct states. Cancelling stops the transfer and discards the partial download; retrying starts from the beginning. Once installation starts, cancellation is unavailable. The task continues when you leave About. A completed installation asks you to confirm restarting, with **Later** and **Restart now** actions. On macOS/Linux, choosing Later keeps the installed result and the About page's restart action reopens the confirmation. On Windows, the updater exits the old app to install; its completion window waits for confirmation before opening the new version, and Later closes the installer so you can open the app yourself. Manually running the Windows installer over an existing installation uses the same completion confirmation. Restart failures retain the installed result and show diagnostics for retry. Startup checks remain silent, and Microsoft Store installations continue to receive their updates through the Store.

**Interface language.** The whole desktop app — main window, tray panel, notifications, dialogs, and app-owned error explanations — ships in Simplified Chinese and English. The preference offers 跟随系统 / 简体中文 / English and is saved like every other application preference: switching applies to the main window and tray immediately, survives a restart, and never touches user content (provider names, session text, configuration originals, and third-party diagnostics stay verbatim). A fresh install follows the system locale — a Chinese desktop gets Simplified Chinese, everything else gets English — while an existing installation upgraded from an earlier release keeps Chinese. Dates, numbers, and quota window names follow the chosen language with identical precision and business meaning.

Codex work scenarios save combinations of existing providers, extensions, and instructions, with a change preview before restoration. The global shortcut shows and focuses the main window, or hides it to the tray when already focused. Startup can open the provider list or the last visited top-level page, without restoring editing drafts. The app loads each workspace when it is first opened and retains its in-session filters and drafts across navigation. The sidebar remembers its expanded or collapsed state across restarts; it expands on first use. Each change is saved before the layout switches. Unreadable sidebar state offers a reload action without overwriting the record. Malformed preference JSON is backed up before validated defaults are published; unknown or semantically invalid structures are preserved and reported.

Provider switches and configuration draft writes require preview and confirmation, with backup and recovery. Extension operations apply immediately by default; sensitive connection data, deleting definitions with existing installs, and disabling a Claude project-shared Skill require extra confirmation.

In **Extensions → Library**, click a card's name to edit it and use the client checkboxes on the card to toggle deployments. **New local Skill**, **Add MCP**, and **Check updates** sit by the relevant search. Skill editing has separate Files, Version history, and Dependencies tabs and keeps their drafts across tabs. Marketplace results also use cards. A supported MCP registry entry can pre-fill the connection form. Choose the clients to enable when saving, or save the definition to the library first.

**Repair & update** checks local deployments and linked upstream versions across the Skill and MCP library. Review a repair, update, or pending deployment before applying it. If a Skill has no upstream, enter a verified GitHub source and review its pinned commit and file changes before linking it. **Analyze findings** sends issue categories and counts to the selected active provider using its configured default model. The suggested order links to applicable previews and diagnostics. Each write uses the existing extension confirmation and deployment flow.

In **Marketplace**, select Skills or MCP. The marketplace keeps each category's search and reading position. Search skills.sh, inspect a GitHub repository directory, or scan a ZIP or local folder. skills.sh results are paged locally, up to 200 per search. MCP entries come from the official MCP Registry. The library's **Update results** menu opens MCP entries that need attention. The repository scan shows progress, request details, and failures above the results. **Resolve issues** offers applicable retries, repository moves, or narrower scan scopes. Changes to a source are saved after a successful scan. For compatible MCP updates, review the version and endpoint before deployment. Use **Associate registry version** after saving a matching connection for an update that requires manual changes.

**Deploy & diagnose** opens on Deploy, where existing targets show state and enable or disable controls. Each target's menu holds removal and, for Skills, version pinning. First deployments start at the target picker. Add deployment targets opens the picker for extensions with an existing deployment. Diagnostics shows MCP connection checks or Skill dependencies and compatibility. Manage holds version, source, update, export, and deletion controls.

Required confirmations list affected resources, targets, and warnings up front. Single-target plans show the configuration diff and file changes immediately. In plans with multiple targets, open the details for each target as needed. The executor applies matching operations to multiple targets of one extension in an atomic plan. Updates skip Skills pinned to older content. Unpinning shows whether deployment is pending. MCP checks run the current library configuration in the selected target's working directory and honor Codex's explicit directory setting. They use standard initialization and read advertised capability directories without calling tools. Closing the dialog requests cancellation. Completion refreshes the list and saves the result for the target and definition revision. View live status in the native client. Dedicated SSE/WebSocket transports and interactive authorization require native-client verification.

### Session search and saved snippets

Session search reads Codex's native history database, active and archived rollout fragments, and Claude Code's main and subagent transcripts. A logical session keeps all continuation fragments; repeated observations are deduplicated. Readable text, reasoning, tools, agent messages, images, and other structured content share the same search, detail, copy, snippet, and export reader. Encrypted or missing originals remain explicitly identified. Search covers message bodies, titles, summaries, project paths, and session IDs, ignoring case and collapsing whitespace. Opening a result locates the original message; changed or removed messages are reported. Unreadable records and incomplete trailing writes are reported alongside available content.

Open a session to see its first available messages while the full transcript is prepared. Once ready, read it continuously and expand long messages to scroll through their full text in place. The reader loads content near the visible area and releases distant content. Open **Find in conversation** or press Ctrl+F / Cmd+F in the details. Enter and Shift+Enter move between highlighted matches, including matches outside the currently loaded area.

Session metadata and message positions are indexed in the rebuildable `state/sessions/read-index.sqlite3` store. Unchanged sources reuse their index; message pages decode only the selected messages and full content seeks directly to its source record. Search in Sessions and Archived builds one result snapshot. Paging keeps its ordering and total, while Refresh reruns the query against current sources. Consumption keeps source cursors, call observations, deduplicated calls and daily model/session totals in the same index. A changed source updates only affected calls and totals; date ranges read those compact totals. Known older index schemas upgrade transactionally, retaining valid summaries and unrelated current index entries while removing superseded usage caches. Ordinary reads never write native client databases.

Sessions, Archived and Saved snippets share the workspace. In Sessions and Archived, open **More actions** between the client filter and refresh to find **Batch actions** and **Process by date**. Choosing Claude Code adds **Claude session sources**, and choosing Codex adds **Codex session providers**.

**Process by date** previews every unique session across all pages and projects for the selected client and list state. It matches last activity using local start and end dates, including both days; search and tag filters do not constrain this operation. The preview freezes exact identities and lists related subagents, including those outside the dates. Newly matching independent sessions are excluded; changed content or related scope requires a new preview. Execution shows progress and per-session results, with remaining failures available for another preview.

Archived sessions remain readable, searchable and restorable. Codex uses the installed CLI’s native archive/unarchive commands; restoring updates its native last activity time; Claude archive state belongs only to the application’s `state/sessions/archive.sqlite3` and leaves client originals in place. Normal exit waits for the operation; an interrupted process never automatically resumes deletion.

In **Sessions → Codex → More actions → Codex session providers**, preview active, archived and natively registered records, then explicitly unify their provider IDs as Codex's built-in `openai`. Close Codex desktop and CLI first. The preview shows source locations and any registered files outside the session directories; unavailable originals are counted and receive index-only changes. The operation backs up the native index and affected transcripts, then changes only `threads.model_provider` and the leading JSONL or `.jsonl.zst` session metadata. Accounts, connection settings, messages and archive status are preserved; records stay local. The same dialog restores the latest operation and recovers interrupted writes. Later changes to affected records stop restoration and preserve the backup for resolution.

Export Markdown uses the system save dialog and includes the complete readable transcript and source metadata. Save a user or assistant message to keep an independent local snapshot in **Saved snippets**, where it can be searched, read, copied, removed, or opened in its source conversation. Deleting a session does not delete its saved snippets. These snapshots live in `state/sessions/collections.sqlite3` inside the app data directory and are not included in provider exports or cloud backups. A damaged or unexpected collection database is reported and preserved, never silently reset.

Claude sessions belong to local projects across account switches. While the app is running, it preserves complete records, subagents and referenced local attachments in `state/sessions/claude.sqlite3` at startup, every 10 seconds, before confirmed Claude switches or login replacement, and on normal exit. Rewritten logs retain their previous complete versions. Reading, search, copying, export and consumption use this library; missing originals do not remove saved sessions. **Claude session sources** connects other accounts’ configuration folders and displays source problems; disconnecting a folder keeps saved sessions. Data deleted before the app first observed it, or changes made while the app is closed, cannot be guaranteed preserved. Date-range deletion removes selected Claude originals and preserved records through the existing deletion owner, then compacts the preservation database. Codex deletion remains owned by its native CLI.

Resume reconstructs a managed transcript with its available attachments, uses the current account and opens the original project when it still exists. Resuming a Claude subagent opens its parent session. Resume files are tracked for further preservation and removed with the session. Explicit Claude deletion removes reachable originals and saved records and prevents offline copies from being imported again; independent snippets and workflow conversions remain. All Codex deletion uses the local Codex CLI through the same single and batch entry point, including native registration, messages and associated subagents. Files without native registration use that same command; unsupported records are reported without direct file deletion. Confirmation explains that deletion cannot be undone; saved snippets remain. A CLI supporting native deletion is required, and verification reports remaining registration, paginated history or transcripts. This does not rewrite Claude Desktop’s account list or synchronize cloud history.

Claude workflow journals are execution events, separate from conversation transcripts and token receipts. Background discovery automatically saves every JSON event in an application-owned record under `state/sessions/converted`, preserving order, fields, timestamps when present, and the parent conversation. Changed journals refresh the same record; broken or changing journals retain the previous complete copy. Originals stay unchanged. Search, reading, copy, snippets, and export share the conversation reader; resume opens the parent conversation. Deleting a converted copy records that choice so background recovery will not recreate it.

Codex discovery reads both JSONL and Zstandard-compressed `.jsonl.zst` archives. Source changes receive a bounded retry, and outdated or invalid derived index entries rebuild automatically. Codex and Claude source diagnostics stay in runtime logs and relevant read results; they do not publish global notifications. Message offsets refer to decoded records. Bounded reads use the streaming decoder and keep the current message window in memory.

Session and consumption notices share **Acknowledge and close**, with a compact entry to review acknowledged notices. Acknowledgement lasts for the current mounted workspace and applies only to those notices; new problems remain visible. Closing a notice does not change data coverage or usage totals. Workflow events and their converted copies never add usage calls or inflate session coverage counts.

Session search runs automatically after a short typing pause. Open **Session filters** beside the search box to filter by last activity, tags, or pinned status. Choose a project beside the search box or open a search result's project directly. Pins, tags, and local aliases are stored in `state/sessions/organization.sqlite3` inside the app data directory; client transcripts stay unchanged. Open **More actions → Batch actions** to select sessions across pages, pin or unpin them, edit tags, or delete them after confirmation. Filtering and sorting happen before pagination, and page selection counts each session once.

Conversation details paginate messages; saved snippets are searched and paginated on the backend and return previews. Expanding an entry loads its content on demand. Long content uses pages of source text, search opens the content page containing the match, and the outline covers the current message page. Full-message copying reads content only when requested; preview and page copying have separate labels. Hidden session workspaces release content and lists while retaining selection, message and content pages, expansion, reading position, and edit state. Markdown export streams records to the chosen file and preserves an existing destination on failure. Individual session records and collection reads have a 32 MiB resource limit; oversized records produce an explicit error.

### Storage and cache

Successful provider and official quota readings append to `state/usage-history.sqlite3` without age or point-count pruning. Startup imports an existing `usage-history.json` transactionally once and moves the original into `state/repair-backups/`; runtime has one SQLite owner. Saving or deleting a provider does not erase its history. Charts sample at most 720 actual points across the full retained span and disclose the original count and time bounds. Current provider-query and official-account scopes remain separate.

**Settings → Storage and cache** shows application data, configuration recovery backups, archivable history, and browser cache usage. On Windows, resource and code caches are checked at startup and every 5 minutes and reclaimed through the WebView2 disk-cache API above a 64 MiB threshold. Manual clearing is also available. Usage can exceed the threshold between checks. Sign-in state, preferences, and business data are retained.

**Clear session and usage index** shows how much space the app-generated SQLite index and its journals occupy. After confirmation, the app reclaims that space and refreshes the storage totals. The next session or consumption view rebuilds the index from source records and may take longer to load. If a task is using the index, wait for it to finish and retry cleanup.

Runtime memory follows window and workspace visibility. Hidden radar views release answer details and animation previews while retaining question inputs and history navigation. Background probe observations contain progress and notification summaries, with full answers read only by visible detail views. Gateway polling stops while the window is hidden or minimized. Idle extension-source views release rebuildable scan and directory results; searches, paths, drafts, and active import operations remain owned by their existing components, and returning does not trigger an external rescan. On Windows, the main WebView2 uses its Low memory target while hidden or minimized and explicitly restores Normal on display; scripts and background task notifications continue. This is a best-effort engine target, separate from disk-cache cleanup, with no fixed memory-saving guarantee. The tray popup retains its existing five-minute idle destruction and rebuild lifecycle.

History archival previews a cutoff and record count, then saves a complete `.jsonl.gz` archive outside application data. The archive covers this app's configuration-write history only; only after the archive is durable are matching older records reclaimed, and unused database pages are compacted when appropriate. Codex request details and radar probe records are not reclaimed through the storage section (radar record deletion belongs to the radar page). The current UTC billing month and each client's latest configuration recovery record are retained. History changes invalidate the preview, and incomplete reclamation is reported separately while preserving the archive. These histories are archived explicitly, with no default age-based deletion.

Backup cleanup lives in **Settings → Backups → Cleanup**: whole recovery-backup groups (including the paired client-settings snapshots and linked Codex auth backups) are exported as a `.tar.gz` archive outside application data for the chosen date, and local copies are deleted only after the export verifies. Each client's newest backup group is always retained, and cleanup is refused while a configuration transaction is pending.

### Provider diagnostics and repair

Open a saved provider's details and select **Diagnose**. Local checks show findings that need attention first, with passed checks available on demand. Checks cover the endpoint, protocol, authentication configuration, model, environment variables, client configuration, and gateway routing. Environment checks report variable names and their inspection scope without exposing secret values. Use Connection tests for a connectivity check or a real model request, which may consume provider quota. Verify the complete gateway path in the client. Use Repair to preview applying or undoing a repair.

Codex requests read the specialized saved provider file and resolve its default model through the saved upstream mapping. A changed profile or managed account identity invalidates a prepared request. Gateway diagnostics read listener, configured port, client endpoint, and route facts independently, including when a repair plan cannot be generated.

Configuration repair applies only to the currently active saved profile. Review the changes before confirming; profile-owned fields are regenerated through the existing switch executor with backup and recovery. Undo previews are tied to that repair and reject later configuration changes. Persistent backups remain available in **Settings → Backup recovery** after closing the diagnostic window. Inactive profiles, environment overrides, and upstream failures receive guidance without silently switching providers or guessing credentials.

Preview and execution share the same provider write scope, preserving live client preferences, shared fragments, and unowned content. A provider fragment that conflicts with the live shared fragment's ownership declarations is rejected without overwriting shared values.

Generated immutable model catalogs are retained; undo restores configuration and authentication. A repair that only recreates a missing catalog explains this outcome and does not offer an empty undo action.

Startup preparation checks application-owned data automatically and displays the current stage and elapsed time before entering the workspace. Recoverable provider storage is repaired in a staged copy, validated, and activated with the complete original directory retained. A durable recovery record resumes an interrupted directory exchange before an empty store can be created. Healthy data is not rewritten. Runtime file changes use the same native coordinator; normal healthy checks stay silent. Unresolved issues identify the affected files and disable the affected configuration surfaces while diagnostics and other workspaces remain available. Invalid egress policy is retained and blocks policy-managed requests until the user explicitly saves a valid connection setting; it never silently switches to direct mode. Automatic data repair does not edit live Codex or Claude Code configuration, discard ambiguous endpoints, or clear profiles.

Configuration failures report the actual file and cause, including missing fields, expected types, available JSON line and column, or the operating system's read error. Expanded global messages and preparation results retain backend diagnostics alongside localized explanations without repeating them. Referenced credential values are hidden; a script execution timeout remains a usage-query error with its execution budget.

### Request performance

**Monitoring → Request performance** uses official native Codex and Claude Code OpenTelemetry as its sole source. Direct official, third-party and gateway calls use the same client-side export mechanism. Open **Collection settings** to enable or disable exports independently for Codex and Claude Code. The dialog previews configuration changes before applying them through hash checks, backups, and recovery. Exports use OTLP/HTTP JSON over `127.0.0.1:4318`. Restart the affected client after applying; administrator policy or its launch environment can override the user configuration, so received events establish actual coverage. Collection runs while ASB is running, including in the tray; it is not a separate daemon.

Generation and network attempts share the time, client, and model filters while retaining their own denominators. Codex generation observations come from native completion-usage and error stream events. Claude generation observations come from the `claude_code.llm_request` span. Network attempts come from native API and WebSocket logs. Average generation output speed uses output tokens and a positive full-request duration from the same successful observation. Current Codex completion events lack that duration. Native `ttft_ms` and `first_content_ms` describe separate measurements. Success ratios describe known outcomes in the exported native observations, including retry events where applicable.

The sole performance store is `state/request-performance.sqlite3`, with immutable span identities or log-observation fingerprints for replay deduplication. It retains allowlisted performance metadata, including native cost estimates. Raw export batches, prompt and response content, credentials, email, and tool content are discarded. Gateway ledgers own gateway accounting and diagnostics. Session records own consumption statistics. Record times come from native log timestamps, SDK observed timestamps when the event timestamp is unset, or span end times. The backend reads both measurement scopes in one snapshot and orders records by native time. Model and request pages present 20 groups and 25 records from that snapshot. Visible reports refresh every 30 seconds and keep the last matching report on error. Closing or hiding a view stops report polling.

One report presents the overview, model comparison, and recent requests. The operation and model cards show measured values. Hover over a value for percentile tails and sample coverage. Histograms count reported duration and first-token latency by interval and observation scope. Doughnut charts show failure categories. The model and request lists have independent pagination. Open a request by mouse or keyboard for its recorded time and native details. The source summary counts generation and network observations before model filtering.

Cache hit rate is cache-read tokens divided by complete input tokens across qualifying successful observations, weighted by tokens. Token categories retain individual sample counts. Cache is a subset of input and reasoning is a subset of output. Known outcomes supply the denominator for success. Each operation and model group uses exact individual-sample percentiles.

### Quota cache and degradation radar

**Monitoring → Codex quota** shows public reset signals followed by the official account's current quota windows, latest observed reset, and quota trends. Source 2 shows the upstream update time, last fetch, cache state, and forecasts for 24 and 48 hours. Each panel has its own refresh action.

Changed Codex logs are read through a bounded byte prefix, with full old-prefix and post-read verification. Claude consumption reads the preservation store's committed generations and their appended bytes without waiting for original-file capture or hashing preserved history again. The preservation owner still verifies originals. Normal appends do not abort consumption or discard a session; the next refresh catches up. Replacement, truncation, or rewritten records remain explicit. Sessions with no verifiable usage do not appear as measured zero consumption.

**Monitoring → Consumption** shows five cumulative metrics, including the longest recorded session span, a 52-week activity heatmap, daily model trends, and a model breakdown. The activity view can show daily, weekly, or cumulative token use. Reads follow the visible tab. Consumption first displays the last saved summary with its original timestamp, then starts or joins one backend refresh task. All four calendar ranges share one result; changing ranges makes no request. Unchanged sources do not decode historical calls again. Refreshing keeps existing charts visible and shows the current phase, elapsed time, completed sources, and actual bytes or calls processed through a ring and progress bar. Percentages describe the current measured operation; unknown totals use an indeterminate animation, with reduced-motion support. Failed refreshes retain the previous result, show the error, and retry after 30 seconds while visible. Hiding a tab or window stops observation and new reads; an active task finishes and saves its verified result. First-time indexing and changed Codex prefix verification still have full-read costs. Token ranges follow actual call dates in the local calendar; a timezone change reprojects saved calls without parsing original logs. Codex response receipts and Claude vendor message usage own consumption; copied receipts, continuation replays and compaction checkpoints count once. Context-window estimates and inherited cumulative counters never become consumption. Undated calls appear only in All; sessions without verifiable usage contribute no measured tokens. Partial-source diagnostics remain available on the consumption page and in runtime logs. Runtime logs reuse previously parsed records, show up to the latest 500 matches in 20-entry pages, and keep the same snapshot until refreshed. Configuration read failures retain their error code and an allowlisted store-relative location; absolute paths, configuration contents, and credential values are excluded.

**Monitoring → Service status** shows OpenAI's overall status and official product groups. Switch between 90-day periods to see daily status and published uptime. Expand a group to inspect its components. **View history** opens recent incident updates and links to the full official history. Each panel keeps its last successful reading and timestamp if a refresh fails.

**Monitoring → Resources** shows CPU, resident memory, and process counts for Agent Switchboard, Codex, and Claude Code. Each metric has one segmented ring. The full circle represents all CPU capacity, physical memory, or the current system process count. Three colors identify the apps. Gray shows other usage and a lighter shade marks idle CPU or available memory. Select an app under Process details to see CPU and memory readings, with 50 processes per page. Native collectors on Windows, macOS, and Linux assign each task to one verified owner. A probe launched by Switchboard belongs to its coding engine. An interactive terminal opened to resume a session and ordinary commands run there are excluded. If an engine exits, new children of a previously attributed worker can still be counted while its identity and parent chain can be verified. On Windows, the x64 and ARM64 WinGet Codex executables are recognized through their installation.

CPU is normalized to the machine’s online logical processors. The first sample after opening or returning to the view establishes a baseline. The sample retains the number of processes awaiting a CPU reading and any coverage issues. Memory and process counts remain available independently. Windows sums private working sets, matching Task Manager’s Memory column and excluding shared pages. The collector verifies the process creation time before and after the memory snapshot. macOS and Linux totals include shared pages. Linux uses approximate RSS and omits exited processes, including zombies. Windows associates WebView2 processes through the application’s environment. Other platforms report partial interface-process coverage. Browsers, desktop and editor shells, and entire WSL, container, or remote environments are outside the totals. Browser development counts only the native backend.

The view refreshes quietly about every two seconds while visible. Failures retain the last reading, timestamp, and diagnostic. If the window visibility subscription or initial query fails, the page shows the cause and offers **Retry**. It also retries automatically while the document is visible. Hiding the view preserves expanded details and their scroll position. Memory charts use a shared scale that only grows during each visible visit. Sample times include seconds. Resource history is never stored.

Engine discovery verifies the running image against native launchers, desktop download locations, Claude's version directory, or the owning npm/editor package manifest and entry layout. Editor extensions can live in custom directories, and desktop engines need not appear in Switchboard's PATH. Helpers inherit a verified engine's task ancestry; a `codex-` prefix or a generic version number alone never establishes ownership. Windows joins native WTS user identities with the process topology before reading candidates; macOS enumerates the current effective user, and Linux reads the effective UID from `/proc` status. Confirmed foreign users are excluded. Unverified-user candidates disclose an enumeration limit rather than a client-specific access error; unavailable metrics remain unknown.

Provider rows keep the model on a fixed primary line and show every returned usage window below it. Balances, reset countdowns, validity, last-update time, and refresh are visible without opening the detailed table. The tray reads the same cache, shows up to two readings that fit, and marks additional readings with `+N`. Failed refreshes retain the last reading with an explicit stale label; opening either view does not trigger a network query.

Usage scripts return one reading or an array. Numeric fields are `remaining`, `used`, `total`, with `unit` (`%` for percentage readings); optional metadata is `planName`, `resetsAt` (RFC 3339 with timezone), `isValid`, `invalidMessage` (only when invalid), and `extra` (plain text). Missing numbers remain unknown. Native CC Switch import templates preserve declared reset times and percentage units; stored custom scripts are never silently rewritten.

Provider reads, saves, backups, and repair validate the same serializable query fields for both clients without executing JavaScript. Use the query test or an actual refresh to check script syntax, initialization, and execution. Script failures retain the provider configuration and previous readings; execution timeouts report the query's time limit and do not mark configuration files as corrupt.

Both query modes share HTTP validation and business normalization. Extraction returns facts; the backend produces one `availability` state per reading: `available`, `exhausted`, `unavailable` (with an optional message), or `unknown`. Zero and negative balances, consumed quotas, and explicitly unavailable plans are successful readings that replace stale balances and clear refresh errors. Missing values stay unknown. Authentication, HTTP, script execution, and malformed-data errors remain query failures. No provider names, endpoints, or error strings select a different business path, and configured extractors are always honored. Cached readings use only the normalized contract; disposable caches with the previous shape are rebuilt by the next query.

Usage details default to collapsed. The current strict preferences contract stores explicit expansions in `expandedUsageIds`; the former collapsed-id field is rejected, without compatibility reads or automatic preference rewriting. An existing preferences file in the old shape requires the application's explicit preference repair action. Disposable usage caches in an invalid shape are rebuilt by the next configured or manual query.

Provider balances and Codex official quotas refresh in the background at the interval set for each profile, including while on another page or hidden in the tray. Lists and the tray share the cache; opening a page does not trigger another query. Set the interval to `0` for manual queries only.

In **Monitoring → Degradation radar**, batch-test the active Codex configuration with built-in or custom questions:

- **Results:** Integer questions grade successfully completed final nonnegative integer answers. Failed, timed-out, cancelled, and interrupted runs remain unjudged. Changes to configuration or the effective route during a probe terminate the current call.
- **Time limits and progress:** The built-in counting, round-trip and seating questions each allow 3 minutes per run; the pelican HTML animation allows 15 minutes. Custom questions, including ones reused from history, allow 5 minutes for integers, 10 minutes for SVG and 15 minutes for HTML. These are waiting limits, not predicted completion times. The question shows its limit before starting; the backend also owns the allowed number of runs. Above the reference visual, a live panel shows the actual run's countdown, elapsed time, stage and completed-run count; history uses the same live progress. Preparation has an explicit stage and no countdown until the call starts. Refreshing reconnects to the backend's running clock; duplicate starts cannot reset it. A new call starts only after the preceding result is saved. Hidden pages stop polling and resync on return; failed reads mark the last reading and offer a read-only retry. Collection, saving and cancellation show elapsed time while the backend finishes. Countdown zero never declares success; progress measures completed runs rather than guessing how much content the model has generated. The current view follows the active batch even if the system clock changes. Timeout diagnostics show the applicable limit.
- **Pelican animation:** The single built-in pelican question (first in the catalog, the radar's default selection, capped to a single run) uses the HTML/SVG 2D animation prompt from the [Linux.do community experiment](https://linux.do/t/topic/2702004), with a visible requirement to return complete HTML in the final answer rather than a file path. The radar and history display the document with its inline styles and animation scripts in an isolated preview; external dependencies are blocked. Below the question, a built-in reference visual — a hand-made complete HTML animation — demonstrates one possible output; it is not a grading baseline and shares the same isolated preview pipeline as probe results. Original answers use the local history cache and remain available after refresh or restart without another model call. Assess the animation by observation; it receives no automatic pass/fail verdict. Custom questions can select SVG or HTML output. Tool-assisted community results use different generation conditions and are not controlled comparisons.
- **Consumption:** Probes make real provider calls and consume quota; their usage is included in statistics. Reasoning tokens and consumption come from that CLI session. Missing data stays unknown, and partial totals disclose their coverage. Results are reference signals and cannot establish the actual model's identity.
- **History:** Questions, expected answers, results, CLI versions, and configuration snapshots are stored locally without credentials. They remain available after refresh or restart. Profile renames and deletions do not rewrite history. An abrupt exit retains completed results and marks the batch interrupted; restarting does not resume it automatically.
- **History actions:** Filter by time, profile, or status, browse pages and details, and rerun a stored question with its answer format, expected answer and repetition count. Reruns make new calls; deletion affects radar records only. Failed result saves show the cause and block new probes and normal exit until saving succeeds.

### Sub-agent models and protocol gateway

Provider editing has Connection, Models & routing, and Runtime parameters sections sharing one draft and save action. Configure a new provider's connection, model catalog, main model and purpose destinations before its first save. A stable in-memory UUID lets new profiles explicitly target themselves without creating a placeholder file. Claude preserves automatic, primary-connection and fixed-provider routing, including Fable inheritance and 1M flags. Ordinary creation and inactive edits save directly; changes affecting an active plan use one combined preview and confirmation in the existing recoverable transaction. Saving never activates the edited profile.

The **Local gateway** workspace contains Gateway runtime and Request monitoring. Monitoring shows a latency histogram and rings for upstream protocols and request outcomes. Client selection in the topology filters the request records, which can be paged and expanded in place to inspect protocol conversion and the route revision.

Open **Models & routing** from the provider list to view or edit the provider's model destinations. The editor header scrolls with the form, and Save and Cancel stay grouped at the lower right. Reopening the same profile preserves its draft. External file changes require an explicit reload.

Cancelling a preview or leaving its workspace revokes the unconfirmed plan. Cancellation failures remain visible and can be retried; confirmed transactions continue to completion. Applying a route refreshes the actual configuration and gateway status immediately.

A Codex default sub-agent model can target a model in another saved profile that is not account-bound. Requests use that target's authentication, protocol, model mapping, and runtime parameters, and usage belongs to the target. Invalid references fail explicitly, with no fallback to the main model. Referenced profiles and models cannot be deleted. Editing a target also previews and updates any affected active model catalog.

Claude explicit targets own the upstream connection, authentication, model, connection overrides and model preferences. Client-generated behavior such as output styles and system prompts continues to follow the active primary plan; routing cannot regenerate that content after the client has constructed the request. Target updates participate in dependency previews and recovery. Legacy tier fields are converted once during configuration repair; current runtime readers accept only the purpose-route contract. Configuration backup snapshots use version 8, with an explicit offline conversion for the known version 7 format before strict validation.

Protocol translation, explicit purpose routing and Codex model-name mappings use a gateway listening only on `127.0.0.1`. Client entry changes to this local gateway are distinct from upstream destination changes, and both are shown in the preview. Keep the app running while using those routes. Explicit targets use only that provider's configured endpoints and never join the primary provider's cross-provider failover queue.

Codex and Claude Code are the supported clients. Names such as xAI (Grok) refer to upstream model services. Saving a provider used by an active failover route previews and applies its request settings together, while keeping the primary provider selected; failures roll back through the existing save transaction.

| Client | Native upstream | Translated upstreams |
| --- | --- | --- |
| Codex (Responses) | Responses | Chat Completions, Anthropic Messages |
| Claude Code (Anthropic Messages) | Anthropic Messages | Chat Completions, Responses, Gemini |

Translation has explicit limits: fields and tools that cannot be represented losslessly fail, while some metadata affecting only metering or caching is dropped after validation. Cross-protocol Codex requests require `store=false`, with continuation context filled from local history; switching profiles or keys invalidates old encrypted continuations. Codex WebSocket connections terminate at the gateway and use HTTP/SSE upstream. Sub-agent routes support `/responses/compact` and V2 Responses compaction according to the target's capabilities; other auxiliary operations reject cross-provider model references. Claude failover follows only the policy explicitly configured in the local `claude-failover.json`.

HTTP tool-call history requires an explicit client session ID and keeps response IDs separate between sessions. Requests without a session ID must include the complete tool-call context. HTTP and WebSocket share native Responses tool-name and argument restoration.

For translated Chat requests, empty assistant turns are omitted and user messages separated by those turns are joined. Reasoning-only turns fail explicitly rather than losing their reasoning. Anthropic translation rejects root-level `anyOf`, `oneOf` or `allOf` tool schemas with the tool name; nested unions remain intact. Both clients share one Moonshot Chat schema rewrite that also covers Codex WebSocket and compaction requests while preserving existing constraints.

Configured Chat reasoning declares its thinking toggle, required `separateOutput` and effort parameter independently. `separateOutput=true` requests `reasoning_split=true` even without per-request effort; disabling thinking still requires a supported toggle or effort parameter. The old `thinkingParameter=reasoningSplit` value and configurations missing the new field are rejected without automatic conversion. Native MiniMax Chat endpoints require structured separate reasoning output. Native Azure and Bedrock Chat endpoints use `max_completion_tokens`, preserving the output budget and rejecting conflicting limits. DeepSeek thinking tool history must retain original reasoning; missing traces are never fabricated. JSON and streaming round trips distinguish an absent reasoning field from an original empty one. Encrypted continuations accept only v4 with source provenance; older continuations fail explicitly.

**Claude gateway billing.** Request metadata and daily spend are recorded in `claude-request-ledger.sqlite3` in the application data directory. The first open imports existing records and cumulative spend while preserving the original JSON file. Budget checks read spend for the corresponding provider.

## Data storage and scope

Configuration, caches, sessions, probe history, and diagnostics are stored locally by default. The app manages Codex and Claude Code only, with no outbound ASB analytics telemetry, application account system, automatic cloud sync, public proxy, or implicit provider switching. Optional native client OpenTelemetry performance exports are received and stored locally as described above. Network features such as model requests, quota queries, and extension downloads contact their respective services. Optional cloud backups require user setup and upload confirmation.

| Method | What it saves and restores |
| --- | --- |
| Local file backups | File backups created by configuration writes, for restoring the corresponding changes from backup records |
| Provider SQL export | Complete configuration of all provider profiles, for import within the app on another device; files may contain authentication details and should be handled as credentials |
| Encrypted cloud backup | Provider profiles, client settings, and switch records from the application's configuration store; excludes local sessions, radar history, and local file backups |

Third-party Codex profiles use format version 2. Application startup upgrades local version 1 profiles through configuration repair and retains the original directory and switch values. SQL import and cloud restore require version 2 for third-party Codex profiles.

Open **Settings → Backups → Encrypted cloud backup** and follow the in-app guide to configure your own Supabase project, Publishable key, and project Auth user. A separate backup password encrypts the backup on this device before upload. Each upload replaces that account's existing cloud backup. Login and backup passwords are not persisted; restoration requires the original backup password.

Cloud restoration replaces the application's provider profiles, client settings, and switch records. It does not directly change the active Codex / Claude Code configuration or delete local file backups. Activating a restored profile still requires a preview and confirmed switch.

## Development and builds

### Prerequisites

Use the Node.js version pinned in [.node-version](.node-version), npm, and Rust. See the [Tauri platform prerequisites](https://v2.tauri.app/start/prerequisites/) for system dependencies, with the following project-specific toolchain and installer requirements.

| Platform | Project requirements |
| --- | --- |
| Windows x64 | `stable-x86_64-pc-windows-gnu`; MinGW-w64 GCC and binutils, with `gcc` and `windres` on `PATH`; WebView2 Runtime |
| macOS | Rust `stable`, Xcode Command Line Tools; 7-Zip for the packaging environment (CI uses `p7zip`) |
| Linux | Rust `stable`; WebKitGTK 4.1, build tools, and development libraries; see the Ubuntu command below |

On Windows, install `mingw-w64-x86_64-gcc` and `mingw-w64-x86_64-binutils` through MSYS2 and add its `mingw64/bin` to `PATH`. Building the custom installer also requires PowerShell 7 (`pwsh`), MSBuild, and the .NET Framework 4.8.1 targeting pack with WPF reference assemblies.

The repository's `rust-toolchain.toml` pins Windows GNU. **On macOS/Linux, override it with the host toolchain in each development or packaging shell**, as CI does:

```bash
rustup toolchain install stable
export RUSTUP_TOOLCHAIN=stable
```

Ubuntu system dependencies used by CI:

```bash
sudo apt-get update
sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev librsvg2-dev
```

### Run locally

Install dependencies and start desktop development from the repository root:

```bash
npm ci
npm run dev:desktop
```

| Command | Purpose |
| --- | --- |
| `npm run dev:desktop` | Desktop app and local backend; Rust development output goes to `target-dev/` |
| `npm run dev` | Browser development with the same local backend; frontend at `http://127.0.0.1:1420` |
| `npm run dev:frontend` | Vite only; running it alone does not provide the full local business functionality |
| `npm run build` | TypeScript checking and a production frontend build in `dist/` |
| `npm run typecheck` | TypeScript checking only |
| `npm run ci` | Shared local/remote gate: notes, frontend tests, locked Rust workspace tests, frontend build; logs in `.tmp/ci-*/`. The gate self-provisions the Node pinned in `.node-version` (checksum-verified, health-checked every run, installed under `.tmp/node/`); set `NODE_DIST_MIRROR` to redirect the download source |

Development uses the real local backend. Use isolated directories when verifying configuration writes, and follow [AGENTS.md](AGENTS.md) before running checks. After `npm ci`, explicitly run `npm run ci` to rehearse the same source checks as GitHub and CNB — any Node on `PATH` can launch it, and the gate itself establishes the pinned toolchain. Tests receive isolated client/application paths; opt-in live-provider tests remain ignored. Installer builds still run on their native operating systems.

### Build installers

Run on the corresponding target operating system:

| Platform / installation scope | Command |
| --- | --- |
| Windows, current user, selectable directory | `npm run tauri:build:windows` |
| Windows, all users, Program Files | `npm run tauri:build:windows:msi` |
| macOS | `npm run tauri:build:macos` |
| Linux | `npm run tauri:build:linux` |

The two Windows commands wrap NSIS or MSI engines in a custom `.exe` installer under `target/release/bundle/installer/`. macOS and Linux packages are in format-specific directories under `target/release/bundle/`. Setting `CARGO_TARGET_DIR` changes the output root accordingly.

The Windows workflow also builds MSIX. Running `npm run msix:package` locally requires the Windows SDK; for a standalone SDK, set the standard `WindowsSdkVerBinPath` environment variable to the version directory containing `x64/MakeAppx.exe`.

The workspace version in [Cargo.toml](Cargo.toml) owns the application version. See [package.json](package.json) for all scripts and the [packaging workflow](.github/workflows/package.yml) for the platform matrix and release steps. Local builds do not automatically publish a release.

Every release heading in [CHANGELOG.md](CHANGELOG.md) includes its publication date as `YYYY-MM-DD`. GitHub release notes and in-app update notes derive the displayed date from that heading; missing or invalid dates block release-note generation. All Rust workspace package versions in `Cargo.lock` must match the workspace version and tag before publishing.

Update urgency is publisher-authored in [release/update-advisories.json](release/update-advisories.json) and carried into `latest.json` as `asb_advisories`. Each cumulative record marks `severity` (`important` or `urgent`), the affected range `[affected_from, fixed_in)` with canonical stable SemVer strings (`X.Y.Z`), and short `reason_zh`/`reason_en` sentences. Malformed records block publishing. When the manifest supplies the advisory array, the client shows the level beside the offered version. A matching urgent record takes precedence over an important record, and an update with no matching record is routine. Affected installations still receive the advisory when a later candidate includes the fix. Records can be removed once no affected installation can update directly.

### Local build caches and verification data

Development and test builds use smaller debug information and disable incremental compilation to slow growth in `target/` and `target-dev/`; the release profile is unchanged. Set `CARGO_PROFILE_DEV_DEBUG=full` for a single build when variable-level debugging is needed. Small Rust edits may take longer to rebuild without incremental compilation.

On Windows, `npm run prune:local` previews cache sizes and eligible stale directories. Close related verification windows and build processes, review the list, then run `npm run prune:local -- -Apply` to remove them. By default, known verification browser profiles have a three-day protection window and a roughly 0.5 GiB budget; Rust development directories and release intermediates share an 8 GiB budget and a one-day protection window. Eligible groups are removed oldest first; recent groups retained above budget are reported. Cleanup runs only when explicitly invoked, so build-time peak usage has no hard cap. Screenshots, verification scripts, release executables, and installers are excluded.

## Project documentation

| Document | Contents |
| --- | --- |
| [README.md](README.md) / [简体中文](README.zh-CN.md) | Current product capabilities, usage, and development entry points |
| [DESIGN.md](DESIGN.md) | Visual, interaction, layout, and accessibility contracts |
| [CHANGELOG.md](CHANGELOG.md) | Version change history |
| [AGENTS.md](AGENTS.md) | Contribution rules, change scope, and verification constraints |

## License

Source code and documentation written for Agent Switchboard in this repository are released under the [MIT License](LICENSE). Third-party dependencies and data remain under their respective licenses; this license grants no rights to third-party trademarks.

The bundled model metadata comes from models.dev under its [MIT License](public/licenses/models.dev.txt).

The bundled WenQuanYi Zen Hei font ships with its [license, corresponding source, and conversion instructions](src-tauri/vendor/wqy-zenhei/NOTICE.md).

`Codex`, `Claude Code`, and related trademarks belong to their respective owners. Agent Switchboard is not affiliated with, endorsed by, or connected to OpenAI or Anthropic.

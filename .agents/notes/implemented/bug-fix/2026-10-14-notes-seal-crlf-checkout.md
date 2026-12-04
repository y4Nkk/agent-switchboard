# Agent Note: 归档笔记封印要求 LF 检出（.gitattributes 持有行尾契约）

Status: implemented

## Problem

远程 CI 的 Windows 任务在「共用源码门禁」失败：`verify-archived-agent-notes` 报三个归档笔记 seal mismatch，而同一提交在 macOS、Linux 与本机（工作树全为 LF）全部通过。根因：封印哈希（`archive-agent-note.ts` 与 `verify-archived-agent-notes.ts` 的 `sealOf`）对**原始字节**计算，封印语义是"字节冻结"；GitHub Windows runner 检出时按 `autocrlf` 把笔记写成 CRLF，字节必然与封印不符。本地无法发现，因为本机工作树恰好是 LF；在全新克隆（CRLF 检出）中完整复现。

## Decision

行尾契约由 `.agents/notes/.gitattributes` 持有。活跃笔记和 `manifest.json` 使用 LF。归档 Markdown 使用 `-text !eol`，让 Git 在暂存和检出时都保留封印对应的字节。封印校验使用原始字节，清单条目只增不改。

## Alternatives considered

- `sealOf` 改为行尾归一化哈希：最强理由是对任何检出形态都稳健。否决：封印含义从"字节冻结"弱化为"规范化内容冻结"，且需要重写全部既有 seal，直接触发 `verify-archived` 对 HEAD 基线的 append-only 检查，要么加豁免要么重立基线，都是为绕过自己引入的特例。
- 只在 runner 上设置 `autocrlf=false`：修的是这一台机器的环境而不是仓库契约，任何新克隆（Windows 默认 `autocrlf=true`）都会再次踩中；否决。

## Consequences

- 活跃笔记在各平台检出为 LF。归档文件可以保留封存时的行尾，逐字节校验以清单里的哈希为准。
- 已有归档工作树如果曾发生行尾转换，需要从包含正确封存字节的版本重新检出。

## Testing

- 在全新克隆（CRLF 检出）中复现了远程失败（三个 seal mismatch，notes 步骤 exit 1）。
- 加入 `.gitattributes` 后重新克隆：检出为 LF，`npm run ci` 完整门禁（notes → 前端测试 → Rust 测试 → 前端构建）在 Windows 上通过。
- `npm run verify-notes` 通过。
- v0.3.41 源码门禁发现新增归档在暂存时被转为 LF，恢复该文件已封存的原始字节，并检查暂存区所有归档文件的 SHA-256 与清单一致。

# Claude Code Buddy Reroll

Reroll 你的 Claude Code `/buddy` 寵物到 Legendary ★★★★★。

支援兩種方法，各有不同的持久化特性：

| | **Method A** (userID swap) | **Method B** (salt patch) |
|--|--|--|
| 改動對象 | `~/.claude.json` | Claude binary |
| Token 刷新後 | ⚠️ 需 scheduled task | ✅ 不受影響 |
| Claude 更新後 | ✅ 不受影響 | ⚠️ 需重新 patch（一行指令）|
| 日常維護 | 幾乎零（有 scheduled task）| 每次更新後一行 |
| 推薦對象 | 不想碰 binary 的用戶 | 想要最少干擾的用戶 |

## Prerequisites

- [Bun](https://bun.sh) — required for core reroll algorithm (`bun --version`)
  - Method B only: `buddy-patch.js` and persistence scripts are also Node.js-compatible (`node buddy-patch.js`)
- Claude Code 已安裝並登入

## Quick Start

```bash
cd <repo-path>

# 新用戶：互動設定精靈（選方法、選寵物、設定個性、設定持久化）
bun buddy-init.js

# 或手動流程：
bun buddy-verify.js           # 確認目前 buddy
bun buddy-search.js           # 搜索 Legendary 候選
bun buddy-apply.js <userID>   # Method A
bun buddy-patch.js <salt>     # Method B
```

## Scripts

| Script | 用途 |
|--------|------|
| `buddy-init.js` | 互動式設定精靈（新用戶從這裡開始）|
| `buddy-search.js` | 搜索 Legendary 候選 |
| `buddy-verify.js` | 驗證算法 + 顯示目前 buddy |
| `buddy-apply.js` | Method A：套用 userID |
| `buddy-patch.js` | Method B：Patch binary salt |
| `buddy-refresh.js` | Method A：手動刷新 token + 移除 oauthAccount |
| `buddy-persist.js` | Method A/B：管理持久化（Startup bat / SessionStart hook）|
| `buddy-check-version.js` | Method B：SessionStart hook 腳本，偵測 binary 更新 |
| `buddy-localize.js` | 將 buddy.config.json 的 personality 套用至 companion（每次換 buddy 後執行）|

## Config File

`buddy.config.json`（自動由 `buddy-init.js` 產生，已加入 `.gitignore`）：

```json
{
  "method": "A",
  "userID": "<chosen-userID>",
  "salt": "",
  "accountUuid": "<your-accountUuid>",
  "personality": "...",
  "searchDefaults": { "species": null, "hat": null, "shiny": false, "minStats": null }
}
```

## Method A — Persistence (Scheduled Task)

Method A 在 Claude 刷新 OAuth token 時，`oauthAccount` 會被寫回 `.claude.json`，導致 buddy 變回原本的物種。

解法：安裝 Windows scheduled task，每次登入時自動修復：

```bash
bun buddy-persist.js --install   # 安裝
bun buddy-persist.js --status    # 確認
bun buddy-persist.js --remove    # 移除
```

任務會在每次 Windows 登入時：
1. 從 `.credentials.json` 讀取最新 token
2. 更新 `CLAUDE_CODE_OAUTH_TOKEN` 環境變數
3. 移除 `oauthAccount`（如果偷溜回來）
4. 還原 `userID` 和 companion personality

## Method B — After Claude Update

Method B 的 salt patch 在 Claude Code 更新時會被覆蓋（binary 被替換）。

更新後只需一行：
```bash
bun buddy-patch.js   # 自動從 buddy.config.json 讀取已儲存的 salt
```

或安裝自動偵測，每次 Claude Code 啟動時自動檢查是否需要重新 patch：

```bash
bun buddy-persist.js --install   # 安裝 SessionStart hook + /buddy-repatch skill
```

安裝後若 binary 更新，Claude Code 啟動時會顯示警告，輸入 `/buddy-repatch` 即可修復。

> **Note**: If you move the repo after installing persistence, re-run `bun buddy-persist.js --install` to update hook and skill paths.

## Search Options

```bash
bun buddy-search.js                          # 預設：15 個 Legendary
bun buddy-search.js --species dragon         # 指定物種
bun buddy-search.js --hat crown --count 10  # 指定帽子
bun buddy-search.js --shiny --count 3       # 只找 Shiny
bun buddy-search.js --min-stats 60          # 所有屬性 ≥ 60
bun buddy-search.js --mode salt --uuid <id> # Method B: 搜索 salt
```

## Localization（個性在地化）

每次更換 buddy（執行 `buddy-patch.js` 或 `buddy-apply.js`），companion 區塊會被清除。Claude Code 重啟後自動孵化時，會根據物種和屬性**生成英文個性描述**。

`buddy-localize.js` 讀取孵化後的英文個性，交由 **Claude** 改寫為繁體中文，保留原本的角色特色與語氣。

```bash
# 1. 更換 buddy 後重啟 Claude Code
# 2. 輸入 /buddy（等待孵化）
# 3. 在地化個性（Claude 翻譯，保留角色特色）
bun buddy-localize.js
# 4. 再次重啟 Claude Code
```

在地化結果同時儲存至 `buddy.config.json` 的 `personality` 欄位（供 Method A 恢復使用）。

> **記住**：每次換 buddy → restart → `/buddy` → `buddy-localize.js` → restart

---

## How It Works

Claude Code buddy 用確定性算法：

```
seed = Bun.hash(userId + salt) → Mulberry32 PRNG → species, rarity, stats...
```

- **userId 來源**：`oauthAccount.accountUuid` → `userID` → `"anon"`
- **salt**：硬編碼在 binary 中（如 `friend-2026-401`，15 字元）

**Method A**：`CLAUDE_CODE_OAUTH_TOKEN` 環境變數登入不寫入 `accountUuid`，讓 buddy 改用可控的 `userID`

**Method B**：直接修改 binary 中的 salt，讓原本的 `accountUuid + 新 salt` 產生 Legendary

## Claude Code Prompts

完整的使用提示詞和進階搜索見 [PROMPT.md](./PROMPT.md)。

## Restore

```bash
# Method A
bun buddy-apply.js --restore
bun buddy-persist.js --remove
# PowerShell: [Environment]::SetEnvironmentVariable('CLAUDE_CODE_OAUTH_TOKEN', $null, 'User')

# Method B
bun buddy-patch.js --restore
```

## Credits

- 原理：[linux.do 討論](https://linux.do/t/topic/1873901)
- Buddy 逆向：[VdustR/cc-skill-buddy-reroll](https://github.com/VdustR/cc-skill-buddy-reroll)

## License

MIT

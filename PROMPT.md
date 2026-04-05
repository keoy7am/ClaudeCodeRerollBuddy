# Claude Code Buddy Reroll — Prompts

---

## ⚡ New User Setup (新環境快速設定)

第一次使用時，貼入 Claude Code：

```
我要在這台電腦上設定 Claude Code buddy reroll。

工具位置：<這個 repo 的路徑，例如 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy>

請依序執行：
1. `bun buddy-verify.js` — 確認算法正確性，顯示目前 buddy
2. `bun buddy-init.js` — 互動式設定精靈（選方法、選寵物、設定個性）
3. 確認持久化已設定：`bun buddy-persist.js --install` 再 `--status`
4. 告訴我接下來的手動步驟（包含重啟 Claude Code 後執行 buddy-localize.js 在地化個性）
```

---

## Quick Reroll (已設定環境)

```
我要 reroll Claude Code buddy 到 Legendary。

工具位置：A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy
請依序執行：

1. `bun buddy-verify.js` — 確認目前狀態
2. `bun buddy-search.js --count 15` — 搜索候選
3. 讓我挑選後，套用對應方法：
   - Method A: `bun buddy-apply.js <userID>`
   - Method B: `bun buddy-patch.js <salt>`（需在 Claude Code 外執行）
4. 更新 buddy.config.json 中的設定
5. 重啟 Claude Code → 輸入 /buddy（等待孵化）→ `bun buddy-localize.js` → 再次重啟
```

---

## Personality Localization (個性在地化)

每次更換 buddy 並重啟 Claude Code 後，companion 會以英文個性孵化。執行以下指令讓 Claude 自動翻譯：

```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-localize.js
（讀取孵化後的英文個性，透過 Claude CLI 改寫為繁體中文，保留角色特色）
執行後再次重啟 Claude Code。
```

若想手動調整已在地化的個性，直接編輯 `buddy.config.json` 的 `personality` 欄位後重新執行 `buddy-localize.js`（此時 Claude 會以 config 中的版本為基礎再潤飾）。

---

## Advanced Search (進階搜索)

### 指定物種
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-search.js --species dragon --count 10
找 10 隻 Legendary 龍。
```

### 找 Shiny（稀有，約 0.01%）
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-search.js --shiny --count 3 --max 50000000
搜索 Shiny Legendary，最多跑 5000 萬次迭代。
```

### 組合條件
```
bun buddy-search.js --species dragon --hat crown --count 5 --max 50000000
```

### Method B Salt 搜索（需要 accountUuid）
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
先從 ~/.claude.json 讀取 oauthAccount.accountUuid
再用: bun buddy-search.js --mode salt --uuid <accountUuid> --count 10
```

---

## Persistence Check & Fix

### Method A — Token 過期修復
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-refresh.js
重新整理 token 並移除 oauthAccount（如果偷溜回來的話）。
```

### Method A — Scheduled Task 設定
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-persist.js --install
設定 Windows 登入時自動執行的排程任務。
```

### Method B — Persistence（SessionStart Hook）
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-persist.js --install
安裝 SessionStart hook + /buddy-repatch skill。
每次 Claude Code 啟動時自動偵測 binary 是否更新，若 salt 被重置則顯示警告。
```

### Method B — Claude 更新後重新 Patch
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行（需在 Claude Code 外部）：
bun buddy-patch.js
（會自動從 buddy.config.json 讀取已儲存的 salt）
或在 Claude Code 內輸入 /buddy-repatch（若已安裝 SessionStart hook）
```

---

## Restore (還原)

### Method A 還原
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-apply.js --restore
然後：
1. 移除 scheduled task: bun buddy-persist.js --remove
2. 清除 env var: 在 PowerShell 執行 [Environment]::SetEnvironmentVariable('CLAUDE_CODE_OAUTH_TOKEN', $null, 'User')
3. 重新啟動 Claude Code（會自動 OAuth 登入並還原 accountUuid）
```

### Method B 還原
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-patch.js --restore
```

---

## Reference (參考資料)

### 物種清單（18種）

| Emoji | Species | | Emoji | Species |
|-------|---------|--|-------|---------|
| 🦆 | duck | | 👻 | ghost |
| 🪿 | goose | | 🦎 | axolotl |
| 🫧 | blob | | 🦫 | capybara |
| 🐱 | cat | | 🌵 | cactus |
| 🐉 | dragon | | 🤖 | robot |
| 🐙 | octopus | | 🐰 | rabbit |
| 🦉 | owl | | 🍄 | mushroom |
| 🐧 | penguin | | 🐖 | chonk |
| 🐢 | turtle | | 🐌 | snail |

### 帽子清單（8種）

| Hat | 備註 |
|-----|------|
| none | Common 固定無帽 |
| crown 👑 | 皇冠 |
| tophat 🎩 | 禮帽 |
| propeller 🧢 | 螺旋槳帽 |
| halo 😇 | 光環 |
| wizard 🧙 | 巫師帽 |
| beanie 🧶 | 毛帽 |
| tinyduck 🦆 | 頭頂小鴨（最可愛） |

### 稀有度與機率

| Rarity | 機率 | Stat Floor | Primary | Secondary | Others |
|--------|------|-----------|---------|-----------|--------|
| common ★ | 60% | 5 | — | — | — |
| uncommon ★★ | 25% | 15 | — | — | — |
| rare ★★★ | 10% | 25 | — | — | — |
| epic ★★★★ | 4% | 35 | — | — | — |
| **legendary ★★★★★** | **1%** | **50** | **100** | **40-54** | **50-89** |

Legendary 理論總素質：290–421（峰值永遠 100，坑值 40–54，其餘各 50–89）

### 屬性（5種）

DEBUGGING / PATIENCE / CHAOS / WISDOM / SNARK

### 搜索範例候選（2026-04-06）

```
 1. 🤖 robot ★★★★★  hat:tophat   total:404  DEBUGGING=77|PATIENCE=84|CHAOS=89|WISDOM=100|SNARK=54
 2. 🦎 axolotl ★★★★★  hat:propeller total:402  DEBUGGING=100|PATIENCE=89|CHAOS=43|WISDOM=86|SNARK=84
 3. 🐧 penguin ★★★★★  hat:wizard   total:377  DEBUGGING=82|PATIENCE=100|CHAOS=54|WISDOM=61|SNARK=80
 4. 🐙 octopus ★★★★★  hat:halo     total:373  DEBUGGING=41|PATIENCE=66|CHAOS=79|WISDOM=87|SNARK=100
 7. 🦫 capybara ★★★★★  hat:wizard   total:360  DEBUGGING=73|PATIENCE=83|CHAOS=100|WISDOM=59|SNARK=45
 8. 🍄 mushroom ★★★★★  hat:tinyduck total:359  DEBUGGING=76|PATIENCE=65|CHAOS=70|WISDOM=100|SNARK=48
```

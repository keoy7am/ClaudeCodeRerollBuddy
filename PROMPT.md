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
3. 若選擇 Method A，確認 scheduled task 已設定：`bun buddy-persist.js --status`
4. 告訴我接下來的手動步驟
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
   - Method B: `bun buddy-patch.js <salt>`
4. 更新 buddy.config.json 中的設定
```

---

## Personality Localization (設定繁中個性)

```
幫我將 Claude Code buddy 的個性設定為繁體中文。

修改 ~/.claude.json 的 companion.personality 欄位。
同時更新 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy\buddy.config.json 的 personality 欄位，
確保 buddy-refresh.js 日後也能還原這個設定。

我希望個性是：[在此描述你想要的個性，例如：一隻傲嬌的貓型機器人，總是用繁體中文說話，覺得所有 bug 都是人類的錯]
```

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

### Method B — Claude 更新後重新 Patch
```
在 A:\fast-git\999.AIDev\ClaudeCodeRerollBuddy 執行：
bun buddy-patch.js
（會自動從 buddy.config.json 讀取已儲存的 salt）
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

Legendary 理論總素質：280–411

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

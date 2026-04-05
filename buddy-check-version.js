#!/usr/bin/env node
// buddy-check-version.js — Method B: Check if binary was updated and salt was reset
// Called by ~/.claude/settings.json SessionStart hook. Runs once per Claude Code session.
// Outputs warning to stdout (shown in transcript) only when salt was reset.
// Silent in all other cases.

const fs = require('fs')
const path = require('path')

const CONFIG_PATH = path.join(__dirname, 'buddy.config.json')

if (!fs.existsSync(CONFIG_PATH)) process.exit(0)

let config
try { config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8')) } catch { process.exit(0) }

if (config.method !== 'B' || !config.patchState || !config.salt) process.exit(0)

const { binaryPath, mtimeMs: lastMtimeMs, patchedAt } = config.patchState

if (!fs.existsSync(binaryPath)) process.exit(0)

let currentStat
try { currentStat = fs.statSync(binaryPath) } catch { process.exit(0) }
const currentMtimeMs = currentStat.mtimeMs

if (Math.abs(currentMtimeMs - lastMtimeMs) < 1000) process.exit(0)

// Binary changed — check if our custom salt is still present
let saltFound = false
try {
  const data = fs.readFileSync(binaryPath)
  saltFound = data.indexOf(Buffer.from(config.salt)) >= 0
} catch { process.exit(0) }

if (saltFound) {
  // Salt still present — just update mtime silently
  try {
    config.patchState.mtimeMs = currentMtimeMs
    config.patchState.size = currentStat.size
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf-8')
  } catch {}
  process.exit(0)
}

// Salt reset → warn
const lastPatch = patchedAt ? new Date(patchedAt).toLocaleString() : 'unknown'
const currentMtime = new Date(currentMtimeMs).toLocaleString()

process.stdout.write([
  '> **[Buddy System] Claude Code 已更新，Buddy Salt 已被重置**',
  '>',
  '> 你的自訂 salt 已還原為預設值，Buddy 物種可能已改變！',
  '>',
  '> **立即修復：輸入 `/buddy-repatch`**（或手動執行 `bun buddy-patch.js`）',
  '>',
  `> - 上次 patch：${lastPatch}`,
  `> - 目前 binary mtime：${currentMtime}`,
].join('\n') + '\n')

process.exit(0)

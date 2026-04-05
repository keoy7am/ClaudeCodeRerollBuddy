#!/usr/bin/env node
// buddy-localize.js — Localize companion personality to Traditional Chinese using Claude
//
// Usage:
//   bun buddy-localize.js        Localize current companion personality via Claude
//   node buddy-localize.js       Same (Node.js compatible)
//
// When to run:
//   After every buddy change + Claude Code restart (companion re-hatches in English).
//   This reads the auto-generated personality and asks Claude to localize it.
//
// Requires: Claude Code CLI authenticated

const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')

const HOME = os.homedir()
const CLAUDE_CONFIG = path.join(HOME, '.claude.json')
const BUDDY_CONFIG = path.join(__dirname, 'buddy.config.json')

// --- Read companion ---
if (!fs.existsSync(CLAUDE_CONFIG)) {
  console.error('❌ ~/.claude.json not found')
  process.exit(1)
}

const claudeConfig = JSON.parse(fs.readFileSync(CLAUDE_CONFIG, 'utf-8'))

if (!claudeConfig.companion) {
  console.log('⚠️  Companion not yet hatched.')
  console.log('   Restart Claude Code → type /buddy → then re-run this script.')
  process.exit(0)
}

const companionName = claudeConfig.companion.name || 'companion'
const originalPersonality = claudeConfig.companion.personality || ''

if (!originalPersonality) {
  console.error('❌ No personality found in companion block')
  process.exit(1)
}

console.log(`Companion : ${companionName}`)
console.log(`Original  : ${originalPersonality.slice(0, 80)}${originalPersonality.length > 80 ? '...' : ''}`)
console.log('\nCalling Claude to localize...\n')

// --- Build prompt ---
const prompt = `以下是一個 AI 寵物夥伴（Buddy）的英文個性描述，這是由 Claude Code 根據牠的物種和屬性自動生成的。

請將這段個性描述改寫為繁體中文版本。

原文：
${originalPersonality}

改寫要求：
- 使用繁體中文
- 忠實保留原文的個性特徵、語氣與風格（例如傲慢、混沌、神秘、幽默等）
- 語言自然流暢，像是這隻夥伴真正的說話方式
- 可以適度融入台灣繁體中文的慣用語氣詞
- 只輸出改寫後的個性描述，不要加任何說明、標題或引號`

// --- Call Claude CLI ---
const result = spawnSync('claude', ['-p', prompt], {
  encoding: 'utf-8',
  timeout: 60000,
  maxBuffer: 1024 * 1024
})

if (result.error) {
  console.error('❌ Failed to run claude:', result.error.message)
  console.error('   Make sure Claude Code is installed: claude --version')
  process.exit(1)
}

if (result.status !== 0) {
  console.error('❌ Claude returned error:')
  console.error(result.stderr || '(no error output)')
  process.exit(1)
}

const localized = result.stdout.trim()
if (!localized) {
  console.error('❌ Claude returned empty response')
  process.exit(1)
}

// --- Apply to ~/.claude.json ---
claudeConfig.companion.personality = localized
fs.writeFileSync(CLAUDE_CONFIG, JSON.stringify(claudeConfig, null, 2) + '\n', 'utf-8')

console.log(`✅ Personality localized for ${companionName}:`)
console.log(`   ${localized.slice(0, 100)}${localized.length > 100 ? '...' : ''}`)

// --- Save to buddy.config.json (for Method A restore + future reference) ---
if (fs.existsSync(BUDDY_CONFIG)) {
  const buddyConfig = JSON.parse(fs.readFileSync(BUDDY_CONFIG, 'utf-8'))
  buddyConfig.personality = localized
  fs.writeFileSync(BUDDY_CONFIG, JSON.stringify(buddyConfig, null, 2) + '\n', 'utf-8')
  console.log('✅ Saved to buddy.config.json')
}

console.log('\nRestart Claude Code for the change to take effect.')

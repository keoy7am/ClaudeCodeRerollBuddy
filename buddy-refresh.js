#!/usr/bin/env bun
// buddy-refresh.js — Refresh CLAUDE_CODE_OAUTH_TOKEN + fix oauthAccount drift
//
// Reads target config from buddy.config.json (created by buddy-init.js).
// If no config exists, falls back to .claude.json state check only.
//
// Usage:
//   bun buddy-refresh.js              Full refresh
//   bun buddy-refresh.js --token-only Just update the env var, no config changes

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execSync } = require('child_process')

const HOME = os.homedir()
const CONFIG_PATH = path.join(HOME, '.claude.json')
const CREDS_PATH = path.join(HOME, '.claude', '.credentials.json')
const BUDDY_CONFIG_PATH = path.join(__dirname, 'buddy.config.json')

const tokenOnly = process.argv.includes('--token-only')

// Load buddy config (if exists)
let buddyConfig = null
if (fs.existsSync(BUDDY_CONFIG_PATH)) {
  buddyConfig = JSON.parse(fs.readFileSync(BUDDY_CONFIG_PATH, 'utf-8'))
} else {
  console.log('ℹ️  No buddy.config.json found — run bun buddy-init.js to set up.')
}

// 1. Read fresh token
if (!fs.existsSync(CREDS_PATH)) { console.error('❌ ~/.claude/.credentials.json not found'); process.exit(1) }
const creds = JSON.parse(fs.readFileSync(CREDS_PATH, 'utf-8'))
const oauth = creds.claudeAiOauth
if (!oauth?.accessToken) { console.error('❌ No accessToken in credentials'); process.exit(1) }

const expiresIn = Math.round((oauth.expiresAt - Date.now()) / 60000)
console.log(`Token expires in: ${expiresIn} minutes`)

// 2. Set via PowerShell
try {
  execSync(
    `powershell.exe -Command "[Environment]::SetEnvironmentVariable('CLAUDE_CODE_OAUTH_TOKEN', '${oauth.accessToken}', 'User')"`,
    { stdio: 'pipe' }
  )
  console.log('✅ CLAUDE_CODE_OAUTH_TOKEN updated (User-level)')
} catch (e) {
  console.error('❌ Failed to set env var:', e.message)
  process.exit(1)
}

if (tokenOnly || !buddyConfig || buddyConfig.method !== 'A') {
  if (buddyConfig?.method === 'B') console.log('ℹ️  Method B: no config changes needed.')
  process.exit(0)
}

// 3. Fix .claude.json (Method A only)
if (!fs.existsSync(CONFIG_PATH)) { console.log('⚠️  .claude.json not found'); process.exit(0) }
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'))
let changed = false

if (config.oauthAccount) {
  fs.copyFileSync(CONFIG_PATH, CONFIG_PATH + '.buddy-refresh-bak')
  delete config.oauthAccount
  changed = true
  console.log('✅ Removed oauthAccount')
}

if (buddyConfig.userID && config.userID !== buddyConfig.userID) {
  config.userID = buddyConfig.userID
  changed = true
  console.log('✅ Restored target userID')
}

if (config.companion && buddyConfig.personality && config.companion.personality !== buddyConfig.personality) {
  config.companion.personality = buddyConfig.personality
  changed = true
  console.log('✅ Restored companion personality')
}

if (changed) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf-8')
} else {
  console.log('ℹ️  Config already correct')
}

console.log('\n✅ Refresh complete! Restart Claude Code for changes to take effect.')

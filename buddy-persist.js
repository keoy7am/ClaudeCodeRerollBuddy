#!/usr/bin/env bun
// buddy-persist.js — Persistence for Method A (Startup bat) and Method B (SessionStart hook)
//
// Method A: Creates a Windows Startup bat file that runs on login to refresh token
// Method B: Installs SessionStart hook + /buddy-repatch skill for Claude Code
//
// Usage:
//   bun buddy-persist.js --install    Method A: Startup bat | Method B: SessionStart hook + /buddy-repatch skill
//   bun buddy-persist.js --remove     Method A: Remove bat  | Method B: Remove hook + skill
//   bun buddy-persist.js --status     Show all installation status
//   bun buddy-persist.js --run        Refresh token + fix config (Method A only)

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execSync } = require('child_process')

const HOME = os.homedir()
const SCRIPT_DIR = __dirname
const TASK_NAME = 'ClaudeCodeBuddyRefresh'

function getConfig() {
  const p = path.join(SCRIPT_DIR, 'buddy.config.json')
  if (!fs.existsSync(p)) {
    console.error('buddy.config.json not found. Run bun buddy-init.js first.')
    process.exit(1)
  }
  return JSON.parse(fs.readFileSync(p, 'utf-8'))
}

const STARTUP_DIR = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup')
const STARTUP_BAT = path.join(STARTUP_DIR, 'buddy-refresh.bat')

// Method B constants
const SETTINGS_PATH = path.join(HOME, '.claude', 'settings.json')
const SKILL_DIR = path.join(HOME, '.claude', 'skills', 'buddy-repatch')
const SKILL_PATH = path.join(SKILL_DIR, 'SKILL.md')

let BUN_PATH = 'bun'
try { BUN_PATH = execSync('where bun', { encoding: 'utf-8' }).trim().split('\n')[0].trim() } catch {}
BUN_PATH = BUN_PATH.replace(/\n/g, '').trim()
const CHECK_SCRIPT = path.resolve(SCRIPT_DIR, 'buddy-check-version.js').replace(/\\/g, '/')
const HOOK_COMMAND = `"${BUN_PATH}" "${CHECK_SCRIPT}"`

function checkTaskExists() {
  return fs.existsSync(STARTUP_BAT) ? 'Ready' : null
}

// --- Method B helpers ---
function installHook() {
  const settings = fs.existsSync(SETTINGS_PATH)
    ? JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf-8'))
    : {}
  if (!settings.hooks) settings.hooks = {}
  if (!settings.hooks.SessionStart) settings.hooks.SessionStart = []

  const alreadyInstalled = settings.hooks.SessionStart.some(
    group => group.hooks?.some(h => h.command === HOOK_COMMAND)
  )
  if (!alreadyInstalled) {
    settings.hooks.SessionStart.push({
      matcher: '',
      hooks: [{ type: 'command', command: HOOK_COMMAND, timeout: 15000 }]
    })
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2) + '\n', 'utf-8')
    console.log('✅ SessionStart hook installed in ~/.claude/settings.json')
  } else {
    console.log('ℹ️  Hook already installed')
  }
}

function removeHook() {
  if (!fs.existsSync(SETTINGS_PATH)) { console.log('ℹ️  Hook was not installed'); return }
  const settings = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf-8'))
  if (!settings.hooks?.SessionStart) { console.log('ℹ️  Hook was not installed'); return }
  const before = settings.hooks.SessionStart.length
  settings.hooks.SessionStart = settings.hooks.SessionStart.filter(
    group => !group.hooks?.some(h => h.command === HOOK_COMMAND)
  )
  if (settings.hooks.SessionStart.length === 0) {
    delete settings.hooks.SessionStart
    if (Object.keys(settings.hooks).length === 0) delete settings.hooks
  }
  if ((settings.hooks?.SessionStart?.length ?? -1) !== before) {
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2) + '\n', 'utf-8')
    console.log('✅ SessionStart hook removed from ~/.claude/settings.json')
  } else {
    console.log('ℹ️  Hook was not installed')
  }
}

function installSkill() {
  const patchScript = path.resolve(SCRIPT_DIR, 'buddy-patch.js').replace(/\\/g, '/')
  const content = `---
name: buddy-repatch
description: Re-apply Method B salt patch after Claude Code updates. Use when shown buddy repatch warning, or when asked to "repatch buddy", "fix buddy", "buddy salt reset".
allowed-tools:
  - Bash
---

# Buddy Repatch

Re-apply the buddy salt patch after a Claude Code binary update.

## Steps

Run:

\`\`\`bash
"${BUN_PATH}" "${patchScript}"
\`\`\`

Then restart Claude Code to see your buddy.

## Note

If you move the repo, re-run \`bun buddy-persist.js --install\` to update paths.
`
  if (!fs.existsSync(SKILL_DIR)) fs.mkdirSync(SKILL_DIR, { recursive: true })
  fs.writeFileSync(SKILL_PATH, content, 'utf-8')
  console.log(`✅ Skill installed: ${SKILL_PATH}`)
  console.log('   Use: /buddy-repatch in any Claude Code session')
}

function removeSkill() {
  if (fs.existsSync(SKILL_PATH)) {
    fs.unlinkSync(SKILL_PATH)
    try { fs.rmdirSync(SKILL_DIR) } catch {}
    console.log(`✅ Skill removed: ${SKILL_PATH}`)
  } else {
    console.log('ℹ️  Skill was not installed')
  }
}

const args = process.argv.slice(2)

// --- Status ---
if (args.includes('--status')) {
  const config = getConfig()
  console.log(`Method: ${config.method}\n`)
  console.log(`[Method A] Startup bat: ${fs.existsSync(STARTUP_BAT) ? '✅ ' + STARTUP_BAT : '❌ Not installed'}`)
  let hookInstalled = false
  if (fs.existsSync(SETTINGS_PATH)) {
    try {
      const s = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf-8'))
      hookInstalled = s.hooks?.SessionStart?.some(g => g.hooks?.some(h => h.command === HOOK_COMMAND)) || false
    } catch {}
  }
  console.log(`[Method B] SessionStart hook: ${hookInstalled ? '✅ Installed' : '❌ Not installed'}`)
  console.log(`[Method B] Skill /buddy-repatch: ${fs.existsSync(SKILL_PATH) ? '✅ Installed' : '❌ Not installed'}`)
  if (config.patchState) {
    const { binaryPath: bp, mtimeMs, patchedAt: pa, claudeVersion } = config.patchState
    console.log(`\n[Method B] Last patch: ${pa || 'unknown'} (${claudeVersion || 'unknown'})`)
    try {
      const changed = Math.abs(fs.statSync(bp).mtimeMs - mtimeMs) >= 1000
      console.log(`[Method B] Binary: ${changed ? '⚠️  Changed (may need repatch)' : '✅ Unchanged'}`)
    } catch { console.log(`[Method B] Binary: ⚠️  Cannot check`) }
  }
  process.exit(0)
}

// --- Remove ---
if (args.includes('--remove')) {
  const config = getConfig()
  if (config.method === 'A') {
    if (fs.existsSync(STARTUP_BAT)) {
      fs.unlinkSync(STARTUP_BAT)
      console.log(`✅ Removed startup entry: ${STARTUP_BAT}`)
    } else {
      console.log('No startup entry found.')
    }
  } else if (config.method === 'B') {
    removeHook()
    removeSkill()
  }
  process.exit(0)
}

// --- Run (same logic as buddy-refresh.js, reads from config) ---
if (args.includes('--run')) {
  const config = getConfig()
  const credsPath = path.join(HOME, '.claude', '.credentials.json')
  const claudeConfigPath = path.join(HOME, '.claude.json')

  if (!fs.existsSync(credsPath)) { console.error('No credentials found'); process.exit(1) }
  const creds = JSON.parse(fs.readFileSync(credsPath, 'utf-8'))
  const token = creds.claudeAiOauth?.accessToken
  if (!token) { console.error('No access token in credentials'); process.exit(1) }

  const expiresIn = Math.round((creds.claudeAiOauth.expiresAt - Date.now()) / 60000)
  console.log(`[buddy-persist] Token expires in ${expiresIn} min`)

  // Update env var
  execSync(
    `powershell.exe -Command "[Environment]::SetEnvironmentVariable('CLAUDE_CODE_OAUTH_TOKEN', '${token}', 'User')"`,
    { stdio: 'pipe' }
  )
  console.log('[buddy-persist] ✅ CLAUDE_CODE_OAUTH_TOKEN refreshed')

  if (!fs.existsSync(claudeConfigPath)) { process.exit(0) }
  const c = JSON.parse(fs.readFileSync(claudeConfigPath, 'utf-8'))
  let changed = false

  if (c.oauthAccount) { delete c.oauthAccount; changed = true; console.log('[buddy-persist] ✅ Removed oauthAccount') }
  if (config.userID && c.userID !== config.userID) { c.userID = config.userID; changed = true; console.log('[buddy-persist] ✅ Restored userID') }
  if (c.companion && config.personality && c.companion.personality !== config.personality) {
    c.companion.personality = config.personality; changed = true; console.log('[buddy-persist] ✅ Restored personality')
  }

  if (changed) fs.writeFileSync(claudeConfigPath, JSON.stringify(c, null, 2) + '\n', 'utf-8')
  else console.log('[buddy-persist] ✅ Config already correct')
  process.exit(0)
}

// --- Install ---
if (args.includes('--install')) {
  const config = getConfig()
  if (config.method === 'A') {
    // Bun executable
    let bunPath = 'bun'
    try { bunPath = execSync('where bun', { encoding: 'utf-8' }).trim().split('\n')[0].trim() } catch {}
    bunPath = bunPath.replace(/\n/g, '').trim()

    // Script path (Windows absolute path)
    const scriptPath = path.resolve(SCRIPT_DIR, 'buddy-persist.js')
      .replace(/\//g, '\\')
      .replace(/^\\([a-z])\\/, '$1:\\')

    // Write .bat file to Windows Startup folder (no admin needed)
    if (!fs.existsSync(STARTUP_DIR)) { fs.mkdirSync(STARTUP_DIR, { recursive: true }) }
    const batContent = `@echo off\n"${bunPath}" "${scriptPath}" --run > "%TEMP%\\buddy-refresh.log" 2>&1\n`
    fs.writeFileSync(STARTUP_BAT, batContent, 'utf-8')
    console.log(`✅ Startup entry created: ${STARTUP_BAT}`)
    console.log(`   Runs automatically at Windows login (no admin needed).`)
    console.log(`   Log: %TEMP%\\buddy-refresh.log`)
    console.log(`   Check status: bun buddy-persist.js --status`)
  } else if (config.method === 'B') {
    console.log('Method B: Installing SessionStart hook + /buddy-repatch skill...')
    installHook()
    installSkill()
    console.log('\nInstallation complete:')
    console.log('  Hook fires once at each Claude Code session start.')
    console.log('  Use /buddy-repatch to re-patch after a Claude Code update.')
  }
  process.exit(0)
}

console.log(`Usage:
  bun buddy-persist.js --install    Method A: Startup bat | Method B: SessionStart hook + /buddy-repatch skill
  bun buddy-persist.js --remove     Method A: Remove bat  | Method B: Remove hook + skill
  bun buddy-persist.js --status     Show all installation status
  bun buddy-persist.js --run        Refresh token + fix config (Method A only)`)

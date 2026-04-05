#!/usr/bin/env bun
// buddy-apply.js — Method A: Swap userID + setup CLAUDE_CODE_OAUTH_TOKEN
//
// Usage:
//   bun buddy-apply.js <userID>          Apply the chosen userID
//   bun buddy-apply.js --restore         Restore from backup
//   bun buddy-apply.js --status          Show current buddy status
//
// What this does:
//   1. Reads OAuth token from ~/.claude/.credentials.json
//   2. Backs up ~/.claude.json → ~/.claude.json.buddy-backup
//   3. Removes oauthAccount from config (so buddy falls back to userID)
//   4. Sets userID to the chosen value
//   5. Removes companion (triggers re-hatch on next /buddy)
//   6. Sets CLAUDE_CODE_OAUTH_TOKEN via Windows setx

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execSync } = require('child_process')

const HOME = os.homedir()
const CONFIG_PATH = path.join(HOME, '.claude.json')
const BACKUP_PATH = path.join(HOME, '.claude.json.buddy-backup')
const CREDS_PATH = path.join(HOME, '.claude', '.credentials.json')

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf-8')) }
function writeJSON(p, data) { fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf-8') }

// --- Buddy roll (for preview) ---
const SALT = 'friend-2026-401'
const SPECIES = ['duck','goose','blob','cat','dragon','octopus','owl','penguin','turtle','snail','ghost','axolotl','capybara','cactus','robot','rabbit','mushroom','chonk']
const RARITIES = ['common','uncommon','rare','epic','legendary']
const RARITY_WEIGHTS = { common:60, uncommon:25, rare:10, epic:4, legendary:1 }
const EYES = ['·','✦','×','◉','@','°']
const HATS = ['none','crown','tophat','propeller','halo','wizard','beanie','tinyduck']
const STAT_NAMES = ['DEBUGGING','PATIENCE','CHAOS','WISDOM','SNARK']
const RARITY_FLOOR = { common:5, uncommon:15, rare:25, epic:35, legendary:50 }
const EMOJI = { duck:'🦆', goose:'🪿', blob:'🫧', cat:'🐱', dragon:'🐉', octopus:'🐙', owl:'🦉', penguin:'🐧', turtle:'🐢', snail:'🐌', ghost:'👻', axolotl:'🦎', capybara:'🦫', cactus:'🌵', robot:'🤖', rabbit:'🐰', mushroom:'🍄', chonk:'🐖' }
const RARITY_STARS = { common:'★', uncommon:'★★', rare:'★★★', epic:'★★★★', legendary:'★★★★★' }
function mulberry32(seed) { let a = seed >>> 0; return function() { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)] }
function rollRarity(rng) { let roll = rng() * 100; for (const r of RARITIES) { roll -= RARITY_WEIGHTS[r]; if (roll < 0) return r } return 'common' }
function rollStats(rng, rarity) { const floor = RARITY_FLOOR[rarity]; const peak = pick(rng, STAT_NAMES); let dump = pick(rng, STAT_NAMES); while (dump === peak) dump = pick(rng, STAT_NAMES); const stats = {}; for (const name of STAT_NAMES) { if (name === peak) stats[name] = Math.min(100, floor + 50 + Math.floor(rng() * 30)); else if (name === dump) stats[name] = Math.max(1, floor - 10 + Math.floor(rng() * 15)); else stats[name] = floor + Math.floor(rng() * 40) } return stats }
function rollBuddy(uid) { const seed = Number(BigInt(Bun.hash(uid + SALT)) & 0xffffffffn); const rng = mulberry32(seed); const rarity = rollRarity(rng); const species = pick(rng, SPECIES); const eye = pick(rng, EYES); const hat = rarity === 'common' ? 'none' : pick(rng, HATS); const shiny = rng() < 0.01; const stats = rollStats(rng, rarity); return { rarity, species, eye, hat, shiny, stats } }

// --- Commands ---
const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  console.log(`Usage:
  bun buddy-apply.js <userID>     Apply Method A (swap userID)
  bun buddy-apply.js --restore    Restore from backup
  bun buddy-apply.js --status     Show current buddy status`)
  process.exit(0)
}

if (args.includes('--status')) {
  if (!fs.existsSync(CONFIG_PATH)) { console.log('~/.claude.json not found'); process.exit(1) }
  const config = readJSON(CONFIG_PATH)
  const hasOAuth = !!config.oauthAccount?.accountUuid
  const uid = hasOAuth ? config.oauthAccount.accountUuid : (config.userID || 'anon')
  const source = hasOAuth ? 'accountUuid' : 'userID'
  const r = rollBuddy(uid)
  const total = Object.values(r.stats).reduce((a, b) => a + b, 0)
  console.log(`Source: ${source} = ${uid}`)
  console.log(`Buddy: ${EMOJI[r.species]} ${r.species} ${RARITY_STARS[r.rarity]}${r.shiny ? ' ✨SHINY' : ''}  hat:${r.hat}  total:${total}`)
  console.log(`Companion stored: ${config.companion ? config.companion.name : '(none)'}`)
  console.log(`CLAUDE_CODE_OAUTH_TOKEN: ${process.env.CLAUDE_CODE_OAUTH_TOKEN ? 'SET' : 'NOT SET'}`)
  console.log(`Backup exists: ${fs.existsSync(BACKUP_PATH)}`)
  process.exit(0)
}

if (args.includes('--restore')) {
  if (!fs.existsSync(BACKUP_PATH)) { console.error('No backup found at ~/.claude.json.buddy-backup'); process.exit(1) }
  fs.copyFileSync(BACKUP_PATH, CONFIG_PATH)
  console.log('✅ Restored ~/.claude.json from backup')
  console.log('')
  console.log('To complete restore, also remove the env var:')
  console.log('  Windows: setx CLAUDE_CODE_OAUTH_TOKEN ""')
  console.log('  Bash:    Remove the export line from ~/.bashrc')
  process.exit(0)
}

// --- Apply ---
const newUserID = args.find(a => !a.startsWith('--'))
if (!newUserID) { console.error('Usage: bun buddy-apply.js <userID>'); process.exit(1) }

// 1. Preview
const preview = rollBuddy(newUserID)
const previewTotal = Object.values(preview.stats).reduce((a, b) => a + b, 0)
console.log('=== Preview ===')
console.log(`${EMOJI[preview.species]} ${preview.species} ${RARITY_STARS[preview.rarity]}${preview.shiny ? ' ✨SHINY' : ''}  eye:${preview.eye}  hat:${preview.hat}  total:${previewTotal}`)
console.log(STAT_NAMES.map(n => `${n}=${preview.stats[n]}`).join(' | '))
console.log()

// 2. Read OAuth token
if (!fs.existsSync(CREDS_PATH)) {
  console.error('❌ ~/.claude/.credentials.json not found')
  console.error('Run "claude" once to generate credentials, then try again.')
  process.exit(1)
}
const creds = readJSON(CREDS_PATH)
const oauthToken = creds.claudeAiOauth?.accessToken
if (!oauthToken) { console.error('❌ No OAuth accessToken found in credentials'); process.exit(1) }

// 3. Backup
if (!fs.existsSync(CONFIG_PATH)) { console.error('❌ ~/.claude.json not found'); process.exit(1) }
fs.copyFileSync(CONFIG_PATH, BACKUP_PATH)
console.log(`✅ Backed up → ${BACKUP_PATH}`)

// 4. Modify config
const config = readJSON(CONFIG_PATH)
delete config.oauthAccount
config.userID = newUserID
delete config.companion
delete config.companionMuted
writeJSON(CONFIG_PATH, config)
console.log('✅ Config updated: removed oauthAccount, set userID, cleared companion')

// 5. Set env var via PowerShell (User-level permanent, works for all Windows apps)
try {
  execSync(
    `powershell.exe -Command "[Environment]::SetEnvironmentVariable('CLAUDE_CODE_OAUTH_TOKEN', '${oauthToken}', 'User')"`,
    { stdio: 'pipe' }
  )
  console.log('✅ CLAUDE_CODE_OAUTH_TOKEN set via PowerShell (User-level permanent)')
} catch (e) {
  console.log('⚠️  PowerShell failed:', e.message)
  console.log('    Manually run:')
  console.log(`    [Environment]::SetEnvironmentVariable('CLAUDE_CODE_OAUTH_TOKEN', '<token>', 'User')`)
}

// 6. Also write to .bashrc for Git Bash
const bashrcPath = path.join(HOME, '.bashrc')
const exportLine = `export CLAUDE_CODE_OAUTH_TOKEN="${oauthToken}"`
const marker = '# Claude Code Buddy Reroll'
try {
  let bashrc = fs.existsSync(bashrcPath) ? fs.readFileSync(bashrcPath, 'utf-8') : ''
  if (bashrc.includes('CLAUDE_CODE_OAUTH_TOKEN')) {
    // Replace existing
    bashrc = bashrc.replace(/^export CLAUDE_CODE_OAUTH_TOKEN=.*$/m, exportLine)
  } else {
    bashrc += `\n${marker}\n${exportLine}\n`
  }
  fs.writeFileSync(bashrcPath, bashrc, 'utf-8')
  console.log('✅ Added to ~/.bashrc')
} catch (e) {
  console.log('⚠️  Could not update .bashrc:', e.message)
}

console.log(`
========================================
🎉 Method A applied!

Next steps:
  1. Close this Claude Code session
  2. Open a NEW terminal (for env var to take effect)
  3. Run: claude
  4. Type: /buddy  (companion re-hatches)
     Expected: ${EMOJI[preview.species]} ${preview.species} ${RARITY_STARS[preview.rarity]}${preview.shiny ? ' ✨SHINY' : ''}
  5. Re-apply personality:
     bun buddy-localize.js
  6. Restart Claude Code again

⚠️ Every buddy change resets personality to English.
   Run buddy-localize.js after each change.

To restore:
  bun buddy-apply.js --restore
========================================`)

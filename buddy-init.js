#!/usr/bin/env bun
// buddy-init.js — Interactive setup wizard for new users
//
// Usage: bun buddy-init.js
//
// Creates buddy.config.json, searches for candidates, and sets up persistence.

const fs = require('fs')
const os = require('os')
const path = require('path')
const crypto = require('crypto')
const { execSync } = require('child_process')
const readline = require('readline')

const HOME = os.homedir()
const CONFIG_PATH = path.join(HOME, '.claude.json')
const CREDS_PATH = path.join(HOME, '.claude', '.credentials.json')
const SCRIPT_DIR = __dirname
const BUDDY_CONFIG_PATH = path.join(SCRIPT_DIR, 'buddy.config.json')

// --- Buddy algorithm ---
const SALT = 'friend-2026-401'
const SPECIES = ['duck','goose','blob','cat','dragon','octopus','owl','penguin','turtle','snail','ghost','axolotl','capybara','cactus','robot','rabbit','mushroom','chonk']
const RARITIES = ['common','uncommon','rare','epic','legendary']
const RARITY_WEIGHTS = { common:60, uncommon:25, rare:10, epic:4, legendary:1 }
const EYES = ['·','✦','×','◉','@','°']
const HATS = ['none','crown','tophat','propeller','halo','wizard','beanie','tinyduck']
const STAT_NAMES = ['DEBUGGING','PATIENCE','CHAOS','WISDOM','SNARK']
const RARITY_FLOOR = { common:5, uncommon:15, rare:25, epic:35, legendary:50 }
const EMOJI = { duck:'🦆',goose:'🪿',blob:'🫧',cat:'🐱',dragon:'🐉',octopus:'🐙',owl:'🦉',penguin:'🐧',turtle:'🐢',snail:'🐌',ghost:'👻',axolotl:'🦎',capybara:'🦫',cactus:'🌵',robot:'🤖',rabbit:'🐰',mushroom:'🍄',chonk:'🐖' }
const RARITY_STARS = { common:'★',uncommon:'★★',rare:'★★★',epic:'★★★★',legendary:'★★★★★' }
const SALT_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789-_'

function mulberry32(seed) { let a = seed >>> 0; return function() { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)] }
function rollRarity(rng) { let roll = rng() * 100; for (const r of RARITIES) { roll -= RARITY_WEIGHTS[r]; if (roll < 0) return r } return 'common' }
function rollStats(rng, rarity) { const floor = RARITY_FLOOR[rarity]; const peak = pick(rng, STAT_NAMES); let dump = pick(rng, STAT_NAMES); while (dump === peak) dump = pick(rng, STAT_NAMES); const stats = {}; for (const name of STAT_NAMES) { if (name === peak) stats[name] = Math.min(100, floor + 50 + Math.floor(rng() * 30)); else if (name === dump) stats[name] = Math.max(1, floor - 10 + Math.floor(rng() * 15)); else stats[name] = floor + Math.floor(rng() * 40) } return stats }
function rollBuddy(uid, salt = SALT) { const seed = Number(BigInt(Bun.hash(uid + salt)) & 0xffffffffn); const rng = mulberry32(seed); const rarity = rollRarity(rng); const species = pick(rng, SPECIES); const eye = pick(rng, EYES); const hat = rarity === 'common' ? 'none' : pick(rng, HATS); const shiny = rng() < 0.01; const stats = rollStats(rng, rarity); return { rarity, species, eye, hat, shiny, stats } }
function totalStats(stats) { return Object.values(stats).reduce((a, b) => a + b, 0) }
function formatBuddy(r) { return `${EMOJI[r.species]} ${r.species} ${RARITY_STARS[r.rarity]}${r.shiny ? ' ✨SHINY' : ''}  hat:${r.hat}  total:${totalStats(r.stats)}` }

function searchUserIDs(count = 10, opts = {}) {
  const results = []
  for (let i = 0; i < 10_000_000; i++) {
    const uid = crypto.randomBytes(32).toString('hex')
    const r = rollBuddy(uid)
    if (r.rarity !== 'legendary') continue
    if (opts.species && r.species !== opts.species) continue
    if (opts.hat && r.hat !== opts.hat) continue
    if (opts.shiny && !r.shiny) continue
    if (opts.minStats && !Object.values(r.stats).every(v => v >= opts.minStats)) continue
    results.push({ ...r, key: uid, total: totalStats(r.stats) })
    if (results.length >= count) break
  }
  return results.sort((a, b) => (b.shiny - a.shiny) || (b.total - a.total))
}

function searchSalts(accountUuid, count = 10, opts = {}) {
  const results = []
  for (let i = 0; i < 10_000_000; i++) {
    let s = ''
    for (let j = 0; j < SALT.length; j++) s += SALT_CHARS[Math.floor(Math.random() * SALT_CHARS.length)]
    const r = rollBuddy(accountUuid, s)
    if (r.rarity !== 'legendary') continue
    if (opts.species && r.species !== opts.species) continue
    if (opts.hat && r.hat !== opts.hat) continue
    if (opts.shiny && !r.shiny) continue
    if (opts.minStats && !Object.values(r.stats).every(v => v >= opts.minStats)) continue
    results.push({ ...r, key: s, total: totalStats(r.stats) })
    if (results.length >= count) break
  }
  return results.sort((a, b) => (b.shiny - a.shiny) || (b.total - a.total))
}

// --- Interactive prompt ---
const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
function ask(q) { return new Promise(resolve => rl.question(q, resolve)) }

async function main() {
  console.log('╔══════════════════════════════════════╗')
  console.log('║   Claude Code Buddy Reroll — Setup   ║')
  console.log('╚══════════════════════════════════════╝')
  console.log()

  // Check existing config
  if (fs.existsSync(BUDDY_CONFIG_PATH)) {
    const existing = JSON.parse(fs.readFileSync(BUDDY_CONFIG_PATH, 'utf-8'))
    console.log(`Existing config found (method: ${existing.method})`)
    const overwrite = await ask('Overwrite? (y/N): ')
    if (overwrite.toLowerCase() !== 'y') { console.log('Aborted.'); rl.close(); return }
  }

  // Read Claude config
  if (!fs.existsSync(CONFIG_PATH)) { console.error('~/.claude.json not found. Install and login to Claude Code first.'); rl.close(); return }
  const claudeConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'))
  const accountUuid = claudeConfig.oauthAccount?.accountUuid
  const userID = claudeConfig.userID

  console.log('\n── Current Buddy ─────────────────────')
  const currentUid = accountUuid || userID || 'anon'
  const currentSource = accountUuid ? 'accountUuid' : (userID ? 'userID' : 'anon')
  console.log(`Source: ${currentSource}`)
  console.log(formatBuddy(rollBuddy(currentUid)))
  console.log()

  // Method selection
  console.log('── Choose Method ──────────────────────')
  console.log('  A — Swap userID (no binary mod, token env var required)')
  console.log('  B — Patch salt in binary (no env var, re-patch after Claude updates)')
  console.log()
  let method = (await ask('Method (A/B) [A]: ')).toUpperCase().trim() || 'A'
  while (!['A', 'B'].includes(method)) {
    method = (await ask('Please enter A or B: ')).toUpperCase().trim()
  }

  // Search preferences
  console.log('\n── Search Preferences (press Enter to skip) ──')
  const speciesInput = (await ask(`Species [${SPECIES.join('/')}]: `)).trim().toLowerCase()
  const species = SPECIES.includes(speciesInput) ? speciesInput : null
  const hatInput = (await ask(`Hat [${HATS.join('/')}]: `)).trim().toLowerCase()
  const hat = HATS.includes(hatInput) ? hatInput : null
  const shinyInput = (await ask('Shiny only? (y/N): ')).toLowerCase()
  const shiny = shinyInput === 'y'
  const minStatsInput = (await ask('Min stats (e.g. 80, or Enter to skip): ')).trim()
  const minStats = minStatsInput ? parseInt(minStatsInput) : null

  const searchOpts = { species, hat, shiny, minStats }
  const filterDesc = [
    species && `species=${species}`,
    hat && `hat=${hat}`,
    shiny && 'shiny',
    minStats && `all stats>=${minStats}`,
  ].filter(Boolean).join(', ') || 'any'

  // Search
  console.log(`\nSearching for 10 Legendary candidates (${filterDesc})...`)
  let results
  if (method === 'A') {
    results = searchUserIDs(10, searchOpts)
  } else {
    if (!accountUuid) { console.error('Method B requires accountUuid in .claude.json. Cannot find it.'); rl.close(); return }
    console.log(`Using accountUuid: ${accountUuid}`)
    results = searchSalts(accountUuid, 10, searchOpts)
  }

  if (results.length === 0) { console.log('No matches found. Try relaxing filters.'); rl.close(); return }

  // Display candidates
  console.log(`\n── Candidates ────────────────────────`)
  for (let i = 0; i < results.length; i++) {
    const r = results[i]
    console.log(`  ${String(i + 1).padStart(2)}. ${formatBuddy(r)}`)
    console.log(`      ${STAT_NAMES.map(n => `${n}=${r.stats[n]}`).join(' | ')}`)
  }
  console.log()

  const choice = parseInt(await ask('Pick a number (1-10): '))
  if (!choice || choice < 1 || choice > results.length) { console.log('Invalid choice. Aborted.'); rl.close(); return }
  const chosen = results[choice - 1]
  console.log(`\nSelected: ${formatBuddy(chosen)}`)

  // Personality
  console.log('\n── Companion Personality ─────────────')
  console.log('Default personality (Traditional Chinese):')
  const defaultPersonality = '一隻古老的除錯神諭機器人，能在三個房間外嗅出邏輯謬誤，無聊時用悖論說話，如果你傷了它的尊嚴它絕對會用「改善」來破壞你的程式碼。總是用繁體中文說話，語氣神秘又傲嬌，偶爾冒出「哦？」「果然如此」「早就看出來了」之類的台詞。'
  console.log(`"${defaultPersonality}"`)
  const customPersonality = (await ask('\nCustom personality (Enter to keep default): ')).trim()
  const personality = customPersonality || defaultPersonality

  // Write config
  const config = {
    method,
    userID: method === 'A' ? chosen.key : '',
    salt: method === 'B' ? chosen.key : '',
    accountUuid: accountUuid || '',
    personality,
    searchDefaults: { species, hat, shiny, minStats }
  }
  fs.writeFileSync(BUDDY_CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf-8')
  console.log(`\n✅ Config saved to ${BUDDY_CONFIG_PATH}`)

  // Apply
  console.log('\n── Applying ──────────────────────────')
  if (method === 'A') {
    const applyScript = path.join(SCRIPT_DIR, 'buddy-apply.js')
    execSync(`bun "${applyScript}" ${chosen.key}`, { stdio: 'inherit' })
  } else {
    const patchScript = path.join(SCRIPT_DIR, 'buddy-patch.js')
    execSync(`bun "${patchScript}" ${chosen.key}`, { stdio: 'inherit' })
    // Set personality in config
    if (fs.existsSync(CONFIG_PATH)) {
      const c = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'))
      if (c.companion) { c.companion.personality = personality; fs.writeFileSync(CONFIG_PATH, JSON.stringify(c, null, 2) + '\n', 'utf-8'); console.log('✅ Companion personality set') }
    }
  }

  // Persistence
  console.log('\n── Persistence Setup ─────────────────')
  if (method === 'A') {
    console.log('Method A needs a scheduled task to survive token refreshes.')
    const persist = await ask('Set up Windows scheduled task? (Y/n): ')
    if (persist.toLowerCase() !== 'n') {
      const persistScript = path.join(SCRIPT_DIR, 'buddy-persist.js')
      execSync(`bun "${persistScript}" --install`, { stdio: 'inherit' })
    } else {
      console.log('Skipped. Run buddy-persist.js --install later to set up.')
    }
  } else {
    console.log('Method B: no scheduled task needed.')
    console.log('After Claude Code updates: bun buddy-patch.js (re-reads salt from buddy.config.json)')
  }

  rl.close()
  console.log('\n✅ Setup complete! Restart Claude Code and run /buddy.')
}

main().catch(e => { console.error(e); rl.close(); process.exit(1) })

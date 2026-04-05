#!/usr/bin/env bun
// buddy-verify.js — Verify buddy algorithm against current companion
//
// Usage:
//   bun buddy-verify.js              Reads ~/.claude.json, shows both accountUuid and userID rolls
//   bun buddy-verify.js <uid>        Check what buddy a specific ID produces
//   bun buddy-verify.js --salt <s>   Use a custom salt instead of default

const fs = require('fs')
const os = require('os')
const path = require('path')

const DEFAULT_SALT = 'friend-2026-401'
const SPECIES = ['duck','goose','blob','cat','dragon','octopus','owl','penguin','turtle','snail','ghost','axolotl','capybara','cactus','robot','rabbit','mushroom','chonk']
const RARITIES = ['common','uncommon','rare','epic','legendary']
const RARITY_WEIGHTS = { common:60, uncommon:25, rare:10, epic:4, legendary:1 }
const EYES = ['·','✦','×','◉','@','°']
const HATS = ['none','crown','tophat','propeller','halo','wizard','beanie','tinyduck']
const STAT_NAMES = ['DEBUGGING','PATIENCE','CHAOS','WISDOM','SNARK']
const RARITY_FLOOR = { common:5, uncommon:15, rare:25, epic:35, legendary:50 }
const EMOJI = { duck:'🦆', goose:'🪿', blob:'🫧', cat:'🐱', dragon:'🐉', octopus:'🐙', owl:'🦉', penguin:'🐧', turtle:'🐢', snail:'🐌', ghost:'👻', axolotl:'🦎', capybara:'🦫', cactus:'🌵', robot:'🤖', rabbit:'🐰', mushroom:'🍄', chonk:'🐖' }
const RARITY_STARS = { common:'★', uncommon:'★★', rare:'★★★', epic:'★★★★', legendary:'★★★★★' }

function mulberry32(seed) {
  let a = seed >>> 0
  return function() {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)] }
function rollRarity(rng) {
  let roll = rng() * 100
  for (const r of RARITIES) { roll -= RARITY_WEIGHTS[r]; if (roll < 0) return r }
  return 'common'
}
function rollStats(rng, rarity) {
  const floor = RARITY_FLOOR[rarity]
  const peak = pick(rng, STAT_NAMES)
  let dump = pick(rng, STAT_NAMES)
  while (dump === peak) dump = pick(rng, STAT_NAMES)
  const stats = {}
  for (const name of STAT_NAMES) {
    if (name === peak) stats[name] = Math.min(100, floor + 50 + Math.floor(rng() * 30))
    else if (name === dump) stats[name] = Math.max(1, floor - 10 + Math.floor(rng() * 15))
    else stats[name] = floor + Math.floor(rng() * 40)
  }
  return stats
}
function rollBuddy(uid, salt = DEFAULT_SALT) {
  const seed = Number(BigInt(Bun.hash(uid + salt)) & 0xffffffffn)
  const rng = mulberry32(seed)
  const rarity = rollRarity(rng)
  const species = pick(rng, SPECIES)
  const eye = pick(rng, EYES)
  const hat = rarity === 'common' ? 'none' : pick(rng, HATS)
  const shiny = rng() < 0.01
  const stats = rollStats(rng, rarity)
  return { rarity, species, eye, hat, shiny, stats }
}

function printBuddy(label, uid, salt) {
  const r = rollBuddy(uid, salt)
  const emoji = EMOJI[r.species] || '?'
  const shinyTag = r.shiny ? ' ✨SHINY' : ''
  const total = Object.values(r.stats).reduce((a, b) => a + b, 0)
  console.log(`${label}: ${uid}`)
  console.log(`  ${emoji} ${r.species} ${RARITY_STARS[r.rarity]}${shinyTag}  eye:${r.eye}  hat:${r.hat}  total:${total}`)
  for (const name of STAT_NAMES) {
    const val = r.stats[name]
    const bar = '█'.repeat(Math.floor(val / 5)) + '░'.repeat(20 - Math.floor(val / 5))
    console.log(`    ${name.padEnd(10)} ${bar} ${val}`)
  }
  console.log()
}

// --- CLI ---
const args = process.argv.slice(2)
const saltIdx = args.indexOf('--salt')
const salt = saltIdx >= 0 ? args[saltIdx + 1] : DEFAULT_SALT
const directUid = args.find(a => !a.startsWith('--') && a !== salt)

console.log(`Salt: ${salt}\n`)

if (directUid) {
  printBuddy('Input', directUid, salt)
} else {
  const configPath = path.join(os.homedir(), '.claude.json')
  if (!fs.existsSync(configPath)) { console.error('~/.claude.json not found'); process.exit(1) }
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))

  const accountUuid = config.oauthAccount?.accountUuid
  const userID = config.userID

  if (accountUuid) printBuddy('accountUuid (buddy uses this)', accountUuid, salt)
  if (userID) printBuddy('userID (fallback)', userID, salt)
  if (!accountUuid && !userID) { console.log('No accountUuid or userID found'); printBuddy('"anon"', 'anon', salt) }

  if (config.companion) {
    console.log(`Current companion: ${config.companion.name}`)
    console.log(`Hatched: ${new Date(config.companion.hatchedAt).toLocaleString()}`)
  }
}

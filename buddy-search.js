#!/usr/bin/env bun
// buddy-search.js — Search for Legendary buddy candidates
// Supports two modes: userID search (Method A) and salt search (Method B)
//
// Usage:
//   bun buddy-search.js [options]
//
// Modes:
//   (default)                  Search random userIDs that produce Legendary
//   --mode salt --uuid <id>    Search salts that make a specific UUID produce Legendary
//
// Filters:
//   --species <name>       Target species
//   --hat <name>           Target hat
//   --shiny                Require shiny
//   --min-stats <value>    Require ALL stats >= value (default: 80)
//   --count <number>       Results to find (default: 15)
//   --max <number>         Max iterations (default: 10000000)
//
// Examples:
//   bun buddy-search.js --species dragon --count 10
//   bun buddy-search.js --shiny --count 5
//   bun buddy-search.js --hat crown --min-stats 80
//   bun buddy-search.js --mode salt --uuid 9138edd7-a412-4934-9bd5-5cee5316f771

const crypto = require('crypto')

// --- Constants (must match Claude Code) ---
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

// --- PRNG (Mulberry32) ---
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
function rollBuddy(uid, salt = SALT) {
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

// --- CLI ---
const args = process.argv.slice(2)
function getArg(name) {
  const i = args.indexOf(name)
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null
}
function hasFlag(name) { return args.includes(name) }

const mode = getArg('--mode') || 'userid'
const uuid = getArg('--uuid')
const targetSpecies = getArg('--species')
const targetHat = getArg('--hat')
const wantShiny = hasFlag('--shiny')
const minStatsVal = getArg('--min-stats') ? parseInt(getArg('--min-stats')) : null
const count = parseInt(getArg('--count') || '15')
const max = parseInt(getArg('--max') || '10000000')

if (hasFlag('--help') || hasFlag('-h')) {
  console.log(`Usage: bun buddy-search.js [options]

Modes:
  (default)                  Search random userIDs (Method A)
  --mode salt --uuid <id>    Search salts for a specific UUID (Method B)

Filters:
  --species <name>   ${SPECIES.join(', ')}
  --hat <name>       ${HATS.join(', ')}
  --shiny            Require shiny
  --min-stats <val>  All stats >= value
  --count <n>        Results to find (default: 15)
  --max <n>          Max iterations (default: 10000000)`)
  process.exit(0)
}

if (targetSpecies && !SPECIES.includes(targetSpecies)) { console.error(`Unknown species: ${targetSpecies}`); process.exit(1) }
if (targetHat && !HATS.includes(targetHat)) { console.error(`Unknown hat: ${targetHat}`); process.exit(1) }
if (mode === 'salt' && !uuid) { console.error('--mode salt requires --uuid <accountUuid>'); process.exit(1) }

// --- Search ---
const SALT_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789-_'
const SALT_LEN = SALT.length  // must match original salt length

function randomSalt() {
  let s = ''
  for (let i = 0; i < SALT_LEN; i++) s += SALT_CHARS[Math.floor(Math.random() * SALT_CHARS.length)]
  return s
}

function matchesFilter(r) {
  if (r.rarity !== 'legendary') return false
  if (targetSpecies && r.species !== targetSpecies) return false
  if (targetHat && r.hat !== targetHat) return false
  if (wantShiny && !r.shiny) return false
  if (minStatsVal && !Object.values(r.stats).every(v => v >= minStatsVal)) return false
  return true
}

const filters = ['legendary']
if (targetSpecies) filters.push(`species=${targetSpecies}`)
if (targetHat) filters.push(`hat=${targetHat}`)
if (wantShiny) filters.push('shiny')
if (minStatsVal) filters.push(`all stats>=${minStatsVal}`)

console.log(`Mode: ${mode === 'salt' ? 'Salt search (Method B)' : 'UserID search (Method A)'}`)
if (mode === 'salt') console.log(`UUID: ${uuid}`)
console.log(`Filters: ${filters.join(', ')}`)
console.log(`Searching up to ${max.toLocaleString()} iterations for ${count} candidates...\n`)

const results = []
const startTime = Date.now()

for (let i = 0; i < max; i++) {
  let key, r
  if (mode === 'salt') {
    key = randomSalt()
    r = rollBuddy(uuid, key)
  } else {
    key = crypto.randomBytes(32).toString('hex')
    r = rollBuddy(key)
  }

  if (!matchesFilter(r)) continue

  const totalStats = Object.values(r.stats).reduce((a, b) => a + b, 0)
  results.push({ ...r, key, totalStats })

  if (results.length >= count) break
}

results.sort((a, b) => {
  if (a.shiny !== b.shiny) return b.shiny - a.shiny
  return b.totalStats - a.totalStats
})

const elapsed = ((Date.now() - startTime) / 1000).toFixed(1)
console.log(`Found ${results.length} candidate(s) in ${elapsed}s\n`)

const keyLabel = mode === 'salt' ? 'salt' : 'uid'
for (let i = 0; i < results.length; i++) {
  const r = results[i]
  const emoji = EMOJI[r.species] || '?'
  const shinyTag = r.shiny ? ' ✨SHINY' : ''
  console.log(`  ${String(i + 1).padStart(2)}. ${emoji} ${r.species} ${RARITY_STARS[r.rarity]}${shinyTag}  eye:${r.eye}  hat:${r.hat}  total:${r.totalStats}`)
  console.log(`      ${STAT_NAMES.map(n => `${n}=${r.stats[n]}`).join(' | ')}`)
  console.log(`      ${keyLabel}: ${r.key}`)
  console.log()
}

if (results.length === 0) {
  console.log('No matches found. Try relaxing filters or increasing --max.')
}

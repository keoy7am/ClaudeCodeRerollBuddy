#!/usr/bin/env bun
// buddy-patch.js — Method B: Patch buddy salt in Claude binary
//
// Usage:
//   bun buddy-patch.js <new-salt>       Patch the binary with a specific salt
//   bun buddy-patch.js                  Re-patch using salt from buddy.config.json
//   bun buddy-patch.js --restore        Restore binary from backup
//   bun buddy-patch.js --find-salt      Extract current salt from binary
//
// What this does:
//   1. Locates the Claude binary
//   2. Backs up binary → binary.bak
//   3. Replaces the buddy salt (same byte length)
//   4. Removes companion from ~/.claude.json to trigger re-hatch
//
// Note: Must redo after Claude Code updates (binary gets replaced).
// After updates: just run `bun buddy-patch.js` (reads salt from buddy.config.json)

const fs = require('fs')
const os = require('os')
const path = require('path')
const { findBinary, findSaltInBinary } = require('./buddy-lib')

const HOME = os.homedir()
const CONFIG_PATH = path.join(HOME, '.claude.json')

// --- CLI ---
const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  console.log(`Usage:
  bun buddy-patch.js <new-salt>     Patch binary with new salt (Method B)
  bun buddy-patch.js --restore      Restore binary from backup
  bun buddy-patch.js --find-salt    Show current salt in binary`)
  process.exit(0)
}

const binaryPath = findBinary()
if (!binaryPath) { console.error('❌ Claude binary not found'); process.exit(1) }
console.log(`Binary: ${binaryPath}`)

const bakPath = binaryPath + '.bak'

if (args.includes('--find-salt')) {
  const result = findSaltInBinary(binaryPath)
  if (result) {
    console.log(`Salt: "${result.salt}" (len=${result.salt.length}, offset=${result.offset})`)
  } else {
    console.log('❌ Salt not found in binary')
  }
  process.exit(0)
}

if (args.includes('--restore')) {
  if (!fs.existsSync(bakPath)) { console.error(`No backup at ${bakPath}`); process.exit(1) }
  fs.copyFileSync(bakPath, binaryPath)
  console.log(`✅ Restored binary from ${bakPath}`)
  process.exit(0)
}

// --- Patch ---
// Read salt: from CLI arg, or buddy.config.json, or error
let newSalt = args.find(a => !a.startsWith('--'))
if (!newSalt) {
  const buddyConfigPath = path.join(__dirname, 'buddy.config.json')
  if (fs.existsSync(buddyConfigPath)) {
    const buddyConfig = JSON.parse(fs.readFileSync(buddyConfigPath, 'utf-8'))
    if (buddyConfig.salt) {
      newSalt = buddyConfig.salt
      console.log(`Using salt from buddy.config.json: "${newSalt}"`)
    }
  }
}
if (!newSalt) { console.error('Usage: bun buddy-patch.js <new-salt>\nOr run buddy-init.js first to save salt to buddy.config.json'); process.exit(1) }

const saltInfo = findSaltInBinary(binaryPath)
if (!saltInfo) { console.error('❌ Cannot find salt in binary. Binary may have changed.'); process.exit(1) }

if (newSalt.length !== saltInfo.salt.length) {
  console.error(`❌ New salt must be exactly ${saltInfo.salt.length} chars (got ${newSalt.length})`)
  process.exit(1)
}

console.log(`Current salt: "${saltInfo.salt}"`)
console.log(`New salt:     "${newSalt}"`)

// Backup
if (!fs.existsSync(bakPath)) {
  fs.copyFileSync(binaryPath, bakPath)
  console.log(`✅ Backed up → ${bakPath}`)
} else {
  console.log(`ℹ️  Backup already exists at ${bakPath}`)
}

// Patch
const data = fs.readFileSync(binaryPath)
const oldBytes = Buffer.from(saltInfo.salt)
const newBytes = Buffer.from(newSalt)
let patched = Buffer.from(data)
let replacements = 0

let searchFrom = 0
while (true) {
  const idx = patched.indexOf(oldBytes, searchFrom)
  if (idx < 0) break
  newBytes.copy(patched, idx)
  replacements++
  searchFrom = idx + newBytes.length
}

if (patched.length !== data.length) {
  console.error('❌ FATAL: File size changed! Restoring backup...')
  fs.copyFileSync(bakPath, binaryPath)
  process.exit(1)
}

fs.writeFileSync(binaryPath, patched)
console.log(`✅ Patched ${replacements} occurrence(s)`)

// Clear companion
if (fs.existsSync(CONFIG_PATH)) {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'))
  delete config.companion
  delete config.companionMuted
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf-8')
  console.log('✅ Cleared companion from config')
}

// Verify
try {
  const { execSync } = require('child_process')
  const version = execSync('claude --version', { encoding: 'utf-8', timeout: 10000 }).trim()
  console.log(`✅ Binary verified: ${version}`)

  // Save patchState to buddy.config.json
  const buddyConfigPath = path.join(__dirname, 'buddy.config.json')
  if (fs.existsSync(buddyConfigPath)) {
    const stat = fs.statSync(binaryPath)
    const bc = JSON.parse(fs.readFileSync(buddyConfigPath, 'utf-8'))
    bc.patchState = {
      binaryPath,
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      patchedAt: new Date().toISOString(),
      claudeVersion: version
    }
    fs.writeFileSync(buddyConfigPath, JSON.stringify(bc, null, 2) + '\n', 'utf-8')
    console.log('✅ Patch state saved to buddy.config.json')
  }
} catch (e) {
  console.error('⚠️  Binary verification failed. Restoring backup...')
  fs.copyFileSync(bakPath, binaryPath)
  console.log('✅ Restored from backup')
  process.exit(1)
}

console.log(`
========================================
🎉 Method B applied!

Next steps:
  1. Restart Claude Code
  2. Type: /buddy  (companion re-hatches)
  3. Re-apply personality:
     bun buddy-localize.js
  4. Restart Claude Code again

⚠️ Every buddy change resets personality to English.
   Run buddy-localize.js after each change.

To restore binary:
  bun buddy-patch.js --restore

Auto-detect updates:
  bun buddy-persist.js --install
========================================`)

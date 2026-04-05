#!/usr/bin/env node
// buddy-lib.js — Shared utilities for buddy scripts
const fs = require('fs')
const os = require('os')
const path = require('path')

const KNOWN_SALT = 'friend-2026-401'

function findBinary() {
  const HOME = os.homedir()
  const candidates = [
    path.join(HOME, '.local', 'bin', 'claude.exe'),
    path.join(HOME, '.local', 'bin', 'claude'),
  ]
  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }
  try {
    const { execSync } = require('child_process')
    const result = execSync('where claude 2>nul || which claude 2>/dev/null',
      { encoding: 'utf-8', stdio: 'pipe' }).trim().split('\n')[0].trim()
    if (result && fs.existsSync(result)) return result
  } catch {}
  return null
}

function findSaltInBinary(binaryPath) {
  const data = fs.readFileSync(binaryPath)
  const pattern = Buffer.from(KNOWN_SALT)
  const idx = data.indexOf(pattern)
  if (idx >= 0) return { salt: KNOWN_SALT, offset: idx }
  const regex = /friend-\d{4}-\d{3}/g
  const text = data.toString('ascii')
  const match = regex.exec(text)
  if (match) return { salt: match[0], offset: match.index }
  return null
}

module.exports = { findBinary, findSaltInBinary, KNOWN_SALT }

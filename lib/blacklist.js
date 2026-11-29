/* 

                            Recode by Zora
   ================================================================
    Base      : noxXleys
    WhatsApp  : wa.me/6282124186488
    GitHub    : https://github.com/ZoraHost
    Instagram : https://www.instagram.com/frrwll/
    YouTube   : @ZoraHost
    Channel   : https://whatsapp.com/channel/0029VauzzBMCcW4irdRvCK0g

                                 NOTE
   ================================================================
    Copy, recode, rename, reupload diperbolehkan.
    Mohon Untuk Tidak Menghapus Watermark Di Dalam Kode Ini

             Terima kasih sudah menggunakan Nova Bot

*/

import fs from 'fs'
import path from 'path'

const BL_PATH = './lib/database/blacklist.json'
const DB_DIR = './lib/database'

function ensureDB() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true })
  if (!fs.existsSync(BL_PATH)) {
    fs.writeFileSync(BL_PATH, JSON.stringify({ users: [], groups: [] }, null, 2))
  }
}

function load() {
  ensureDB()
  try { return JSON.parse(fs.readFileSync(BL_PATH, 'utf-8')) } catch {
    return { users: [], groups: [] }
  }
}

function save(data) {
  ensureDB()
  fs.writeFileSync(BL_PATH, JSON.stringify(data, null, 2))
}

const norm = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')

export function isBlacklisted(jid) {
  const data = load()
  const clean = norm(jid)
  if (data.users.some(u => norm(u) === clean)) return 'user'
  if (data.groups.some(g => norm(g) === clean)) return 'group'
  return false
}

export function addBlacklist(jid, type = 'user') {
  const data = load()
  const clean = norm(jid)
  if (type === 'user') {
    if (!data.users.some(u => norm(u) === clean)) data.users.push(`${clean}@s.whatsapp.net`)
  } else {
    if (!data.groups.some(g => norm(g) === clean)) data.groups.push(`${clean}@g.us`)
  }
  save(data)
  return data
}

export function removeBlacklist(jid, type = 'user') {
  const data = load()
  const clean = norm(jid)
  if (type === 'user') data.users = data.users.filter(u => norm(u) !== clean)
  else data.groups = data.groups.filter(g => norm(g) !== clean)
  save(data)
  return data
}

export function getBlacklist() {
  return load()
}
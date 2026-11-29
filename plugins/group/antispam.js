import fs from 'fs'
import path from 'path'

const DB_DIR = './lib/database'
const DB_PATH = path.join(DB_DIR, 'antispam.json')

function ensureDB() {
    if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true })
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify({}, null, 2))
}

function loadDB() {
    ensureDB()
    try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8')) } catch { return {} }
}

function saveDB(db) {
    ensureDB()
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
}

export default {
    command: ['antispam'],

    run: async (nov4, m, ctx) => {
        const { reply, args, isGroup, isAdmins, isCreator, isOwner } = ctx

        if (!isGroup) return reply('❌ Fitur ini hanya untuk grup.')
        if (!isAdmins && !isCreator && !isOwner) return reply('❌ Khusus admin grup.')

        const chatId = m.chat
        const db = loadDB()
        const sub = (args[0] || '').toLowerCase()

        if (sub === 'on') {
            db[chatId] = { on: true, action: db[chatId]?.action || 'delete', limit: db[chatId]?.limit || 5 }
            saveDB(db)
            global.antispam[chatId] = true
            return reply('✅ Antispam → *ON*')
        }

        if (sub === 'off') {
            delete db[chatId]
            saveDB(db)
            delete global.antispam[chatId]
            return reply('❌ Antispam → *OFF*')
        }

        if (sub === 'action') {
            const val = (args[1] || '').toLowerCase()
            if (!['delete', 'kick'].includes(val)) {
                return reply('❌ Format: .antispam action delete/kick')
            }
            if (!db[chatId]) db[chatId] = { on: true, action: val, limit: 5 }
            else db[chatId].action = val
            saveDB(db)
            return reply(`✅ Aksi antispam → *${val.toUpperCase()}*`)
        }

        if (sub === 'limit') {
            const n = parseInt(args[1])
            if (!n || n < 2 || n > 20) return reply('❌ Format: .antispam limit 2-20')
            if (!db[chatId]) db[chatId] = { on: true, action: 'delete', limit: n }
            else db[chatId].limit = n
            saveDB(db)
            return reply(`✅ Limit antispam → *${n} pesan / 5 detik*`)
        }

        const current = db[chatId]

        return reply(
            `⚡ *Antispam Panel*\n\n` +
            `Status : ${current ? '✅ ON' : '❌ OFF'}\n` +
            `Aksi   : ${current ? (current.action === 'kick' ? 'Kick' : 'Hapus') : '-'}\n` +
            `Limit  : ${current ? `${current.limit} pesan / 5 detik` : '-'}\n\n` +
            `*Cara pakai:*\n` +
            `• .antispam on\n` +
            `• .antispam off\n` +
            `• .antispam action delete/kick\n` +
            `• .antispam limit 2-20`
        )
    }
}

global.spamTracker ??= new Map()

export function checkAntispam(chatId, sender, text) {
    const db = loadDB()
    const cfg = db[chatId]
    if (!cfg || !cfg.on) return null

    const limit = cfg.limit || 5
    const key = `${chatId}:${sender}`
    const now = Date.now()
    const windowMs = 5000

    const arr = (global.spamTracker.get(key) || []).filter(t => now - t < windowMs)
    arr.push(now)
    global.spamTracker.set(key, arr)

    if (arr.length >= limit) {
        global.spamTracker.delete(key)
        return { action: cfg.action || 'delete', count: arr.length }
    }

    return null
}
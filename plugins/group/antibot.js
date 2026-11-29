import fs from 'fs'
import path from 'path'

const DB_DIR = './lib/database'
const DB_PATH = path.join(DB_DIR, 'antibot.json')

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
    command: ['antibot'],

    run: async (nov4, m, ctx) => {
        const { reply, args, isGroup, isAdmins, isCreator, isOwner } = ctx

        if (!isGroup) return reply('❌ Fitur ini hanya untuk grup.')
        if (!isAdmins && !isCreator && !isOwner) return reply('❌ Khusus admin grup.')

        const chatId = m.chat
        const db = loadDB()
        const sub = (args[0] || '').toLowerCase()

        if (sub === 'on') {
            db[chatId] = { on: true, action: db[chatId]?.action || 'kick' }
            saveDB(db)
            return reply('✅ Antibot → *ON*')
        }

        if (sub === 'off') {
            delete db[chatId]
            saveDB(db)
            return reply('❌ Antibot → *OFF*')
        }

        if (sub === 'action') {
            const val = (args[1] || '').toLowerCase()
            if (!['kick', 'delete'].includes(val)) {
                return reply('❌ Format: .antibot action kick/delete')
            }
            if (!db[chatId]) db[chatId] = { on: true, action: val }
            else db[chatId].action = val
            saveDB(db)
            return reply(`✅ Aksi antibot → *${val.toUpperCase()}*`)
        }

        const current = db[chatId]

        return reply(
            `🤖 *Antibot Panel*\n\n` +
            `Status : ${current ? '✅ ON' : '❌ OFF'}\n` +
            `Aksi   : ${current ? (current.action === 'kick' ? 'Kick' : 'Hapus') : '-'}\n\n` +
            `*Cara pakai:*\n` +
            `• .antibot on\n` +
            `• .antibot off\n` +
            `• .antibot action kick/delete`
        )
    }
}

const BOT_PATTERNS = [
    /bot/i,
    /whatsapp.*bot/i,
    /wa.*bot/i,
    /assistant/i,
    /automated/i,
    /auto.*reply/i
]

export function checkAntibot(chatId, sender, pushName) {
    const db = loadDB()
    const cfg = db[chatId]
    if (!cfg || !cfg.on) return null

    const name = String(pushName || '')
    const isBot = BOT_PATTERNS.some(re => re.test(name))

    if (!isBot) return null
    return { action: cfg.action || 'kick', name }
}
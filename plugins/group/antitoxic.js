import fs from 'fs'
import path from 'path'

const DB_DIR = './lib/database'
const DB_PATH = path.join(DB_DIR, 'antitoxic.json')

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

const TOXIC_WORDS = [
    'anjing', 'anjg', 'bangsat', 'bgst', 'kontol', 'kntl', 'memek', 'mmk',
    'ngentot', 'ngentd', 'babi', 'kampret', 'tai', 'keparat', 'bajingan',
    'asu', 'jancok', 'jancuk', 'cok', 'peler', 'pler', 'itil'
]

export default {
    command: ['antitoxic'],

    run: async (nov4, m, ctx) => {
        const { reply, args, isGroup, isAdmins, isCreator, isOwner } = ctx

        if (!isGroup) return reply('❌ Fitur ini hanya untuk grup.')
        if (!isAdmins && !isCreator && !isOwner) return reply('❌ Khusus admin grup.')

        const chatId = m.chat
        const db = loadDB()
        const sub = (args[0] || '').toLowerCase()

        if (sub === 'on') {
            db[chatId] = { on: true, action: db[chatId]?.action || 'delete' }
            saveDB(db)
            global.antitoxic[chatId] = true
            return reply('✅ Antitoxic → *ON*')
        }

        if (sub === 'off') {
            delete db[chatId]
            saveDB(db)
            delete global.antitoxic[chatId]
            return reply('❌ Antitoxic → *OFF*')
        }

        if (sub === 'action') {
            const val = (args[1] || '').toLowerCase()
            if (!['delete', 'kick'].includes(val)) {
                return reply('❌ Format: .antitoxic action delete/kick')
            }
            if (!db[chatId]) db[chatId] = { on: true, action: val }
            else db[chatId].action = val
            saveDB(db)
            return reply(`✅ Aksi antitoxic → *${val.toUpperCase()}*`)
        }

        const current = db[chatId]

        return reply(
            `🚫 *Antitoxic Panel*\n\n` +
            `Status : ${current ? '✅ ON' : '❌ OFF'}\n` +
            `Aksi   : ${current ? (current.action === 'kick' ? 'Kick' : 'Hapus') : '-'}\n\n` +
            `*Cara pakai:*\n` +
            `• .antitoxic on\n` +
            `• .antitoxic off\n` +
            `• .antitoxic action delete/kick`
        )
    }
}

export function checkAntitoxic(chatId, text) {
    const db = loadDB()
    const cfg = db[chatId]
    if (!cfg || !cfg.on) return null

    const lower = (text || '').toLowerCase()
    const found = TOXIC_WORDS.some(w => {
        const re = new RegExp(`(^|[^a-z])${w}([^a-z]|$)`, 'i')
        return re.test(lower)
    })

    if (!found) return null
    return { action: cfg.action || 'delete', word: 'toxic' }
}
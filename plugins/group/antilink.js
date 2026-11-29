import fs from 'fs'
import path from 'path'

const DB_DIR = './lib/database'
const DB_PATH = path.join(DB_DIR, 'antilink.json')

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

const LINK_REGEX_WA = /(chat\.whatsapp\.com\/[A-Za-z0-9]+)/gi
const LINK_REGEX_SALURAN = /(whatsapp\.com\/channel\/[A-Za-z0-9]+)/gi
const LINK_REGEX_ALL = /(https?:\/\/[^\s]+)|(www\.[^\s]+)/gi

function getRegex(type) {
    if (type === 'wa') return LINK_REGEX_WA
    if (type === 'saluran') return LINK_REGEX_SALURAN
    return LINK_REGEX_ALL
}

export default {
    command: ['antilink'],

    run: async (nov4, m, ctx) => {
        const { reply, args, isGroup, isAdmins, isCreator, isOwner } = ctx

        if (!isGroup) return reply('❌ Fitur ini hanya untuk grup.')
        if (!isAdmins && !isCreator && !isOwner) return reply('❌ Khusus admin grup.')

        const chatId = m.chat
        const db = loadDB()
        const sub = (args[0] || '').toLowerCase()

        if (sub === 'wa') {
            db[chatId] = { type: 'wa', action: db[chatId]?.action || 'delete' }
            saveDB(db)
            return reply('✅ Antilink → *Link Grup WhatsApp* saja')
        }

        if (sub === 'saluran') {
            db[chatId] = { type: 'saluran', action: db[chatId]?.action || 'delete' }
            saveDB(db)
            return reply('✅ Antilink → *Link Saluran WhatsApp* saja')
        }

        if (sub === 'all') {
            db[chatId] = { type: 'all', action: db[chatId]?.action || 'delete' }
            saveDB(db)
            return reply('✅ Antilink → *Semua Link*')
        }

        if (sub === 'off') {
            delete db[chatId]
            saveDB(db)
            return reply('❌ Antilink → *OFF*')
        }

        if (sub === 'action') {
            const val = (args[1] || '').toLowerCase()
            if (!['delete', 'kick'].includes(val)) {
                return reply('❌ Format: .antilink action delete/kick')
            }
            if (!db[chatId]) db[chatId] = { type: 'all', action: val }
            else db[chatId].action = val
            saveDB(db)
            return reply(`✅ Aksi antilink → *${val.toUpperCase()}*`)
        }

        const current = db[chatId]

        return reply(
            `🔗 *Antilink Panel*\n\n` +
            `Status : ${current ? '✅ ON' : '❌ OFF'}\n` +
            `Tipe   : ${current ? (current.type === 'wa' ? 'Link Grup WA' : current.type === 'saluran' ? 'Link Saluran WA' : 'Semua Link') : '-'}\n` +
            `Aksi   : ${current ? (current.action === 'kick' ? 'Kick' : 'Hapus') : '-'}\n\n` +
            `*Cara pakai:*\n` +
            `• .antilink wa\n` +
            `• .antilink saluran\n` +
            `• .antilink all\n` +
            `• .antilink off\n` +
            `• .antilink action delete/kick`
        )
    }
}

export function checkAntilink(chatId, text) {
    const db = loadDB()
    const cfg = db[chatId]
    if (!cfg) return null

    const regex = getRegex(cfg.type)
    regex.lastIndex = 0
    if (!regex.test(text)) return null

    return { action: cfg.action || 'delete', type: cfg.type || 'all' }
}
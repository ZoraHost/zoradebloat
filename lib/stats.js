import fs from 'fs'

const STATS_PATH = './lib/database/stats.json'
const DB_DIR = './lib/database'

function ensureDB() {
    if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true })
    if (!fs.existsSync(STATS_PATH)) {
        const init = { commands: {}, groups: {}, users: {}, startedAt: Date.now() }
        fs.writeFileSync(STATS_PATH, JSON.stringify(init, null, 2))
    }
}

function load() {
    ensureDB()
    try {
        const data = JSON.parse(fs.readFileSync(STATS_PATH, 'utf-8'))
        if (!data || typeof data !== 'object') return { commands: {}, groups: {}, users: {}, startedAt: Date.now() }
        if (!data.commands || typeof data.commands !== 'object') data.commands = {}
        if (!data.groups || typeof data.groups !== 'object') data.groups = {}
        if (!data.users || typeof data.users !== 'object') data.users = {}
        if (!data.startedAt) data.startedAt = Date.now()
        return data
    } catch {
        return { commands: {}, groups: {}, users: {}, startedAt: Date.now() }
    }
}

function save(data) {
    ensureDB()
    try {
        fs.writeFileSync(STATS_PATH, JSON.stringify(data, null, 2))
    } catch {}
}

function normUser(sender) {
    return String(sender || '').split('@')[0].replace(/[^0-9]/g, '')
}

export function recordCommand(command, chatId, sender) {
    if (!command) return
    try {
        const data = load()
        data.commands[command] = (data.commands[command] || 0) + 1

        if (chatId && chatId.endsWith('@g.us')) {
            if (!data.groups[chatId]) {
                data.groups[chatId] = { messages: 0, commands: 0, warns: 0, name: '' }
            }
            data.groups[chatId].commands = (data.groups[chatId].commands || 0) + 1
        }

        const user = normUser(sender)
        if (user) {
            if (!data.users[user]) data.users[user] = { commands: 0, warns: 0 }
            data.users[user].commands = (data.users[user].commands || 0) + 1
        }

        save(data)
    } catch {}
}

export function recordMessage(chatId, sender) {
    if (!chatId || !chatId.endsWith('@g.us')) return
    try {
        const data = load()
        if (!data.groups[chatId]) {
            data.groups[chatId] = { messages: 0, commands: 0, warns: 0, name: '' }
        }
        data.groups[chatId].messages = (data.groups[chatId].messages || 0) + 1
        save(data)
    } catch {}
}

export function recordWarn(chatId, sender) {
    try {
        const data = load()

        if (chatId && chatId.endsWith('@g.us')) {
            if (!data.groups[chatId]) {
                data.groups[chatId] = { messages: 0, commands: 0, warns: 0, name: '' }
            }
            data.groups[chatId].warns = (data.groups[chatId].warns || 0) + 1
        }

        const user = normUser(sender)
        if (user) {
            if (!data.users[user]) data.users[user] = { commands: 0, warns: 0 }
            data.users[user].warns = (data.users[user].warns || 0) + 1
        }

        save(data)
    } catch {}
}

export function setGroupName(chatId, name) {
    try {
        const data = load()
        if (data.groups[chatId]) {
            data.groups[chatId].name = name || ''
            save(data)
        }
    } catch {}
}

export function getSummary() {
    const data = load()

    const commands = data.commands || {}
    const groups = data.groups || {}
    const users = data.users || {}

    const topCommands = Object.entries(commands)
        .sort((a, b) => (b[1] || 0) - (a[1] || 0))
        .slice(0, 10)

    const topGroups = Object.entries(groups)
        .sort((a, b) => {
            const totalA = (a[1]?.messages || 0) + (a[1]?.commands || 0)
            const totalB = (b[1]?.messages || 0) + (b[1]?.commands || 0)
            return totalB - totalA
        })
        .slice(0, 5)

    const topUsers = Object.entries(users)
        .sort((a, b) => (b[1]?.commands || 0) - (a[1]?.commands || 0))
        .slice(0, 5)

    const totalCommands = Object.values(commands).reduce((a, b) => a + (Number(b) || 0), 0)
    const totalMessages = Object.values(groups).reduce((a, b) => a + (b?.messages || 0), 0)
    const totalWarns = Object.values(groups).reduce((a, b) => a + (b?.warns || 0), 0)

    return {
        startedAt: data.startedAt || Date.now(),
        totalCommands,
        totalMessages,
        totalWarns,
        totalGroups: Object.keys(groups).length,
        totalUsers: Object.keys(users).length,
        topCommands,
        topGroups,
        topUsers
    }
}

export function getGroupStats(chatId) {
    const data = load()
    return data.groups[chatId] || null
}

export function getUserStats(sender) {
    const data = load()
    const user = normUser(sender)
    return data.users[user] || null
}

export function getCommandStats(command) {
    const data = load()
    return data.commands[command] || 0
}

export function resetStats() {
    const init = { commands: {}, groups: {}, users: {}, startedAt: Date.now() }
    save(init)
    return init
}
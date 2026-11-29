export default {
    command: ['rate'],

    run: async (nov4, m, ctx) => {
        const { reply, args } = ctx

        const target = m.mentionedJid?.[0] || m.quoted?.sender || (args[0] ? args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net' : null)
        if (!target) return reply('Tag user atau reply pesan user.')

        const userId = target.split('@')[0]
        const rate = Math.floor(Math.random() * 101)

        let emoji = '😐'
        if (rate >= 90) emoji = '🔥'
        else if (rate >= 70) emoji = '😍'
        else if (rate >= 50) emoji = '😊'
        else if (rate >= 30) emoji = '😐'
        else emoji = '😴'

        return reply(`⭐ *Rate*\n\n@${userId}: ${rate}/100 ${emoji}`)
    }
}
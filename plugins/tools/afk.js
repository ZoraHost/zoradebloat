export default {
    command: ['afk'],

    run: async (nov4, m, ctx) => {
        const { text, reply, sender, pushname } = ctx

        const reason = text || 'Tanpa alasan'

        global.afk.set(sender, {
            reason,
            time: Date.now()
        })

        await reply(
            `😴 *AFK Mode Aktif*\n\n` +
            `👤 ${pushname}\n` +
            `📝 ${reason}\n\n` +
            `_Bot akan memberitahu orang yang mention kamu._`
        )
    }
}
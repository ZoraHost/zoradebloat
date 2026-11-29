import { addExif } from '../../lib/exif.js'

export default {
    command: ['swm', 'setwm'],

    run: async (nov4, m, ctx) => {
        const { text, reply, isCreator } = ctx

        const quoted = m.quoted ? m.quoted : m
        const mime = (quoted.msg || quoted).mimetype || ''

        if (!/webp/.test(mime)) {
            return reply(
                `Reply sticker dengan caption:\n` +
                `*.swm <packname>|<author>*\n\n` +
                `Contoh: *.swm Zora|Nova Bot*`
            )
        }

        // Hanya creator yang bisa ganti, atau semua user? Pilih salah satu:
        // if (!isCreator) return reply('❌ Khusus owner.')

        if (!text || !text.includes('|')) {
            return reply('Format: *.swm packname|author*')
        }

        const [packname, author] = text.split('|').map(v => v.trim())

        await reply('⏳ Mengganti watermark...')

        try {
            const media = await nov4.downloadMediaMessage(quoted)
            if (!media || !media.length) return reply('❌ Gagal download sticker.')

            const sticker = await addExif(media, packname, author)

            await nov4.sendMessage(m.chat, {
                sticker
            }, { quoted: m })

        } catch (e) {
            console.error('[SWM]', e)
            reply(`❌ Gagal: ${e.message}`)
        }
    }
}
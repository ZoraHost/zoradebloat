import fs from 'fs'
import path from 'path'
import os from 'os'
import { bratVid } from 'brat-canvas/video'
import { videoToWebp, addExif } from '../../lib/exif.js'
import '../../settings.js'

export default {
    command: ['bratvid', 'bvid'],

    run: async (nov4, m, ctx) => {
        const { reply, prefix, text } = ctx

        if (!text) {
            return reply(
                `🎬 *ʙʀᴀᴛ ᴀɴɪᴍᴀᴛᴇᴅ*\n\n` +
                `> Masukkan teks\n\n` +
                `\`Contoh: ${prefix}bratvid Hai semua\``
            )
        }

        await nov4.sendMessage(m.chat, { react: { text: '🕕', key: m.key } }).catch(() => {})

        try {
            const tempFile = path.join(os.tmpdir(), `brat-${Date.now()}.mp4`)

            const buffer = await bratVid(text, {
                outputFormat: 'mp4'
            })

            await fs.promises.writeFile(tempFile, buffer)

            const videoBuf = await fs.promises.readFile(tempFile)

            const webpBuf = await videoToWebp(videoBuf)

            const packName = global.packName || 'Nova'
            const author = global.author || 'Zora'

            const stickerBuf = await addExif(webpBuf, packName, author, ['🎬'])

            await nov4.sendMessage(m.chat, { sticker: stickerBuf }, { quoted: m })

            await fs.promises.unlink(tempFile).catch(() => {})

            await nov4.sendMessage(m.chat, { react: { text: '✅', key: m.key } }).catch(() => {})

        } catch (error) {
            console.error('[BRATVID]', error)

            await nov4.sendMessage(m.chat, { react: { text: '☢', key: m.key } }).catch(() => {})

            reply(
                `☢ *Gagal membuat sticker brat animated*\n\n` +
                `> ${error.message}\n\n` +
                `_Coba lagi atau periksa teks yang kamu masukkan._`
            )
        }
    }
}
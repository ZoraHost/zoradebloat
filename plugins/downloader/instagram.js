import instagram from '../../scrape/downloader/instagram.js'

export default {
    command: ['instagram', 'igdl', 'ig'],

    run: async (nov4, m, ctx) => {
        const { text, reply } = ctx

        if (!text) {
            return reply(
                `📥 *Instagram Downloader*\n\n` +
                `Kirim link post/reel Instagram.\n\n` +
                `Contoh:\n` +
                `*.ig https://www.instagram.com/p/xxxxx/*\n` +
                `*.ig https://www.instagram.com/reel/xxxxx/*`
            )
        }

        if (!text.includes('instagram.com')) {
            return reply('❌ Link Instagram tidak valid.')
        }

        await reply('⏳ Mengunduh media... (bisa 10-30 detik)')

        try {
            const { media, method } = await instagram(text)

            if (!media.length) return reply('❌ Media tidak ditemukan.')

            for (const item of media) {
                if (item.type === 'video') {
                    await nov4.sendMessage(m.chat, {
                        video: { url: item.url },
                        caption: '✅ Instagram Video'
                    }, { quoted: m })
                } else {
                    await nov4.sendMessage(m.chat, {
                        image: { url: item.url },
                        caption: '✅ Instagram Photo'
                    }, { quoted: m })
                }

                await new Promise(r => setTimeout(r, 1500))
            }

            console.log(`[IGDL] sukses via ${method}`)

        } catch (e) {
            console.error('[IGDL]', e.message)
            reply(`❌ Gagal: ${e.message}`)
        }
    }
}
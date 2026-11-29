import axios from 'axios'
import FormData from 'form-data'

async function uploadCatbox(buffer, filename) {
    const form = new FormData()
    form.append('reqtype', 'fileupload')
    form.append('fileToUpload', buffer, { filename })

    const { data } = await axios.post('https://catbox.moe/user/api.php', form, {
        headers: form.getHeaders(),
        timeout: 60000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity
    })

    const url = String(data).trim()
    if (!/^https?:\/\//i.test(url)) throw new Error('Catbox gagal')
    return url
}

async function upload0x0(buffer, filename) {
    const form = new FormData()
    form.append('file', buffer, { filename })

    const { data } = await axios.post('https://0x0.st', form, {
        headers: {
            ...form.getHeaders(),
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        timeout: 60000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity
    })

    const url = String(data).trim()
    if (!/^https?:\/\//i.test(url)) throw new Error('0x0 gagal')
    return url
}

async function uploadTmpfiles(buffer, filename) {
    const form = new FormData()
    form.append('file', buffer, { filename })

    const { data } = await axios.post('https://tmpfiles.org/api/v1/upload', form, {
        headers: form.getHeaders(),
        timeout: 60000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity
    })

    const url = data?.data?.url
    if (!url) throw new Error('Tmpfiles gagal')
    return url.replace('tmpfiles.org/', 'tmpfiles.org/dl/')
}

async function uploadUguu(buffer, filename) {
    const form = new FormData()
    form.append('files[]', buffer, { filename })

    const { data } = await axios.post('https://uguu.se/upload.php', form, {
        headers: {
            ...form.getHeaders(),
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        timeout: 60000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity
    })

    const url = data?.files?.[0]?.url
    if (!url) throw new Error('Uguu gagal')
    return url
}

async function uploadFile(buffer, filename) {
    const services = [
        { name: 'catbox', fn: uploadCatbox },
        { name: '0x0', fn: upload0x0 },
        { name: 'tmpfiles', fn: uploadTmpfiles },
        { name: 'uguu', fn: uploadUguu }
    ]

    const errors = []

    for (const s of services) {
        try {
            const url = await s.fn(buffer, filename)
            return { url, service: s.name }
        } catch (e) {
            errors.push(`${s.name}: ${e.message}`)
        }
    }

    throw new Error(`Semua layanan gagal → ${errors.join(' | ')}`)
}

export default {
    command: ['tourl', 'upload', 'url'],

    run: async (nov4, m, ctx) => {
        const { reply, prefix, command, text } = ctx

        const quotedMsg =
            m.quoted?.message ||
            m.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
            m.message?.imageMessage?.contextInfo?.quotedMessage ||
            m.message?.videoMessage?.contextInfo?.quotedMessage ||
            m.message?.documentMessage?.contextInfo?.quotedMessage ||
            m.message?.audioMessage?.contextInfo?.quotedMessage ||
            m.message?.stickerMessage?.contextInfo?.quotedMessage ||
            null

        const qType = quotedMsg ? Object.keys(quotedMsg)[0] : ''
        const qInner = quotedMsg?.[qType] || {}
        const qMime = qInner?.mimetype || ''

        const hasMedia = quotedMsg && /image|video|audio|document|sticker/i.test(qType)
        const hasOwnMedia = /image|video|audio|document|sticker/i.test(m.mtype || '')
        const hasText = text && text.trim().length > 0

        if (!hasMedia && !hasOwnMedia && !hasText) {
            const btn = nov4.button()
                .setBody(
                    `📤 *Upload to URL*\n\n` +
                    `> Upload gambar/video/audio/file/teks ke URL publik`
                )
                .setFooter('© Nova Bot')

            btn.addReply('📋 Contoh: Reply Media', '.tourl')

            return btn.send(m.chat, { quoted: m })
        }

        await nov4.sendMessage(m.chat, { react: { text: '⏳', key: m.key } }).catch(() => {})

        try {
            let buffer, filename, mime

            if (hasMedia) {
                const target = hasOwnMedia ? m : m.quoted
                buffer = await nov4.downloadMediaMessage(target)
                mime = qMime || m.mimetype || ''
                filename = `nova_${Date.now()}.${(mime.split('/')[1] || 'bin').split(';')[0]}`
            } else if (hasOwnMedia) {
                buffer = await nov4.downloadMediaMessage(m)
                mime = m.mimetype || ''
                filename = `nova_${Date.now()}.${(mime.split('/')[1] || 'bin').split(';')[0]}`
            } else {
                buffer = Buffer.from(text, 'utf-8')
                filename = `nova_${Date.now()}.txt`
                mime = 'text/plain'
            }

            if (!buffer || !buffer.length) {
                await nov4.sendMessage(m.chat, { react: { text: '❌', key: m.key } }).catch(() => {})
                return reply('❌ Gagal download media.')
            }

            if (buffer.length > 200 * 1024 * 1024) {
                await nov4.sendMessage(m.chat, { react: { text: '❌', key: m.key } }).catch(() => {})
                return reply('❌ File terlalu besar (max 200 MB).')
            }

            const sizeMB = (buffer.length / 1024 / 1024).toFixed(2)
            const { url, service } = await uploadFile(buffer, filename)

            await nov4.sendMessage(m.chat, { react: { text: '✅', key: m.key } }).catch(() => {})

            const btn = nov4.button()
                .setBody(
                    `✅ *Upload Berhasil*\n\n` +
                    `┃ Service : ${service}\n` +
                    `┃ Size    : ${sizeMB} MB\n` +
                    `┃ URL     : ${url}`
                )
                .setFooter('© Nova Bot')

            btn.addCopy('📋 Copy Link', url)
            btn.addUrl('🔗 Buka Link', url, true)

            return btn.send(m.chat, { quoted: m })

        } catch (e) {
            console.error('[TOURL]', e.message)
            await nov4.sendMessage(m.chat, { react: { text: '❌', key: m.key } }).catch(() => {})
            reply(`❌ Gagal upload: ${e.message}`)
        }
    }
}
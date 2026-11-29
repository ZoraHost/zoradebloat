import fs from 'fs'
import { proto } from 'axleys'
import { randomBytes, createCipheriv, createHmac, createHash, hkdfSync } from 'node:crypto'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { addExif } from '../../lib/exif.js'
import '../../settings.js'

const FALLBACK_STICKER = './lib/media/thumb.jpg'
const MAX_SEC = 10

const HKDF = {
    audio: 'WhatsApp Audio Keys',
    sticker: 'WhatsApp Image Keys'
}

const varint = (n) => {
    const o = []
    while (n > 127) {
        o.push((n % 128) | 128)
        n = Math.floor(n / 128)
    }
    o.push(n)
    return Buffer.from(o)
}

const ld = (field, body) => Buffer.concat([varint(field * 8 + 2), varint(body.length), body])

const mediaDomainInfo = (key) => ld(74, Buffer.concat([Buffer.from([0x08, 0x01]), ld(2, key)]))

const runFFmpeg = (args, input) => new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args)
    const out = []
    let err = ''

    p.stdout.on('data', d => out.push(d))
    p.stderr.on('data', d => err += d)
    p.on('error', reject)
    p.on('close', code => {
        if (code !== 0) return reject(new Error(err.slice(-500)))
        resolve(Buffer.concat(out))
    })

    p.stdin.on('error', () => {})
    p.stdin.end(input)
})

const toOpus = (input) => runFFmpeg([
    '-v', 'info',
    '-i', 'pipe:0',
    '-vn',
    '-map_metadata', '-1',
    '-c:a', 'libopus',
    '-b:a', '64k',
    '-ar', '48000',
    '-ac', '1',
    '-f', 'ogg',
    'pipe:1'
], input)

const toWebp = (input) => runFFmpeg([
    '-v', 'error',
    '-i', 'pipe:0',
    '-frames:v', '1',
    '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
    '-c:v', 'libwebp',
    '-f', 'webp',
    'pipe:1'
], input)

const toAnimatedWebp = (input) => runFFmpeg([
    '-v', 'error',
    '-i', 'pipe:0',
    '-vf', 'scale=320:320:force_original_aspect_ratio=decrease,fps=12,format=rgba,pad=320:320:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
    '-c:v', 'libwebp', '-q:v', '45', '-loop', '0', '-an',
    '-f', 'webp',
    'pipe:1'
], input)

const parseWebp = (b) => {
    if (b.length < 30 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null

    const chunk = b.toString('ascii', 12, 16)

    if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, isAnimated: false }
    if (chunk === 'VP8L') {
        return {
            width: 1 + (b[21] | ((b[22] & 0x3f) << 8)),
            height: 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 0x0f) << 10)),
            isAnimated: false
        }
    }
    if (chunk === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3), isAnimated: (b[20] & 2) !== 0 }
    return null
}

const upload = async (nov4, plain, kind) => {
    const mediaKey = randomBytes(32)
    const k = Buffer.from(hkdfSync('sha256', mediaKey, Buffer.alloc(32), HKDF[kind], 112))

    const iv = k.subarray(0, 16)
    const cipher = createCipheriv('aes-256-cbc', k.subarray(16, 48), iv)
    const enc = Buffer.concat([cipher.update(plain), cipher.final()])
    const mac = createHmac('sha256', k.subarray(48, 80)).update(iv).update(enc).digest().subarray(0, 10)

    const file = Buffer.concat([enc, mac])
    const fileEncSha256 = createHash('sha256').update(file).digest()
    const tmp = join(tmpdir(), `enc_${randomBytes(8).toString('hex')}`)

    fs.writeFileSync(tmp, file)
    const res = await nov4.waUploadToServer(tmp, {
        fileEncSha256B64: fileEncSha256.toString('base64'),
        mediaType: kind
    }).catch(() => null)

    try { fs.unlinkSync(tmp) } catch {}
    if (!res?.directPath) return null

    return {
        url: res.mediaUrl || `https://mmg.whatsapp.net${res.directPath}`,
        directPath: res.directPath,
        mediaKey,
        fileEncSha256,
        fileSha256: createHash('sha256').update(plain).digest(),
        fileLength: plain.length,
        mediaKeyTimestamp: Math.floor(Date.now() / 1000)
    }
}

let sendQueue = Promise.resolve()

const relayWithRawField = (nov4, chat, payload) => {
    const run = async () => {
        const originalEncode = proto.Message.encode
        proto.Message.encode = function (msg, w) {
            const out = originalEncode.call(this, msg, w)
            if (msg?.__raw) for (const [f, body] of msg.__raw) out.uint32(f * 8 + 2).bytes(body)
            return out
        }
        return nov4.relayMessage(chat, payload, {}).finally(() => {
            proto.Message.encode = originalEncode
        })
    }
    const task = sendQueue.then(run, run)
    sendQueue = task.catch(() => {})
    return task
}

const buildPayload = (a, s, mimetype, webp) => {
    const audioBytes = Buffer.concat([
        Buffer.from(proto.Message.AudioMessage.encode(proto.Message.AudioMessage.create({
            url: a.url,
            mimetype,
            fileSha256: a.fileSha256,
            fileEncSha256: a.fileEncSha256,
            fileLength: a.fileLength,
            mediaKey: a.mediaKey,
            directPath: a.directPath,
            mediaKeyTimestamp: a.mediaKeyTimestamp
        })).finish()),
        ld(17, mediaDomainInfo(a.mediaKey))
    ])

    const stickerBase = Buffer.concat([
        Buffer.from(proto.Message.StickerMessage.encode(proto.Message.StickerMessage.create({
            url: s.url,
            fileSha256: s.fileSha256,
            fileEncSha256: s.fileEncSha256,
            mediaKey: s.mediaKey,
            mimetype: 'image/webp',
            height: webp.height,
            width: webp.width,
            directPath: s.directPath,
            fileLength: s.fileLength,
            mediaKeyTimestamp: s.mediaKeyTimestamp,
            isAnimated: webp.isAnimated,
            stickerSentTs: Date.now()
        })).finish()),
        ld(17, Buffer.concat([mediaDomainInfo(s.mediaKey), ld(82, varint(13001))]))
    ])

    const futureProofBody = ld(1, ld(26, Buffer.concat([stickerBase, ld(26, audioBytes)])))

    const payload = proto.Message.create({ messageContextInfo: { messageSecret: randomBytes(32) } })
    payload.__raw = [[134, futureProofBody]]
    return payload
}

const downloadMedia = async (nov4, msg) => {
    try {
        return await nov4.downloadMediaMessage(msg)
    } catch {
        return null
    }
}

const isVideo = (x) => /video/.test((x?.msg || x)?.mimetype || '')

const audioOpus = async (nov4, quoted) => {
    if (!quoted) return null
    const raw = await downloadMedia(nov4, quoted)
    if (!raw) return null
    const audio = Buffer.from(raw)
    const opus = audio.subarray(0, 4).toString('ascii') === 'OggS'
        ? audio
        : await toOpus(audio).catch(() => null)
    return opus?.length ? opus : null
}

const fromVideo = async (nov4, src, audioMsg) => {
    if (((src.msg || src).seconds || 0) > MAX_SEC) {
        return { error: `❌ Maksimal durasi video ${MAX_SEC} detik!` }
    }

    const raw = await downloadMedia(nov4, src)
    if (!raw) return { error: '❌ Gagal download video.' }

    const video = Buffer.from(raw)
    let opus

    if (audioMsg) {
        opus = await audioOpus(nov4, audioMsg)
        if (!opus) return { error: '❌ Gagal memproses audio.' }
    } else {
        opus = await toOpus(video).catch(() => null)
        if (!opus?.length) {
            return { error: '⚠️ Video/GIF ini tidak punya suara. Kirim sambil reply audio untuk menambahkan suara.' }
        }
    }

    return { opus, stickerBuf: await toAnimatedWebp(video) }
}

const fromImage = async (nov4, m) => {
    const ownMime = (m.msg || m).mimetype || ''
    let imageBuf = null

    if (/image|webp/.test(ownMime)) {
        const raw = await downloadMedia(nov4, m)
        if (raw) imageBuf = Buffer.from(raw)
    }

    if (!imageBuf && fs.existsSync(FALLBACK_STICKER)) {
        imageBuf = fs.readFileSync(FALLBACK_STICKER)
    }

    if (!imageBuf) return { error: '❌ Kirim gambar dengan caption command sambil reply audio.' }

    const opus = await audioOpus(nov4, m.quoted)
    if (!opus) return { error: '❌ Gagal download audio.' }

    return { opus, stickerBuf: await toWebp(imageBuf) }
}

export default {
    command: ['saudio', 'saud', 'audiosticker', 'audsticker', 'stikaudio'],

    run: async (nov4, m, ctx) => {
        const { reply, prefix, command, q } = ctx

        const quotedMsg =
            m.quoted?.message ||
            m.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
            m.message?.imageMessage?.contextInfo?.quotedMessage ||
            m.message?.videoMessage?.contextInfo?.quotedMessage ||
            m.message?.stickerMessage?.contextInfo?.quotedMessage ||
            null

        const quotedType = quotedMsg ? Object.keys(quotedMsg)[0] : ''
        const hasAudio = quotedType === 'audioMessage' || quotedType === 'pttMessage'

        const videoSrc = isVideo(m) ? m : !hasAudio && isVideo(m.quoted) ? m.quoted : null

        if (!videoSrc && !hasAudio) {
            return reply(
                `*${prefix + command}* punya 3 cara:\n` +
                `• Kirim/reply video dengan caption *${prefix + command}* (suara diambil dari video)\n` +
                `• Kirim GIF dengan caption *${prefix + command}* sambil reply audio\n` +
                `• Kirim gambar dengan caption *${prefix + command}* sambil reply audio`
            )
        }

        await nov4.sendMessage(m.chat, { react: { text: '⏳', key: m.key } }).catch(() => {})

        const result = videoSrc
            ? await fromVideo(nov4, videoSrc, hasAudio ? m.quoted : null)
            : await fromImage(nov4, m)

        const { opus, stickerBuf, error } = result

        if (error) {
            await nov4.sendMessage(m.chat, { react: { text: '❌', key: m.key } }).catch(() => {})
            return reply(error)
        }

        // =============== { Add Exif (watermark) } =============== //
        let finalSticker = stickerBuf
        try {
            const packName = global.packName || global.botName || 'Nova'
            const author = global.author || 'Zora'
            const exifBuf = await addExif(stickerBuf, packName, author, ['🤖'])
            if (exifBuf?.length) finalSticker = exifBuf
        } catch (e) {
            console.warn('[SAUDIO] addExif gagal, pakai sticker polos:', e.message)
        }

        const webp = parseWebp(finalSticker)
        if (!webp) {
            await nov4.sendMessage(m.chat, { react: { text: '❌', key: m.key } }).catch(() => {})
            return reply('❌ Gambar tidak valid.')
        }

        const [a, s] = await Promise.all([
            upload(nov4, opus, 'audio'),
            upload(nov4, finalSticker, 'sticker')
        ])

        if (!a || !s) {
            await nov4.sendMessage(m.chat, { react: { text: '❌', key: m.key } }).catch(() => {})
            return reply('❌ Gagal mengunggah audio atau stiker.')
        }

        await relayWithRawField(nov4, m.chat, buildPayload(a, s, 'audio/ogg; codecs=opus', webp))

        if (q?.trim()) {
            await nov4.sendMessage(m.chat, { text: q.trim() }, { quoted: m })
        }

        await nov4.sendMessage(m.chat, { react: { text: '✅', key: m.key } }).catch(() => {})
    }
}
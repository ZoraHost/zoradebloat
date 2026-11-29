import { downloadContentFromMessage } from 'axleys'

const sleep = (ms) => new Promise(r => setTimeout(r, ms))

export default {
  command: ['broadcast', 'bc'],

  help: {
    desc: 'Broadcast teks/media ke semua grup (owner only)',
    usage: '.bc <teks> / .bc (reply media) <caption>',
    example: '.bc Info: maintenance jam 12'
  },

  run: async (nov4, m, ctx) => {
    const { text, reply, isCreator, isOwner } = ctx
    if (!isCreator && !isOwner) return reply('❌ Khusus owner.')

    const quoted = m.quoted
    const mime = quoted ? ((quoted.msg || quoted).mimetype || '') : ''
    const isImage = /image/.test(mime)
    const isVideo = /video/.test(mime)
    const isAudio = /audio/.test(mime)

    let payload = null
    let mediaType = null

    if (quoted && (isImage || isVideo || isAudio)) {
      try {
        mediaType = isImage ? 'image' : isVideo ? 'video' : 'audio'
        const stream = await downloadContentFromMessage(quoted.msg, mediaType)
        let buffer = Buffer.from([])
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk])

        if (mediaType === 'image') {
          payload = { image: buffer, caption: text || '' }
        } else if (mediaType === 'video') {
          payload = { video: buffer, caption: text || '' }
        } else {
          payload = {
            audio: buffer,
            mimetype: 'audio/mp4',
            ptt: false,
            fileName: `broadcast-${Date.now()}.mp3`
          }
        }
      } catch (e) {
        return reply(`❌ Gagal download media: ${e.message}`)
      }
    } else if (text) {
      payload = { text }
    } else {
      return reply(
        '📢 *BROADCAST*\n\n' +
        '*Cara pakai:*\n' +
        '• .bc <teks> — broadcast teks\n' +
        '• .bc (reply gambar/video/audio) <caption> — broadcast media\n\n' +
        '*Contoh:*\n' +
        '• .bc Info: bot maintenance jam 12 malam\n' +
        '• Reply gambar → .bc Promo spesial hari ini'
      )
    }

    await reply('⏳ Mengambil daftar grup...')

    let groups = {}
    try {
      groups = await nov4.groupFetchAllParticipating()
    } catch (e) {
      return reply(`❌ Gagal ambil grup: ${e.message}`)
    }

    const entries = Object.entries(groups)
    if (entries.length === 0) return reply('❌ Bot tidak ada di grup manapun.')

    const total = entries.length
    let success = 0
    let failed = 0
    const failedList = []

    const typeLabel = mediaType ? mediaType.toUpperCase() : 'TEKS'

    const progressMsg = await nov4.sendMessage(m.chat, {
      text: `📢 *Broadcast ${typeLabel} dimulai*\n\nTarget: ${total} grup\nProgress: 0/${total}`
    }, { quoted: m })

    for (let i = 0; i < entries.length; i++) {
      const [jid, meta] = entries[i]
      const name = meta.subject || jid

      try {
        await nov4.sendMessage(jid, payload)
        success++
      } catch (e) {
        failed++
        failedList.push(name)
        console.error(`[BC] Gagal ${name}:`, e.message)
      }

      if ((i + 1) % 5 === 0 || i === entries.length - 1) {
        try {
          await nov4.sendMessage(m.chat, {
            text: `📢 *Broadcast progress*\n\nJenis: ${typeLabel}\nTarget: ${total} grup\nProgress: ${i + 1}/${total}\n✅ Sukses: ${success}\n❌ Gagal: ${failed}`,
            edit: progressMsg.key
          })
        } catch {}
      }

      await sleep(1500)
    }

    let result = `✅ *Broadcast ${typeLabel} selesai*\n\n`
    result += `📊 Total: ${total} grup\n`
    result += `✅ Sukses: ${success}\n`
    result += `❌ Gagal: ${failed}\n`
    if (failedList.length) {
      result += `\n*Gagal di:*\n${failedList.slice(0, 10).map(n => `• ${n}`).join('\n')}`
      if (failedList.length > 10) result += `\n... dan ${failedList.length - 10} lainnya`
    }

    return reply(result)
  }
}
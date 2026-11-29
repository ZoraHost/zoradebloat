const WORDS = [
    { soal: 'Buah yang berwarna kuning dan panjang', jawab: 'pisang' },
    { soal: 'Hewan yang bisa terbang dan berkicau', jawab: 'burung' },
    { soal: 'Kendaraan beroda dua', jawab: 'motor' },
    { soal: 'Tempat tinggal manusia', jawab: 'rumah' },
    { soal: 'Benda untuk menulis', jawab: 'pulpen' },
    { soal: 'Hewan yang suka makan wortel', jawab: 'kelinci' },
    { soal: 'Buah yang berwarna merah dan manis', jawab: 'apel' },
    { soal: 'Alat untuk memotong', jawab: 'pisau' },
    { soal: 'Hewan berkaki empat yang mengeong', jawab: 'kucing' },
    { soal: 'Benda untuk menelepon', jawab: 'handphone' }
]

global.tebakSession ??= new Map()

export default {
    command: ['tebak'],

    run: async (nov4, m, ctx) => {
        const { reply, prefix } = ctx

        if (global.tebakSession.has(m.chat)) {
            return reply('Masih ada soal yang belum dijawab.')
        }

        const soal = WORDS[Math.floor(Math.random() * WORDS.length)]

        global.tebakSession.set(m.chat, {
            jawab: soal.jawab.toLowerCase(),
            time: Date.now()
        })

        setTimeout(() => {
            if (global.tebakSession.has(m.chat)) {
                const s = global.tebakSession.get(m.chat)
                global.tebakSession.delete(m.chat)
                nov4.sendMessage(m.chat, {
                    text: `⏰ Waktu habis!\n\nJawaban: *${s.jawab}*`
                })
            }
        }, 60000)

        return reply(`🎮 *TEBAK KATA*\n\n${soal.soal}\n\nWaktu: 60 detik\nJawab langsung tanpa prefix.`)
    }
}

export function cekTebak(chat, text) {
    if (!global.tebakSession?.has(chat)) return false
    const s = global.tebakSession.get(chat)
    if (text.toLowerCase().trim() === s.jawab) {
        global.tebakSession.delete(chat)
        return true
    }
    return false
}
const DARES = [
    'Kirim voice note nyanyi lagu anak-anak.',
    'Kirim foto ekspresi paling jelek.',
    'Tag 3 orang dan bilang "aku sayang kalian".',
    'Kirim sticker random 5 kali.',
    'Voice note bilang "aku ganteng/cantik" 3 kali.',
    'Kirim screenshot chat terakhirmu.',
    'Tag crush kamu (kalau berani).',
    'Kirim selfie sekarang.',
    'Voice note tertawa selama 10 detik.',
    'Kirim pesan "aku kangen kamu" ke kontak random.',
    'Kirim foto makanan terakhirmu.',
    'Voice note bilang "maafkan aku" ke semua orang.',
    'Kirim sticker yang paling sering kamu pakai.',
    'Tag admin dan puji dia.',
    'Kirim foto langit sekarang.'
]

export default {
    command: ['dare'],

    run: async (nov4, m, ctx) => {
        const { reply } = ctx
        const dare = DARES[Math.floor(Math.random() * DARES.length)]
        return reply(`🔥 *DARE*\n\n${dare}`)
    }
}
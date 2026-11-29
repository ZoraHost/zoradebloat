const TRUTHS = [
    'Apa hal paling memalukan yang pernah kamu lakukan?',
    'Siapa orang yang terakhir kamu stalk di media sosial?',
    'Pernah bohong ke orang tua? Soal apa?',
    'Apa rahasia yang belum pernah kamu ceritakan ke siapa pun?',
    'Siapa crush kamu sekarang?',
    'Apa kebiasaan anehmu saat sendirian?',
    'Pernah pura-pura sakit biar tidak sekolah?',
    'Apa hal yang paling kamu sesali?',
    'Siapa orang yang paling kamu benci?',
    'Pernah nangis karena film? Film apa?',
    'Apa hal paling childish yang masih kamu lakukan?',
    'Siapa orang yang terakhir membuatmu menangis?',
    'Apa mimpi teraneh yang pernah kamu alami?',
    'Pernah baca chat orang lain tanpa izin?',
    'Apa hal yang paling kamu takutkan?'
]

export default {
    command: ['truth'],

    run: async (nov4, m, ctx) => {
        const { reply } = ctx
        const truth = TRUTHS[Math.floor(Math.random() * TRUTHS.length)]
        return reply(`🎯 *TRUTH*\n\n${truth}`)
    }
}
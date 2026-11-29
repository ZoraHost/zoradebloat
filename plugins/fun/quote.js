const QUOTES = [
    'Jangan menyerah, karena kamu tidak tahu seberapa dekat kamu dengan kesuksesan.',
    'Hidup itu seperti sepeda. Untuk menjaga keseimbangan, kamu harus terus bergerak.',
    'Kesuksesan adalah hasil dari persiapan, kerja keras, dan belajar dari kegagalan.',
    'Jangan tunggu kesempatan, ciptakan kesempatan.',
    'Hidup bukan tentang menemukan dirimu, tapi menciptakan dirimu.',
    'Jika kamu ingin terbang tinggi, buang semua beban yang memberatkanmu.',
    'Kebahagiaan bukanlah sesuatu yang siap pakai. Itu berasal dari tindakanmu sendiri.',
    'Jangan biarkan kemarin menyita terlalu banyak hari ini.',
    'Masa depan milik mereka yang percaya pada keindahan mimpi mereka.',
    'Hidup adalah petualangan, bukan tujuan.'
]

export default {
    command: ['quote', 'quotes'],

    run: async (nov4, m, ctx) => {
        const { reply } = ctx
        const q = QUOTES[Math.floor(Math.random() * QUOTES.length)]
        return reply(`💬 *Quote*\n\n"${q}"`)
    }
}
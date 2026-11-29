const CERPEN = [
    'Di suatu desa kecil, hiduplah seorang gadis bernama Sari. Setiap hari ia membantu ibunya menjual sayur di pasar. Suatu hari, ia bertemu dengan seorang pemuda yang membeli semua dagangannya. Ternyata pemuda itu adalah seorang dokter yang baru pindah ke desa. Sejak saat itu, mereka sering bertemu dan akhirnya menikah.',
    'Rudi adalah anak yatim yang tinggal bersama neneknya. Ia bercita-cita menjadi pilot. Setiap malam ia belajar di bawah lampu minyak. Bertahun-tahun kemudian, Rudi lulus dengan nilai terbaik dan berhasil menjadi pilot. Ia membawa neneknya terbang untuk pertama kalinya.',
    'Seorang kakek penjual balon selalu tersenyum walau dagangannya tidak laku. Suatu hari, seorang anak bertanya kenapa ia tetap tersenyum. Kakek menjawab, "Karena senyumku adalah balon bagi anak-anak yang tidak mampu membeli." Sejak hari itu, anak-anak selalu datang membeli balonnya.',
    'Lisa adalah gadis yang takut berbicara di depan umum. Ia selalu diam di kelas. Suatu hari, gurunya menunjuknya untuk berpidato. Lisa hampir menangis. Tapi ia ingat pesan ibunya: "Berbicaralah dari hati." Lisa pun berpidato dan semua orang bertepuk tangan.',
    'Di sebuah kota, ada tukang bakso yang selalu berbagi mangkuk gratis untuk anak jalanan. Suatu hari, salah satu anak itu tumbuh menjadi pengusaha sukses. Ia kembali ke kota dan membangun restoran untuk tukang bakso itu. Kebaikan selalu kembali.'
]

export default {
    command: ['cerpen'],

    run: async (nov4, m, ctx) => {
        const { reply } = ctx
        const c = CERPEN[Math.floor(Math.random() * CERPEN.length)]
        return reply(`📖 *Cerpen Singkat*\n\n${c}`)
    }
}
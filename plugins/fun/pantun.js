const PANTUN = [
    'Buah mangga buah kedondong\nManis rasanya di dalam mulut\nKalau kamu mau kenal sama aku\nJangan lupa senyum yang manis terus',
    'Ikan hiu makan tomat\nTomatnya manis dari pasar\nKalau kamu memang hebat\nBuktikan dengan prestasi, bukan bicara',
    'Pergi ke pasar beli daging\nDaging dimasak jadi sate\nKalau kamu memang sayang\nJangan lupa jaga hubungan baik',
    'Bunga mawar bunga melati\nDitanam di taman yang asri\nKalau kamu ingin dicintai\nJadilah pribadi yang baik hati',
    'Anak ayam turun sepuluh\nMati satu tinggal sembilan\nKalau kamu mau jadi nomor satu\nBelajarlah dengan tekun'
]

export default {
    command: ['pantun'],

    run: async (nov4, m, ctx) => {
        const { reply } = ctx
        const p = PANTUN[Math.floor(Math.random() * PANTUN.length)]
        return reply(`🎭 *Pantun*\n\n${p}`)
    }
}
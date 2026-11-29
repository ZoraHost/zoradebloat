import fs from 'fs'
import '../../settings.js'

const STATS_PATH = './lib/database/stats.json'

function resetStatsFile() {
    try {
        const init = { commands: {}, groups: {}, users: {}, startedAt: Date.now() }
        fs.mkdirSync('./lib/database', { recursive: true })
        fs.writeFileSync(STATS_PATH, JSON.stringify(init, null, 2))
    } catch {}
}

function formatNumber(n) {
    const num = Number(n) || 0
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M'
    if (num >= 1_000) return (num / 1_000).toFixed(1).replace(/\.0$/, '') + 'K'
    return String(num)
}

function formatUptime(ms) {
    const sec = Math.floor((Date.now() - ms) / 1000)
    const hari = Math.floor(sec / 86400)
    const jam = Math.floor((sec % 86400) / 3600)
    const menit = Math.floor((sec % 3600) / 60)
    const parts = []
    if (hari) parts.push(`${hari} hari`)
    if (jam) parts.push(`${jam} jam`)
    if (menit && !hari) parts.push(`${menit} menit`)
    if (!parts.length) parts.push(`${sec} detik`)
    return parts.join(' ')
}

function buildStatsText(summary) {
    const lines = []

    lines.push('📊 *STATISTIK BOT*')
    lines.push('')
    lines.push(`⚡ Total Command : ${formatNumber(summary.totalCommands)}`)
    lines.push(`💬 Total Pesan   : ${formatNumber(summary.totalMessages)}`)
    lines.push(`👥 Total Grup    : ${formatNumber(summary.totalGroups)}`)
    lines.push(`👤 Total User    : ${formatNumber(summary.totalUsers)}`)

    if (summary.startedAt) {
        lines.push(`⏱ Uptime Stats  : ${formatUptime(summary.startedAt)}`)
    }

    if (summary.topCommands?.length) {
        lines.push('')
        lines.push('🏆 *Top 10 Command:*')
        summary.topCommands.forEach(([cmd, count], i) => {
            lines.push(`${i + 1}. ${cmd} — ${formatNumber(count)}x`)
        })
    }

    if (summary.topUsers?.length) {
        lines.push('')
        lines.push('👑 *Top 5 User Aktif:*')
        summary.topUsers.forEach(([jid, info], i) => {
            lines.push(`${i + 1}. @${jid} — ${formatNumber(info.commands)} cmd`)
        })
    }

    if (summary.topGroups?.length) {
        lines.push('')
        lines.push('📋 *Top 5 Grup Aktif:*')
        summary.topGroups.forEach(([jid, info], i) => {
            const nama = info.name || jid.split('@')[0]
            const total = (info.messages || 0) + (info.commands || 0)
            lines.push(`${i + 1}. ${nama} — ${formatNumber(total)} aktivitas`)
        })
    }

    if (!summary.totalCommands && !summary.totalMessages) {
        lines.push('')
        lines.push('_Belum ada data statistik._')
    }

    return lines.join('\n')
}

export default {
    command: ['stats', 'statistik', 'resetstats'],

    run: async (nov4, m, ctx) => {
        const { reply, command, isCreator, isOwner, args, prefix } = ctx

        if (command === 'resetstats') {
            if (!isCreator && !isOwner) {
                return reply('❌ Fitur ini khusus owner.')
            }

            const sub = (args[0] || '').toLowerCase()

            if (sub === 'yes') {
                resetStatsFile()

                try {
                    const mod = await import('../../lib/stats.js')
                    if (typeof mod.resetStats === 'function') mod.resetStats()
                } catch {}

                return reply('✅ *Statistik berhasil di-reset.*\n\nSemua data kembali ke nol.')
            }

            if (sub === 'no') {
                return reply('❌ Reset dibatalkan.')
            }

            const btn = nov4.button()
                .setBody(
                    `⚠️ *RESET STATISTIK*\n\n` +
                    `> Semua data statistik akan dihapus\n` +
                    `> Command, pesan, user, grup — semua hilang\n\n` +
                    `*Yakin mau reset?*`
                )
                .setFooter('© Nova Bot')

            btn.addReply('✅ Ya, Reset', '.resetstats yes')
            btn.addReply('❌ Batal', '.resetstats no')

            return btn.send(m.chat, { quoted: m })
        }

        try {
            const mod = await import('../../lib/stats.js')

            if (typeof mod.getSummary !== 'function') {
                return reply('❌ Fungsi getSummary tidak ditemukan di lib/stats.js')
            }

            const summary = mod.getSummary()
            const text = buildStatsText(summary)

            const btn = nov4.button()
                .setBody(text)
                .setFooter(footer)

            btn.addReply('🔄 Refresh', `.${command}`)

            if (isCreator || isOwner) {
                btn.addReply('🗑 Reset Stats', '.resetstats')
            }

            return btn.send(m.chat, { quoted: m })

        } catch (e) {
            console.error('[STATS]', e)
            reply(`❌ Gagal ambil statistik: ${e.message}`)
        }
    }
}
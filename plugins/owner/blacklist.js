import { addBlacklist, removeBlacklist, getBlacklist } from '../../lib/blacklist.js'

export default {
  command: ['blacklist', 'bl'],

  help: {
    desc: 'Blokir user/grup dari bot',
    usage: '.bl add @user / .bl addgroup <link> / .bl del @user / .bl list',
    example: '.bl add @user'
  },

  run: async (nov4, m, ctx) => {
    const { args, reply, isCreator, isOwner } = ctx
    if (!isCreator && !isOwner) return reply('❌ Khusus owner.')

    const sub = (args[0] || '').toLowerCase()

    if (!sub || sub === 'list') {
      const data = getBlacklist()
      let text = `🚫 *BLACKLIST*\n\n`
      text += `👤 User (${data.users.length}):\n`
      text += data.users.length
        ? data.users.map(u => `  • @${u.split('@')[0]}`).join('\n')
        : '  (kosong)'
      text += `\n\n👥 Grup (${data.groups.length}):\n`
      text += data.groups.length
        ? data.groups.map(g => `  • ${g}`).join('\n')
        : '  (kosong)'
      return reply(text.trim())
    }

    if (sub === 'add') {
      const target = m.mentionedJid?.[0] || (m.quoted ? m.quoted.sender : null)
      if (!target) return reply('❌ Tag atau reply user.')
      addBlacklist(target, 'user')
      return reply(`✅ @${target.split('@')[0]} ditambahkan ke blacklist.`)
    }

    if (sub === 'addgroup') {
      const link = args[1] || ''
      const match = link.match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/)
      if (!match) return reply('❌ Kirim link grup WhatsApp yang valid.')
      const code = match[1]
      addBlacklist(code, 'group')
      return reply(`✅ Grup (kode: ${code}) ditambahkan ke blacklist.`)
    }

    if (sub === 'del') {
      const target = m.mentionedJid?.[0] || (m.quoted ? m.quoted.sender : null)
      if (!target) return reply('❌ Tag atau reply user.')
      removeBlacklist(target, 'user')
      return reply(`✅ @${target.split('@')[0]} dihapus dari blacklist.`)
    }

    if (sub === 'delgroup') {
      const jid = args[1] || ''
      if (!jid.endsWith('@g.us')) return reply('❌ Format: .bl delgroup <jid@g.us>')
      removeBlacklist(jid, 'group')
      return reply(`✅ Grup dihapus dari blacklist.`)
    }

    return reply('❌ Subcommand tidak dikenal. Ketik .bl list')
  }
}
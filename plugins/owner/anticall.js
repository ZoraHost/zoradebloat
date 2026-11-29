import { getAntiCall, setAntiCall } from '../../lib/anticall.js'

export default {
  command: ['anticall'],

  help: {
    desc: 'Tolak panggilan masuk otomatis',
    usage: '.anticall on/off [reject|reject-message]',
    example: '.anticall on reject-message'
  },

  run: async (nov4, m, ctx) => {
    const { args, reply, isCreator, isOwner } = ctx
    if (!isCreator && !isOwner) return reply('❌ Khusus owner.')

    const sub = (args[0] || '').toLowerCase()
    const action = (args[1] || '').toLowerCase()

    if (!sub) {
      const cfg = getAntiCall()
      return reply(
        `📵 *ANTI-CALL*\n\n` +
        `Status : ${cfg.enabled ? '✅ ON' : '❌ OFF'}\n` +
        `Aksi   : ${cfg.action}\n\n` +
        `*Cara pakai:*\n` +
        `• .anticall on\n` +
        `• .anticall off\n` +
        `• .anticall on reject-message`
      )
    }

    if (!['on', 'off'].includes(sub)) {
      return reply('❌ Format: .anticall on/off [reject|reject-message]')
    }

    const act = ['reject', 'reject-message'].includes(action) ? action : 'reject'
    setAntiCall(sub === 'on', act)

    return reply(`✅ Anti-call → *${sub.toUpperCase()}* (aksi: ${act})`)
  }
}
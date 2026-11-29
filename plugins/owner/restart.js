import fs from 'fs'
import path from 'path'
import { spawn } from 'child_process'

const PENDING_FILE = './lib/database/pending_restart.json'

export default {
    command: ['restart'],

    run: async (nov4, m, ctx) => {
        const { reply, isCreator } = ctx

        if (!isCreator) return reply('❌ Fitur ini khusus owner.')

        const pending = {
            chat: m.chat,
            sender: m.sender,
            pushname: m.pushName || 'Owner',
            time: Date.now(),
            quoted: m.key
        }

        try {
            fs.mkdirSync(path.dirname(PENDING_FILE), { recursive: true })
            fs.writeFileSync(PENDING_FILE, JSON.stringify(pending, null, 2))
        } catch (e) {
            console.error('[RESTART] Gagal simpan pending:', e.message)
        }

        await reply('🔄 *Restarting bot...*\n\n_Bot akan kirim notif kalau sudah online lagi._')

        setTimeout(() => {
            spawn(process.argv[0], process.argv.slice(1), {
                detached: true,
                stdio: 'inherit'
            }).unref()
            process.exit(0)
        }, 3000)
    }
}
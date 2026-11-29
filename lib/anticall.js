/* 

                            Recode by Zora
   ================================================================
    Base      : noxXleys
    WhatsApp  : wa.me/6282124186488
    GitHub    : https://github.com/ZoraHost
    Instagram : https://www.instagram.com/frrwll/
    YouTube   : @ZoraHost
    Channel   : https://whatsapp.com/channel/0029VauzzBMCcW4irdRvCK0g

                                 NOTE
   ================================================================
    Copy, recode, rename, reupload diperbolehkan.
    Mohon Untuk Tidak Menghapus Watermark Di Dalam Kode Ini

             Terima kasih sudah menggunakan Nova Bot

*/

import fs from 'fs'
import path from 'path'

const CONFIG_PATH = './lib/database/anticall.json'
const DB_DIR = './lib/database'

function ensureDB() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true })
  if (!fs.existsSync(CONFIG_PATH)) {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify({ enabled: false, action: 'reject' }, null, 2))
  }
}

export function getAntiCall() {
  ensureDB()
  try {
    const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'))
    cfg.enabled ??= false
    cfg.action ??= 'reject'
    return cfg
  } catch {
    return { enabled: false, action: 'reject' }
  }
}

export function setAntiCall(enabled, action = 'reject') {
  ensureDB()
  const cfg = { enabled, action }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2))
  return cfg
}

export async function handleIncomingCall(nov4, call) {
  const cfg = getAntiCall()
  if (!cfg.enabled) return

  const { from, id, status } = call
  if (status !== 'offer') return

  try {
    await nov4.rejectCall(id, from)
    console.log(`[ANTI-CALL] 📵 Ditolak: ${from}`)

    if (cfg.action === 'reject-message') {
      await nov4.sendMessage(from, {
        text: '📵 *Anti-Call Aktif*\n\nMaaf, bot tidak menerima panggilan. Silakan kirim pesan teks.'
      })
    }
  } catch (e) {
    console.error('[ANTI-CALL]', e.message)
  }
}
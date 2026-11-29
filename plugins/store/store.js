import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DB_DIR = path.join(__dirname, '..', 'lib', 'database', 'store')

const PATHS = {
    list: path.join(DB_DIR, 'list.json'),
    orders: path.join(DB_DIR, 'orders.json'),
    payments: path.join(DB_DIR, 'payments.json')
}

function ensureDB() {
    if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true })
    for (const p of Object.values(PATHS)) {
        if (!fs.existsSync(p)) fs.writeFileSync(p, '[]')
    }
}

function load(file) {
    ensureDB()
    try {
        const data = JSON.parse(fs.readFileSync(file, 'utf-8'))
        return Array.isArray(data) ? data : Object.values(data || {})
    } catch { return [] }
}

function save(file, data) {
    ensureDB()
    fs.writeFileSync(file, JSON.stringify(data, null, 2))
}

function rupiah(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID')
}

function tgl(ts) {
    if (!ts) return '-'
    return new Date(ts).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    })
}

function newOrderId(orders) {
    const d = new Date()
    const pad = n => String(n).padStart(2, '0')
    let id
    do {
        id = `INV${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
    } while (orders?.find(o => o.id === id))
    return id
}

function newPayId(payments) {
    let max = 0
    for (const p of payments || []) {
        const n = parseInt(String(p.id || '').replace(/\D/g, ''), 10)
        if (!isNaN(n) && n > max) max = n
    }
    return 'PAY' + String(max + 1).padStart(3, '0')
}

const STATUS_EMOJI = {
    pending: '🕐', paid: '💳', proses: '🔄', done: '✅', cancel: '❌'
}

const STATUS_LABEL = {
    pending: '🕐 PENDING', paid: '💳 PAID', proses: '🔄 PROSES',
    done: '✅ DONE', cancel: '❌ CANCEL'
}

function isOwner(ctx) {
    return ctx.isCreator || ctx.isOwner
}

async function sendInteractive(nov4, m, text, opts = {}) {
    const { copy, reply: replyBtns = [], sections, footer, fallbackText } = opts
    try {
        const btn = nov4.button()
            .setBody(text)
            .setFooter(footer || `© ${global.botName || 'Nova Bot'}`)
        if (sections?.length) btn.setSections(sections)
        if (copy) btn.addCopy('📋 Copy Invoice', copy)
        for (const b of replyBtns) btn.addReply(b.label, b.cmd)
        return await btn.send(m.chat, { quoted: m })
    } catch {
        return nov4.sendMessage(m.chat, { text: fallbackText || text }, { quoted: m })
    }
}

function paginate(arr, page, size) {
    const totalPage = Math.max(1, Math.ceil(arr.length / size))
    const p = Math.min(Math.max(1, page), totalPage)
    const start = (p - 1) * size
    return { items: arr.slice(start, start + size), page: p, totalPage, start }
}

function summarizeOrders(orders) {
    const s = {
        pending: orders.filter(o => o.status === 'pending').length,
        paid: orders.filter(o => o.status === 'paid').length,
        proses: orders.filter(o => o.status === 'proses').length,
        done: orders.filter(o => o.status === 'done').length,
        cancel: orders.filter(o => o.status === 'cancel').length
    }
    const totalBelanja = orders
        .filter(o => ['done', 'paid', 'proses'].includes(o.status))
        .reduce((a, o) => a + Number(o.total || 0), 0)
    return { ...s, totalBelanja }
}

function makeOrderListText(items, start) {
    return items.map((o, i) => {
        const no = start + i + 1
        const emoji = STATUS_EMOJI[o.status] || '❔'
        return (
            `${no}. ${emoji} *${o.status.toUpperCase()}* — ${o.productName}\n` +
            `   🧾 ${o.id}\n` +
            `   📦 ${o.qty} pcs × ${rupiah(o.price)} = ${rupiah(o.total)}\n` +
            `   🕐 ${tgl(o.createdAt)}`
        )
    }).join('\n\n')
}

function buildStatusActions(o) {
    const acts = []
    if (o.status === 'pending' || o.status === 'paid') {
        acts.push({ label: '🔄 Proses', cmd: `.proses ${o.id}` })
        acts.push({ label: '❌ Batalkan', cmd: `.cancel ${o.id}` })
    } else if (o.status === 'proses') {
        acts.push({ label: '✅ Selesai', cmd: `.done ${o.id}` })
        acts.push({ label: '❌ Batalkan', cmd: `.cancel ${o.id}` })
    }
    return acts
}

function orderSelectionSection(orders, title = 'Pilih Invoice', startCmd = '.status') {
    if (!orders.length) return []
    return [{
        title,
        rows: orders.slice(0, 10).map(o => ({
            title: o.id,
            description: `${o.productName} · ${o.qty}x · ${rupiah(o.total)} · ${o.status.toUpperCase()}`,
            rowId: `${startCmd} ${o.id}`
        }))
    }]
}

export default {
    command: [
        'addlist', 'updatelist', 'dellist', 'list', 'produk',
        'addpay', 'delpay', 'togglepay', 'payment', 'paylist', 'metode', 'paymethod', 'carabayar',
        'checkout', 'co', 'pay', 'bayar',
        'myorder', 'myorders', 'orderanku', 'pesananku',
        'proses', 'done', 'cancel', 'batal',
        'status', 'cekorder', 'allorder', 'semuaorder',
        'report', 'laporan'
    ],

    run: async (nov4, m, ctx) => {
        const { command, args, reply, sender, pushname } = ctx
        const owner = isOwner(ctx)

        switch (command) {

            case 'addlist': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const text = args.join(' ').trim()
                if (!text) {
                    return sendInteractive(nov4, m,
                        `📝 *TAMBAH LIST*\n\nFormat: .addlist <nama> | <harga> | <deskripsi>\n\nContoh:\n.addlist Paket Hemat | 25000 | Nasi + Ayam + Es Teh`,
                        {
                            reply: [{ label: '📋 Lihat List', cmd: '.list' }],
                            footer: `© ${global.botName || 'Nova Bot'} · AddList`
                        }
                    )
                }
                const parts = text.split('|').map(s => s.trim())
                const nama = parts[0]
                const harga = parseInt(parts[1])
                const deskripsi = parts[2] || ''
                if (!nama) return reply('❌ Nama wajib diisi.')
                if (!harga || harga < 1) return reply('❌ Harga tidak valid.')
                const list = load(PATHS.list)
                let max = 0
                for (const x of list) {
                    const n = parseInt(String(x.id || '').replace(/\D/g, ''), 10)
                    if (!isNaN(n) && n > max) max = n
                }
                const item = { id: 'LST' + String(max + 1).padStart(3, '0'), nama, harga, deskripsi, createdAt: Date.now() }
                list.push(item)
                save(PATHS.list, list)
                return sendInteractive(nov4, m,
                    `✅ *LIST DITAMBAHKAN*\n\n🆔 ${item.id}\n📋 ${nama}\n💰 Rp ${harga.toLocaleString('id-ID')}\n📝 ${deskripsi || '-'}`,
                    {
                        reply: [
                            { label: '📋 Lihat List', cmd: '.list' },
                            { label: '➕ Tambah Lagi', cmd: '.addlist' }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · AddList`
                    }
                )
            }

            case 'updatelist': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const id = (args[0] || '').toUpperCase()
                if (!id) {
                    return sendInteractive(nov4, m,
                        `📝 *UPDATE LIST*\n\nFormat: .updatelist <id> <field> <nilai>\n\nField: nama, harga, deskripsi\n\nContoh:\n.updatelist LST001 harga 30000`,
                        {
                            reply: [{ label: '📋 Lihat List', cmd: '.list' }],
                            footer: `© ${global.botName || 'Nova Bot'} · UpdateList`
                        }
                    )
                }
                const list = load(PATHS.list)
                const idx = list.findIndex(x => x.id.toUpperCase() === id)
                if (idx === -1) return reply(`❌ List *${id}* tidak ditemukan.`)
                const field = (args[1] || '').toLowerCase()
                const value = args.slice(2).join(' ').trim()
                if (!field || !value) return reply('❌ Format: .updatelist <id> <field> <nilai>')
                const item = list[idx]
                if (field === 'nama') item.nama = value
                else if (field === 'harga') {
                    const n = parseInt(value)
                    if (!n || n < 1) return reply('❌ Harga tidak valid.')
                    item.harga = n
                }
                else if (field === 'deskripsi') item.deskripsi = value
                else return reply(`❌ Field *${field}* tidak dikenal.`)
                item.updatedAt = Date.now()
                list[idx] = item
                save(PATHS.list, list)
                return sendInteractive(nov4, m,
                    `✅ *LIST DIUPDATE*\n\n🆔 ${item.id}\n📝 ${field} → ${value}`,
                    {
                        reply: [
                            { label: '📋 Lihat List', cmd: '.list' },
                            { label: '✏️ Update Lagi', cmd: `.updatelist ${item.id}` }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · UpdateList`
                    }
                )
            }

            case 'dellist': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const id = (args[0] || '').toUpperCase()
                if (!id) {
                    return sendInteractive(nov4, m,
                        '🗑️ *HAPUS LIST*\n\nFormat: .dellist <id>',
                        {
                            reply: [{ label: '📋 Lihat List', cmd: '.list' }],
                            footer: `© ${global.botName || 'Nova Bot'} · DelList`
                        }
                    )
                }
                const list = load(PATHS.list)
                const idx = list.findIndex(x => x.id.toUpperCase() === id)
                if (idx === -1) return reply(`❌ List *${id}* tidak ditemukan.`)
                const item = list[idx]
                if (args[1] === 'yes') {
                    list.splice(idx, 1)
                    save(PATHS.list, list)
                    return sendInteractive(nov4, m,
                        `✅ *LIST DIHAPUS*\n\n🆔 ${item.id}\n📋 ${item.nama}`,
                        {
                            reply: [{ label: '📋 Lihat List', cmd: '.list' }],
                            footer: `© ${global.botName || 'Nova Bot'} · DelList`
                        }
                    )
                }
                return sendInteractive(nov4, m,
                    `⚠️ *HAPUS LIST*\n\n🆔 ${item.id}\n📋 ${item.nama}\n💰 Rp ${item.harga.toLocaleString('id-ID')}\n\n*Yakin?*`,
                    {
                        reply: [
                            { label: '✅ Ya, Hapus', cmd: `.dellist ${item.id} yes` },
                            { label: '❌ Batal', cmd: '.list' }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · DelList`
                    }
                )
            }

            case 'list':
            case 'produk': {
                const list = load(PATHS.list)
                if (list.length === 0) {
                    return sendInteractive(nov4, m,
                        '📭 *Belum ada list.*\n\nOwner bisa tambah dengan .addlist',
                        {
                            reply: [{ label: '💳 Metode Bayar', cmd: '.payment' }],
                            footer: `© ${global.botName || 'Nova Bot'} · List`
                        }
                    )
                }
                const text = list.map((item, i) =>
                    `${i + 1}. *${item.nama}*\n   🆔 ${item.id}\n   💰 ${rupiah(item.harga)}\n   📝 ${item.deskripsi || '-'}`
                ).join('\n\n')
                return sendInteractive(nov4, m,
                    `📋 *LIST PRODUK*\n\n${text}\n\nTotal: ${list.length} item`,
                    {
                        reply: [
                            { label: '🛒 Checkout', cmd: '.checkout' },
                            { label: '💳 Metode Bayar', cmd: '.payment' }
                        ],
                        sections: [{
                            title: 'Pilih Produk',
                            rows: list.slice(0, 10).map(item => ({
                                title: `${item.id} — ${item.nama}`,
                                description: `${rupiah(item.harga)} · ${item.deskripsi || '-'}`,
                                rowId: `.checkout ${item.id} 1`
                            }))
                        }],
                        footer: `© ${global.botName || 'Nova Bot'} · List`
                    }
                )
            }

            case 'addpay': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const text = args.join(' ').trim()
                if (!text) {
                    return sendInteractive(nov4, m,
                        `💳 *TAMBAH METODE*\n\nFormat: .addpay <nama> | <nomor> | <owner>\n\nContoh:\n.addpay DANA | 6282124186488 | Zora`,
                        {
                            reply: [{ label: '💳 Lihat Metode', cmd: '.payment' }],
                            footer: `© ${global.botName || 'Nova Bot'} · AddPay`
                        }
                    )
                }
                const parts = text.split('|').map(s => s.trim())
                const nama = parts[0]
                const nomor = parts[1] || '-'
                const ownerName = parts[2] || '-'
                if (!nama) return reply('❌ Nama metode wajib diisi.')
                const payments = load(PATHS.payments)
                if (payments.find(p => p.nama.toLowerCase() === nama.toLowerCase())) {
                    return reply(`❌ Metode *${nama}* sudah ada.`)
                }
                const item = { id: newPayId(payments), nama, nomor, owner: ownerName, aktif: true, createdAt: Date.now() }
                payments.push(item)
                save(PATHS.payments, payments)
                return sendInteractive(nov4, m,
                    `✅ *METODE DITAMBAHKAN*\n\n🆔 ${item.id}\n💳 ${item.nama}\n📱 ${item.nomor}\n👤 ${item.owner}`,
                    {
                        reply: [
                            { label: '💳 Lihat Metode', cmd: '.payment' },
                            { label: '➕ Tambah Lagi', cmd: '.addpay' }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · AddPay`
                    }
                )
            }

            case 'delpay': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const id = (args[0] || '').toUpperCase()
                if (!id) {
                    const payments = load(PATHS.payments)
                    return sendInteractive(nov4, m,
                        '🗑️ *HAPUS METODE*\n\nPilih metode yang mau dihapus:',
                        {
                            sections: [{
                                title: 'Pilih Metode',
                                rows: payments.slice(0, 10).map(p => ({
                                    title: `${p.id} — ${p.nama}`,
                                    description: `${p.nomor} · a.n. ${p.owner}`,
                                    rowId: `.delpay ${p.id}`
                                }))
                            }],
                            reply: [{ label: '💳 Lihat Metode', cmd: '.payment' }],
                            footer: `© ${global.botName || 'Nova Bot'} · DelPay`
                        }
                    )
                }
                const payments = load(PATHS.payments)
                const idx = payments.findIndex(x => x.id.toUpperCase() === id)
                if (idx === -1) return reply(`❌ Metode *${id}* tidak ditemukan.`)
                const item = payments[idx]
                if (args[1] === 'yes') {
                    payments.splice(idx, 1)
                    save(PATHS.payments, payments)
                    return sendInteractive(nov4, m,
                        `✅ *METODE DIHAPUS*\n\n🆔 ${item.id}\n💳 ${item.nama}`,
                        {
                            reply: [{ label: '💳 Lihat Metode', cmd: '.payment' }],
                            footer: `© ${global.botName || 'Nova Bot'} · DelPay`
                        }
                    )
                }
                return sendInteractive(nov4, m,
                    `⚠️ *HAPUS METODE*\n\n🆔 ${item.id}\n💳 ${item.nama}\n📱 ${item.nomor}\n\n*Yakin?*`,
                    {
                        reply: [
                            { label: '✅ Ya, Hapus', cmd: `.delpay ${item.id} yes` },
                            { label: '❌ Batal', cmd: '.payment' }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · DelPay`
                    }
                )
            }

            case 'togglepay': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const id = (args[0] || '').toUpperCase()
                if (!id) {
                    const payments = load(PATHS.payments)
                    return sendInteractive(nov4, m,
                        '🔄 *TOGGLE METODE*\n\nPilih metode untuk aktif/nonaktif:',
                        {
                            sections: [{
                                title: 'Pilih Metode',
                                rows: payments.slice(0, 10).map(p => ({
                                    title: `${p.id} — ${p.nama} ${p.aktif === false ? '⛔' : '✅'}`,
                                    description: `${p.nomor} · ${p.aktif === false ? 'NONAKTIF' : 'AKTIF'}`,
                                    rowId: `.togglepay ${p.id}`
                                }))
                            }],
                            reply: [{ label: '💳 Lihat Metode', cmd: '.payment' }],
                            footer: `© ${global.botName || 'Nova Bot'} · TogglePay`
                        }
                    )
                }
                const payments = load(PATHS.payments)
                const idx = payments.findIndex(x => x.id.toUpperCase() === id)
                if (idx === -1) return reply(`❌ Metode *${id}* tidak ditemukan.`)
                payments[idx].aktif = !payments[idx].aktif
                payments[idx].updatedAt = Date.now()
                save(PATHS.payments, payments)
                return sendInteractive(nov4, m,
                    `✅ *METODE ${payments[idx].aktif ? 'AKTIF' : 'NONAKTIF'}*\n\n🆔 ${payments[idx].id}\n💳 ${payments[idx].nama}`,
                    {
                        reply: [
                            { label: '💳 Lihat Metode', cmd: '.payment' },
                            { label: '🔄 Toggle', cmd: `.togglepay ${payments[idx].id}` }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · TogglePay`
                    }
                )
            }

            case 'payment':
            case 'paylist':
            case 'metode':
            case 'paymethod':
            case 'carabayar': {
                const all = load(PATHS.payments)
                const aktif = all.filter(p => p.aktif !== false)
                if (all.length === 0) {
                    return sendInteractive(nov4, m,
                        `📭 *Belum ada metode.*\n\n${owner ? 'Tambah: .addpay <nama> | <nomor> | <owner>' : 'Hubungi owner.'}`,
                        {
                            reply: owner ? [{ label: '➕ Tambah', cmd: '.addpay' }] : [],
                            footer: `© ${global.botName || 'Nova Bot'} · Payment`
                        }
                    )
                }
                if (aktif.length === 0 && !owner) {
                    return reply('📭 Belum ada metode aktif.\n\nHubungi owner.')
                }
                const listToShow = owner ? all : aktif
                const text = listToShow.map((p, i) => {
                    const status = p.aktif === false ? ' ⛔' : ''
                    return `${i + 1}. *${p.nama}*${status}\n   📱 ${p.nomor}\n   👤 a.n. ${p.owner || '-'}\n   🆔 ${p.id}`
                }).join('\n\n')
                const rows = listToShow.slice(0, 10).map(p => ({
                    title: `${p.nama}${p.aktif === false ? ' (nonaktif)' : ''}`,
                    description: `${p.nomor} · a.n. ${p.owner}`,
                    rowId: owner ? `.togglepay ${p.id}` : '.payment'
                }))
                const replyBtns = owner
                    ? [
                        { label: '➕ Tambah', cmd: '.addpay' },
                        { label: '🗑️ Hapus', cmd: '.delpay' }
                    ]
                    : [
                        { label: '📋 Order Saya', cmd: '.myorder' },
                        { label: '📋 Lihat Produk', cmd: '.list' }
                    ]
                return sendInteractive(nov4, m,
                    `💳 *METODE PEMBAYARAN*\n\n${text}\n\n` +
                    (owner ? 'Owner: pilih metode untuk toggle.' : '_Transfer sesuai invoice, lalu pilih invoice di .pay_'),
                    {
                        sections: [{ title: owner ? 'Kelola Metode' : 'Metode Aktif', rows }],
                        reply: replyBtns,
                        footer: `© ${global.botName || 'Nova Bot'} · Payment`
                    }
                )
            }

            case 'checkout':
            case 'co': {
                const id = (args[0] || '').toUpperCase()
                const qty = parseInt(args[1] || '1')
                if (!id) {
                    return sendInteractive(nov4, m,
                        `🛒 *CHECKOUT*\n\nFormat: .checkout <id> <jumlah>\n\nContoh:\n.checkout LST001 2`,
                        {
                            reply: [{ label: '📋 Lihat Produk', cmd: '.list' }],
                            footer: `© ${global.botName || 'Nova Bot'} · Checkout`
                        }
                    )
                }
                if (!qty || qty < 1) return reply('❌ Jumlah minimal 1.')
                if (qty > 100) return reply('❌ Maksimal 100 per order.')
                const list = load(PATHS.list)
                const idx = list.findIndex(x => String(x.id).toUpperCase() === id)
                if (idx === -1) return reply(`❌ List *${id}* tidak ditemukan.\n\nKetik .list`)
                const p = list[idx]
                const harga = Number(p.harga || 0)
                if (harga < 1) return reply('❌ Harga list tidak valid.')
                const total = harga * qty
                const orders = load(PATHS.orders)
                const orderId = newOrderId(orders)
                orders.push({
                    id: orderId,
                    buyer: sender,
                    buyerName: pushname || 'User',
                    productId: p.id,
                    productName: p.nama,
                    price: harga,
                    qty,
                    total,
                    status: 'pending',
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                })
                save(PATHS.orders, orders)
                return sendInteractive(nov4, m,
                    `✅ *ORDER DIBUAT*\n\n` +
                    `🧾 Invoice : ${orderId}\n` +
                    `🛍️ Produk  : ${p.nama}\n` +
                    `📦 Jumlah  : ${qty}\n` +
                    `💰 Harga   : ${rupiah(harga)}\n` +
                    `💵 Total   : ${rupiah(total)}\n` +
                    `📊 Status  : PENDING`,
                    {
                        copy: orderId,
                        reply: [
                            { label: '💳 Metode Bayar', cmd: '.payment' },
                            { label: '✅ Sudah Bayar', cmd: `.pay ${orderId}` },
                            { label: '❌ Batalkan', cmd: `.cancel ${orderId}` }
                        ],
                        sections: [{
                            title: 'Aksi Cepat',
                            rows: [
                                { title: 'Cek Status', description: orderId, rowId: `.status ${orderId}` },
                                { title: 'Order Saya', description: 'Semua order kamu', rowId: '.myorder' },
                                { title: 'Belanja Lagi', description: 'Lihat produk lain', rowId: '.list' }
                            ]
                        }],
                        footer: `© ${global.botName || 'Nova Bot'} · Checkout`,
                        fallbackText: `✅ ORDER DIBUAT\n\n🧾 ${orderId}\n💵 ${rupiah(total)}\n\n.pay ${orderId}`
                    }
                )
            }

            case 'pay':
            case 'bayar': {
                const id = (args[0] || '').toUpperCase()

                if (!id) {
                    const orders = load(PATHS.orders)
                    const mine = orders
                        .filter(o => o.buyer === sender && o.status === 'pending')
                        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

                    if (mine.length === 0) {
                        return sendInteractive(nov4, m,
                            `📭 *Tidak ada order pending.*\n\nSemua order kamu sudah dibayar atau belum ada order.\n\nLihat semua order: .myorder`,
                            {
                                reply: [
                                    { label: '📋 Order Saya', cmd: '.myorder' },
                                    { label: '📋 Lihat Produk', cmd: '.list' }
                                ],
                                footer: `© ${global.botName || 'Nova Bot'} · Pay`
                            }
                        )
                    }

                    const text =
                        `💳 *PILIH INVOICE UNTUK BAYAR*\n\n` +
                        `Kamu punya ${mine.length} order pending.\n\n` +
                        mine.slice(0, 10).map((o, i) =>
                            `${i + 1}. 🧾 ${o.id}\n   🛍️ ${o.productName} · ${o.qty}x\n   💵 ${rupiah(o.total)}`
                        ).join('\n\n') +
                        `\n\n_Pilih invoice di bawah untuk konfirmasi bayar._`

                    return sendInteractive(nov4, m, text, {
                        sections: [{
                            title: 'Pilih Invoice Pending',
                            rows: mine.slice(0, 10).map(o => ({
                                title: o.id,
                                description: `${o.productName} · ${o.qty}x · ${rupiah(o.total)}`,
                                rowId: `.pay ${o.id}`
                            }))
                        }],
                        reply: [
                            { label: '📋 Order Saya', cmd: '.myorder' },
                            { label: '💳 Metode Bayar', cmd: '.payment' }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · Pay`
                    })
                }

                const orders = load(PATHS.orders)
                const idx = orders.findIndex(o => o.id.toUpperCase() === id)
                if (idx === -1) return reply(`❌ Order *${id}* tidak ditemukan.\n\nCek: .myorder`)

                const o = orders[idx]
                if (o.buyer !== sender) return reply('❌ Kamu hanya bisa bayar order milikmu.')
                if (o.status === 'done') return reply('⚠️ Order sudah selesai.')
                if (o.status === 'cancel') return reply('❌ Order sudah dibatalkan.')

                if (o.status === 'paid') {
                    return sendInteractive(nov4, m,
                        `⚠️ Order *${o.id}* sudah dibayar, tunggu diproses.`,
                        {
                            copy: o.id,
                            reply: [{ label: '📊 Cek Status', cmd: `.status ${o.id}` }],
                            footer: `© ${global.botName || 'Nova Bot'} · Pay`
                        }
                    )
                }

                if (o.status !== 'pending') return reply(`❌ Order status *${o.status}*, tidak bisa dibayar.`)

                orders[idx].status = 'paid'
                orders[idx].paidAt = Date.now()
                orders[idx].updatedAt = Date.now()
                save(PATHS.orders, orders)

                await nov4.sendMessage(o.buyer, {
                    text:
                        `💳 *PEMBAYARAN DITERIMA*\n\n` +
                        `🧾 Invoice : ${o.id}\n` +
                        `🛍️ Produk  : ${o.productName}\n` +
                        `💵 Total   : ${rupiah(o.total)}\n\n` +
                        `_Tunggu owner memproses._`
                }).catch(() => {})

                return sendInteractive(nov4, m,
                    `💳 *PEMBAYARAN DITERIMA*\n\n` +
                    `🧾 Invoice : ${o.id}\n` +
                    `🛍️ Produk  : ${o.productName}\n` +
                    `💵 Total   : ${rupiah(o.total)}\n` +
                    `📊 Status  : PAID`,
                    {
                        copy: o.id,
                        reply: [
                            { label: '📊 Cek Status', cmd: `.status ${o.id}` },
                            { label: '📋 Order Saya', cmd: '.myorder' }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · Pay`
                    }
                )
            }

            case 'myorder':
            case 'myorders':
            case 'orderanku':
            case 'pesananku': {
                const PAGE_SIZE = 5
                const VALID_FILTER = ['pending', 'paid', 'proses', 'done', 'cancel', 'all']
                const orders = load(PATHS.orders)
                let mine = orders
                    .filter(o => o.buyer === sender)
                    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                if (mine.length === 0) {
                    return sendInteractive(nov4, m,
                        `📭 *Kamu belum punya order.*\n\nCara order:\n1. .list\n2. .checkout <id> <qty>\n3. .payment\n4. .pay`,
                        {
                            reply: [
                                { label: '📋 Lihat Produk', cmd: '.list' },
                                { label: '💳 Metode Bayar', cmd: '.payment' }
                            ],
                            footer: `© ${global.botName || 'Nova Bot'} · MyOrder`
                        }
                    )
                }
                const filterStatus = (args[0] || '').toLowerCase()
                if (filterStatus && VALID_FILTER.includes(filterStatus) && filterStatus !== 'all') {
                    mine = mine.filter(o => o.status === filterStatus)
                }
                if (mine.length === 0) {
                    return sendInteractive(nov4, m,
                        `📭 Tidak ada order status *${filterStatus}*.`,
                        {
                            reply: [{ label: '📋 Semua Order', cmd: '.myorder all' }],
                            footer: `© ${global.botName || 'Nova Bot'} · MyOrder`
                        }
                    )
                }
                const pageReq = parseInt(args[1] || '1')
                const { items, page, totalPage, start } = paginate(mine, pageReq, PAGE_SIZE)
                const listText = makeOrderListText(items, start)
                const s = summarizeOrders(mine)
                const footer =
                    `\n\n📊 *Ringkasan:*\n` +
                    `🕐 ${s.pending} | 💳 ${s.paid} | 🔄 ${s.proses} | ✅ ${s.done} | ❌ ${s.cancel}\n` +
                    `💰 Total: ${rupiah(s.totalBelanja)}\n` +
                    `📄 Halaman ${page}/${totalPage} · ${mine.length} order\n` +
                    (filterStatus && filterStatus !== 'all' ? `🔎 Filter: ${filterStatus}` : '')
                const text = `📋 *ORDER KAMU*\n\n${listText}${footer}`

                const pendingItems = items.filter(o => o.status === 'pending')
                const sections = []
                if (pendingItems.length > 0) {
                    sections.push({
                        title: '💳 Bayar Invoice Pending',
                        rows: pendingItems.slice(0, 10).map(o => ({
                            title: o.id,
                            description: `${o.productName} · ${rupiah(o.total)}`,
                            rowId: `.pay ${o.id}`
                        }))
                    })
                }
                sections.push({
                    title: '📊 Lihat Detail Invoice',
                    rows: items.slice(0, 10).map(o => ({
                        title: o.id,
                        description: `${o.productName} · ${o.qty}x · ${o.status.toUpperCase()}`,
                        rowId: `.status ${o.id}`
                    }))
                })

                const replyBtns = []
                if (page > 1) replyBtns.push({ label: '⬅️ Prev', cmd: `.myorder ${filterStatus || 'all'} ${page - 1}` })
                if (page < totalPage) replyBtns.push({ label: '➡️ Next', cmd: `.myorder ${filterStatus || 'all'} ${page + 1}` })
                replyBtns.push({ label: '📋 Semua', cmd: '.myorder all' })

                return sendInteractive(nov4, m, text, {
                    sections,
                    reply: replyBtns,
                    footer: `© ${global.botName || 'Nova Bot'} · MyOrder`
                })
            }

            case 'proses': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const id = (args[0] || '').toUpperCase()

                if (!id) {
                    const orders = load(PATHS.orders)
                    const ready = orders
                        .filter(o => ['paid', 'pending'].includes(o.status))
                        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

                    if (ready.length === 0) {
                        return sendInteractive(nov4, m,
                            `📭 *Tidak ada order untuk diproses.*\n\nSemua order sudah diproses atau belum ada order baru.`,
                            {
                                reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                                footer: `© ${global.botName || 'Nova Bot'} · Proses`
                            }
                        )
                    }

                    const text =
                        `🔄 *PILIH ORDER UNTUK DIPROSES*\n\n` +
                        `${ready.length} order siap diproses.\n\n` +
                        ready.slice(0, 10).map((o, i) =>
                            `${i + 1}. 🧾 ${o.id}\n   👤 ${o.buyerName || '-'}\n   🛍️ ${o.productName} · ${o.qty}x\n   💵 ${rupiah(o.total)} · ${o.status.toUpperCase()}`
                        ).join('\n\n') +
                        `\n\n_Pilih order di bawah._`

                    return sendInteractive(nov4, m, text, {
                        sections: orderSelectionSection(ready, 'Pilih Order', '.proses'),
                        reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                        footer: `© ${global.botName || 'Nova Bot'} · Proses`
                    })
                }

                const orders = load(PATHS.orders)
                const idx = orders.findIndex(o => o.id.toUpperCase() === id)
                if (idx === -1) return reply(`❌ Order *${id}* tidak ditemukan.`)
                if (!['paid', 'pending'].includes(orders[idx].status)) {
                    return reply(`❌ Order status *${orders[idx].status}*, tidak bisa diproses.`)
                }
                orders[idx].status = 'proses'
                orders[idx].updatedAt = Date.now()
                save(PATHS.orders, orders)
                await nov4.sendMessage(orders[idx].buyer, {
                    text:
                        `🔄 *ORDER DIPROSES*\n\n` +
                        `🧾 Invoice : ${orders[idx].id}\n` +
                        `🛍️ Produk  : ${orders[idx].productName}\n\n` +
                        `_Pesanan sedang diproses._`
                }).catch(() => {})
                return sendInteractive(nov4, m,
                    `🔄 *ORDER DIPROSES*\n\n🧾 ${orders[idx].id}\n📊 Status: PROSES`,
                    {
                        copy: orders[idx].id,
                        reply: [
                            { label: '✅ Selesai', cmd: `.done ${orders[idx].id}` },
                            { label: '📊 Cek Status', cmd: `.status ${orders[idx].id}` }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · Proses`
                    }
                )
            }

            case 'done': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const id = (args[0] || '').toUpperCase()

                if (!id) {
                    const orders = load(PATHS.orders)
                    const ready = orders
                        .filter(o => o.status === 'proses')
                        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

                    if (ready.length === 0) {
                        return sendInteractive(nov4, m,
                            `📭 *Tidak ada order yang sedang diproses.*\n\nSemua order sudah selesai atau belum diproses.`,
                            {
                                reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                                footer: `© ${global.botName || 'Nova Bot'} · Done`
                            }
                        )
                    }

                    const text =
                        `✅ *PILIH ORDER UNTUK DISELESAIKAN*\n\n` +
                        `${ready.length} order sedang diproses.\n\n` +
                        ready.slice(0, 10).map((o, i) =>
                            `${i + 1}. 🧾 ${o.id}\n   👤 ${o.buyerName || '-'}\n   🛍️ ${o.productName} · ${o.qty}x\n   💵 ${rupiah(o.total)}`
                        ).join('\n\n') +
                        `\n\n_Pilih order di bawah._`

                    return sendInteractive(nov4, m, text, {
                        sections: orderSelectionSection(ready, 'Pilih Order', '.done'),
                        reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                        footer: `© ${global.botName || 'Nova Bot'} · Done`
                    })
                }

                const orders = load(PATHS.orders)
                const idx = orders.findIndex(o => o.id.toUpperCase() === id)
                if (idx === -1) return reply(`❌ Order *${id}* tidak ditemukan.`)
                if (orders[idx].status === 'done') return reply('⚠️ Order sudah selesai.')
                if (orders[idx].status === 'cancel') return reply('❌ Order sudah dibatalkan.')
                orders[idx].status = 'done'
                orders[idx].doneAt = Date.now()
                orders[idx].updatedAt = Date.now()
                save(PATHS.orders, orders)
                await nov4.sendMessage(orders[idx].buyer, {
                    text:
                        `✅ *ORDER SELESAI*\n\n` +
                        `🧾 Invoice : ${orders[idx].id}\n` +
                        `🛍️ Produk  : ${orders[idx].productName}\n` +
                        `📦 Jumlah  : ${orders[idx].qty}\n` +
                        `💵 Total   : ${rupiah(orders[idx].total)}\n\n` +
                        `_Terima kasih!_ 🙏`
                }).catch(() => {})
                return sendInteractive(nov4, m,
                    `✅ *ORDER SELESAI*\n\n🧾 ${orders[idx].id}\n📊 Status: DONE`,
                    {
                        copy: orders[idx].id,
                        reply: [
                            { label: '📊 Cek Status', cmd: `.status ${orders[idx].id}` },
                            { label: '📋 Semua Order', cmd: '.allorder' }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · Done`
                    }
                )
            }

            case 'cancel':
            case 'batal': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const id = (args[0] || '').toUpperCase()

                if (!id) {
                    const orders = load(PATHS.orders)
                    const ready = orders
                        .filter(o => ['pending', 'paid', 'proses'].includes(o.status))
                        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

                    if (ready.length === 0) {
                        return sendInteractive(nov4, m,
                            `📭 *Tidak ada order yang bisa dibatalkan.*\n\nOrder yang sudah DONE/CANCEL tidak bisa dibatalkan.`,
                            {
                                reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                                footer: `© ${global.botName || 'Nova Bot'} · Cancel`
                            }
                        )
                    }

                    const text =
                        `❌ *PILIH ORDER UNTUK DIBATALKAN*\n\n` +
                        `${ready.length} order bisa dibatalkan.\n\n` +
                        ready.slice(0, 10).map((o, i) =>
                            `${i + 1}. 🧾 ${o.id}\n   👤 ${o.buyerName || '-'}\n   🛍️ ${o.productName} · ${o.qty}x\n   💵 ${rupiah(o.total)} · ${o.status.toUpperCase()}`
                        ).join('\n\n') +
                        `\n\n_Pilih order di bawah._`

                    return sendInteractive(nov4, m, text, {
                        sections: orderSelectionSection(ready, 'Pilih Order', '.cancel'),
                        reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                        footer: `© ${global.botName || 'Nova Bot'} · Cancel`
                    })
                }

                const orders = load(PATHS.orders)
                const idx = orders.findIndex(o => o.id.toUpperCase() === id)
                if (idx === -1) return reply(`❌ Order *${id}* tidak ditemukan.`)
                const o = orders[idx]
                if (o.status === 'done') return reply('❌ Order sudah DONE.')
                if (o.status === 'cancel') return reply('⚠️ Order sudah dibatalkan.')
                if (args[1] !== 'yes') {
                    return sendInteractive(nov4, m,
                        `⚠️ *BATALKAN ORDER*\n\n` +
                        `🧾 ${o.id}\n🛍️ ${o.productName}\n📦 ${o.qty}\n💵 ${rupiah(o.total)}\n📌 ${o.status.toUpperCase()}\n\n` +
                        `*Yakin?*`,
                        {
                            copy: o.id,
                            reply: [
                                { label: '✅ Ya, Batalkan', cmd: `.cancel ${o.id} yes` },
                                { label: '📊 Cek Status', cmd: `.status ${o.id}` },
                                { label: '❌ Tidak', cmd: '.myorder' }
                            ],
                            footer: `© ${global.botName || 'Nova Bot'} · Cancel`
                        }
                    )
                }
                const prevStatus = o.status
                orders[idx].status = 'cancel'
                orders[idx].cancelledAt = Date.now()
                orders[idx].cancelledBy = sender
                orders[idx].prevStatus = prevStatus
                orders[idx].updatedAt = Date.now()
                save(PATHS.orders, orders)
                await nov4.sendMessage(o.buyer, {
                    text:
                        `❌ *ORDER DIBATALKAN*\n\n` +
                        `🧾 ${o.id}\n🛍️ ${o.productName}\n💵 ${rupiah(o.total)}\n\n` +
                        `_Hubungi owner jika ada pertanyaan._`
                }).catch(() => {})
                return sendInteractive(nov4, m,
                    `✅ *ORDER DIBATALKAN*\n\n🧾 ${o.id}\n🛍️ ${o.productName}\n📌 CANCEL`,
                    {
                        copy: o.id,
                        reply: [
                            { label: '📋 Semua Order', cmd: '.allorder' },
                            { label: '📊 Cek Status', cmd: `.status ${o.id}` }
                        ],
                        footer: `© ${global.botName || 'Nova Bot'} · Cancel`
                    }
                )
            }

            case 'status':
            case 'cekorder': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const id = (args[0] || '').toUpperCase()

                if (!id) {
                    const orders = load(PATHS.orders)
                    const recent = [...orders]
                        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                        .slice(0, 10)

                    if (recent.length === 0) {
                        return sendInteractive(nov4, m,
                            '📭 *Belum ada order.*',
                            {
                                reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                                footer: `© ${global.botName || 'Nova Bot'} · Status`
                            }
                        )
                    }

                    const text =
                        `📊 *PILIH INVOICE UNTUK CEK STATUS*\n\n` +
                        `Menampilkan ${recent.length} order terbaru.\n\n` +
                        recent.map((o, i) => {
                            const emoji = STATUS_EMOJI[o.status] || '❔'
                            return `${i + 1}. ${emoji} ${o.id}\n   🛍️ ${o.productName} · ${o.qty}x · ${o.status.toUpperCase()}`
                        }).join('\n\n') +
                        `\n\n_Pilih invoice di bawah._`

                    return sendInteractive(nov4, m, text, {
                        sections: orderSelectionSection(recent, 'Pilih Invoice', '.status'),
                        reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                        footer: `© ${global.botName || 'Nova Bot'} · Status`
                    })
                }

                const orders = load(PATHS.orders)
                const o = orders.find(x => x.id.toUpperCase() === id)
                if (!o) return reply(`❌ Order *${id}* tidak ditemukan.`)
                const text =
                    `📊 *STATUS ORDER*\n\n` +
                    `🧾 ${o.id}\n` +
                    `👤 ${o.buyerName || '-'} (${o.buyer.split('@')[0]})\n` +
                    `🛍️ ${o.productName}\n` +
                    `📦 ${o.qty}\n` +
                    `💰 ${rupiah(o.price)}\n` +
                    `💵 ${rupiah(o.total)}\n` +
                    `📌 ${STATUS_LABEL[o.status] || o.status}\n` +
                    `🕐 ${new Date(o.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}\n` +
                    (o.paidAt ? `💳 ${new Date(o.paidAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}\n` : '') +
                    (o.doneAt ? `✅ ${new Date(o.doneAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}\n` : '') +
                    (o.cancelledAt ? `❌ ${new Date(o.cancelledAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}\n` : '')
                const acts = buildStatusActions(o)
                return sendInteractive(nov4, m, text, {
                    copy: o.id,
                    reply: [
                        ...acts.map(a => ({ label: a.label, cmd: a.cmd })),
                        { label: '📋 Semua Order', cmd: '.allorder' }
                    ],
                    sections: [{
                        title: 'Aksi Lanjutan',
                        rows: [
                            { title: 'Laporan Bulanan', description: 'Report penjualan', rowId: '.report bulan' },
                            { title: 'Semua Order', description: 'Lihat semua order', rowId: '.allorder' },
                            { title: 'Cek Invoice Lain', description: 'Pilih invoice lain', rowId: '.status' }
                        ]
                    }],
                    footer: `© ${global.botName || 'Nova Bot'} · Status`
                })
            }

            case 'allorder':
            case 'semuaorder': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const PAGE_SIZE = 10
                const VALID_FILTER = ['pending', 'paid', 'proses', 'done', 'cancel', 'all']
                const orders = load(PATHS.orders)
                if (orders.length === 0) return reply('📭 Belum ada order.')
                let filtered = [...orders].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                const filterStatus = (args[0] || '').toLowerCase()
                if (filterStatus && VALID_FILTER.includes(filterStatus) && filterStatus !== 'all') {
                    filtered = filtered.filter(o => o.status === filterStatus)
                }
                if (filtered.length === 0) return reply(`📭 Tidak ada order status *${filterStatus}*.`)
                const pageReq = parseInt(args[1] || '1')
                const { items, page, totalPage, start } = paginate(filtered, pageReq, PAGE_SIZE)
                const listText = items.map((o, i) => {
                    const no = start + i + 1
                    const emoji = STATUS_EMOJI[o.status] || '❔'
                    return (
                        `${no}. ${emoji} *${o.status.toUpperCase()}* — ${o.productName}\n` +
                        `   🧾 ${o.id}\n` +
                        `   👤 ${o.buyerName || '-'} (${(o.buyer || '').split('@')[0]})\n` +
                        `   📦 ${o.qty} × ${rupiah(o.price)} = ${rupiah(o.total)}\n` +
                        `   🕐 ${tgl(o.createdAt)}`
                    )
                }).join('\n\n')
                const s = summarizeOrders(orders)
                const footer =
                    `\n\n📊 *Global:*\n` +
                    `🕐 ${s.pending} | 💳 ${s.paid} | 🔄 ${s.proses} | ✅ ${s.done} | ❌ ${s.cancel}\n` +
                    `💰 ${rupiah(s.totalBelanja)}\n` +
                    `📄 ${page}/${totalPage} · ${filtered.length} order\n` +
                    (filterStatus && filterStatus !== 'all' ? `🔎 ${filterStatus}` : '')
                const text = `📋 *SEMUA ORDER*\n\n${listText}${footer}`
                const sectionOrders = items.filter(o => ['pending', 'paid', 'proses'].includes(o.status))
                const sections = orderSelectionSection(sectionOrders, 'Perlu Tindakan', '.status')
                const replyBtns = []
                if (page > 1) replyBtns.push({ label: '⬅️ Prev', cmd: `.allorder ${filterStatus || 'all'} ${page - 1}` })
                if (page < totalPage) replyBtns.push({ label: '➡️ Next', cmd: `.allorder ${filterStatus || 'all'} ${page + 1}` })
                replyBtns.push({ label: '📊 Laporan', cmd: '.report bulan' })
                return sendInteractive(nov4, m, text, {
                    sections,
                    reply: replyBtns,
                    footer: `© ${global.botName || 'Nova Bot'} · AllOrder`
                })
            }

            case 'report':
            case 'laporan': {
                if (!owner) return reply('❌ Fitur ini khusus owner.')
                const PERIODS = {
                    hari: 'Hari Ini', today: 'Hari Ini',
                    minggu: '7 Hari Terakhir', week: '7 Hari Terakhir',
                    bulan: 'Bulan Ini', month: 'Bulan Ini',
                    tahun: 'Tahun Ini', year: 'Tahun Ini',
                    all: 'Semua Waktu', semua: 'Semua Waktu'
                }
                const period = (args[0] || 'bulan').toLowerCase()
                if (!PERIODS[period]) {
                    return sendInteractive(nov4, m,
                        `📊 *REPORT*\n\nFormat: .report <periode>\n\nPeriode: hari, minggu, bulan, tahun, all`,
                        {
                            sections: [{
                                title: 'Pilih Periode',
                                rows: [
                                    { title: 'Hari Ini', description: 'Order hari ini', rowId: '.report hari' },
                                    { title: '7 Hari', description: 'Seminggu terakhir', rowId: '.report minggu' },
                                    { title: 'Bulan Ini', description: 'Bulan berjalan', rowId: '.report bulan' },
                                    { title: 'Tahun Ini', description: 'Tahun berjalan', rowId: '.report tahun' },
                                    { title: 'Semua', description: 'Seluruh periode', rowId: '.report all' }
                                ]
                            }],
                            footer: `© ${global.botName || 'Nova Bot'} · Report`
                        }
                    )
                }
                const now = new Date()
                let startTime = 0
                if (period === 'hari' || period === 'today') startTime = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
                else if (period === 'minggu' || period === 'week') { const d = new Date(now); d.setDate(d.getDate() - 7); startTime = d.getTime() }
                else if (period === 'bulan' || period === 'month') startTime = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
                else if (period === 'tahun' || period === 'year') startTime = new Date(now.getFullYear(), 0, 1).getTime()
                const orders = load(PATHS.orders)
                const filtered = orders.filter(o => (o.createdAt || 0) >= startTime)
                if (filtered.length === 0) {
                    return sendInteractive(nov4, m,
                        `📭 Belum ada order periode *${PERIODS[period]}*.`,
                        {
                            reply: [{ label: '📊 Pilih Periode', cmd: '.report' }],
                            footer: `© ${global.botName || 'Nova Bot'} · Report`
                        }
                    )
                }
                const valid = filtered.filter(o => ['done', 'paid', 'proses'].includes(o.status))
                const totalPendapatan = valid.reduce((a, o) => a + Number(o.total || 0), 0)
                const totalItem = valid.reduce((a, o) => a + Number(o.qty || 0), 0)
                const s = summarizeOrders(filtered)
                const productMap = {}
                for (const o of valid) {
                    const k = o.productName || o.productId
                    if (!productMap[k]) productMap[k] = { qty: 0, total: 0 }
                    productMap[k].qty += Number(o.qty || 0)
                    productMap[k].total += Number(o.total || 0)
                }
                const topProducts = Object.entries(productMap)
                    .sort((a, b) => b[1].total - a[1].total)
                    .slice(0, 5)
                    .map(([name, d], i) => `${i + 1}. ${name}\n   📦 ${d.qty} pcs · ${rupiah(d.total)}`)
                    .join('\n')
                const buyerMap = {}
                for (const o of valid) {
                    const k = o.buyer
                    if (!buyerMap[k]) buyerMap[k] = { name: o.buyerName || '-', total: 0, count: 0 }
                    buyerMap[k].total += Number(o.total || 0)
                    buyerMap[k].count += 1
                }
                const topBuyers = Object.entries(buyerMap)
                    .sort((a, b) => b[1].total - a[1].total)
                    .slice(0, 5)
                    .map(([jid, d], i) => `${i + 1}. ${d.name} (${jid.split('@')[0]})\n   📦 ${d.count} order · ${rupiah(d.total)}`)
                    .join('\n')
                const text =
                    `📊 *LAPORAN PENJUALAN*\n📅 ${PERIODS[period]}\n\n` +
                    `🧾 Total Order : ${filtered.length}\n` +
                    `✅ Valid       : ${valid.length}\n` +
                    `📦 Total Item  : ${totalItem} pcs\n` +
                    `💰 Pendapatan  : ${rupiah(totalPendapatan)}\n\n` +
                    `📌 *Per Status:*\n` +
                    `🕐 ${s.pending} | 💳 ${s.paid} | 🔄 ${s.proses} | ✅ ${s.done} | ❌ ${s.cancel}\n\n` +
                    (topProducts ? `🏆 *Top Produk:*\n${topProducts}\n\n` : '') +
                    (topBuyers ? `👑 *Top Buyer:*\n${topBuyers}` : '')
                return sendInteractive(nov4, m, text, {
                    sections: [{
                        title: 'Pilih Periode Lain',
                        rows: [
                            { title: 'Hari Ini', description: '.report hari', rowId: '.report hari' },
                            { title: '7 Hari', description: '.report minggu', rowId: '.report minggu' },
                            { title: 'Bulan Ini', description: '.report bulan', rowId: '.report bulan' },
                            { title: 'Tahun Ini', description: '.report tahun', rowId: '.report tahun' },
                            { title: 'Semua', description: '.report all', rowId: '.report all' }
                        ]
                    }],
                    reply: [{ label: '📋 Semua Order', cmd: '.allorder' }],
                    footer: `© ${global.botName || 'Nova Bot'} · Report`
                })
            }
        }
    }
}
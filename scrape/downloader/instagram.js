import axios from 'axios'
import { load } from 'cheerio'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

async function fromHtml(url) {
    const { data: html } = await axios.get(url, {
        headers: {
            'User-Agent': UA,
            'Accept-Language': 'en-US,en;q=0.9'
        },
        timeout: 20000
    })

    const $ = load(html)
    const media = []

    const ogVideo = $('meta[property="og:video"]').attr('content')
    if (ogVideo) media.push({ type: 'video', url: ogVideo })

    const ogImage = $('meta[property="og:image"]').attr('content')
    if (ogImage) media.push({ type: 'image', url: ogImage })

    const scripts = $('script[type="application/ld+json"]').map((_, el) => $(el).html()).get()
    for (const s of scripts) {
        try {
            const json = JSON.parse(s)
            const items = json?.video || json?.image
            const arr = Array.isArray(items) ? items : items ? [items] : []
            for (const it of arr) {
                const u = typeof it === 'string' ? it : it?.contentUrl || it?.url
                if (!u) continue
                const type = /\.mp4|video/i.test(u) ? 'video' : 'image'
                if (!media.some(x => x.url === u)) media.push({ type, url: u })
            }
        } catch {}
    }

    return media
}

async function fromEmbed(url) {
    const shortcode = (url.match(/\/(p|reel|tv)\/([^/?#]+)/) || [])[2]
    if (!shortcode) throw new Error('Shortcode tidak ditemukan')

    const embedUrl = `https://www.instagram.com/p/${shortcode}/embed/captioned/`
    const { data: html } = await axios.get(embedUrl, {
        headers: { 'User-Agent': UA },
        timeout: 20000
    })

    const $ = load(html)
    const media = []

    const scripts = $('script').map((_, el) => $(el).html()).get()
    for (const s of scripts) {
        if (!s) continue
        const match = s.match(/"display_url":"([^"]+)"/g)
        if (match) {
            for (const m of match) {
                const u = m.match(/"display_url":"([^"]+)"/)?.[1]?.replace(/\\u0026/g, '&').replace(/\\/g, '')
                if (u && !media.some(x => x.url === u)) media.push({ type: 'image', url: u })
            }
        }
        const vidMatch = s.match(/"video_url":"([^"]+)"/g)
        if (vidMatch) {
            for (const m of vidMatch) {
                const u = m.match(/"video_url":"([^"]+)"/)?.[1]?.replace(/\\u0026/g, '&').replace(/\\/g, '')
                if (u && !media.some(x => x.url === u)) media.push({ type: 'video', url: u })
            }
        }
    }

    return media
}

async function fromPublicApi(url) {
    const { data } = await axios.get(
        `https://api.siputzx.my.id/api/d/igdl?url=${encodeURIComponent(url)}`,
        { timeout: 25000 }
    )

    const result = data?.result || []
    if (!Array.isArray(result) || !result.length) throw new Error('API kosong')

    return result.map(item => {
        const u = item.url || item.download_url
        const type = /\.mp4|video/i.test(u) || item.type === 'video' ? 'video' : 'image'
        return { type, url: u }
    }).filter(x => x.url)
}
export default async function instagram(url) {
    const methods = [
        { name: 'html', fn: fromHtml },
        { name: 'embed', fn: fromEmbed },
        { name: 'public-api', fn: fromPublicApi }
    ]

    const errors = []

    for (const m of methods) {
        try {
            const media = await m.fn(url)
            if (media && media.length) {
                const seen = new Set()
                const unique = media.filter(x => {
                    if (seen.has(x.url)) return false
                    seen.add(x.url)
                    return true
                })
                return { media: unique, method: m.name }
            }
            errors.push(`${m.name}: kosong`)
        } catch (e) {
            errors.push(`${m.name}: ${e.message}`)
        }
    }

    throw new Error(`Semua metode gagal → ${errors.join(' | ')}`)
}
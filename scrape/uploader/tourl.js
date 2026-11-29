import axios from 'axios'
import FormData from 'form-data'

async function uploadCatbox(buffer, filename) {
    try {
        const form = new FormData()
        form.append('reqtype', 'fileupload')
        form.append('fileToUpload', buffer, { filename })

        const { data } = await axios.post('https://catbox.moe/user/api.php', form, {
            headers: form.getHeaders(),
            timeout: 120000,
            maxBodyLength: Infinity,
            maxContentLength: Infinity
        })

        const url = String(data || '').trim()
        return url.startsWith('http') ? url : null
    } catch (e) {
        console.error('[Catbox]', e.message)
        return null
    }
}

async function upload0x0(buffer, filename, mime) {
    try {
        const form = new FormData()
        form.append('file', buffer, {
            filename,
            contentType: mime || 'application/octet-stream'
        })

        const { data } = await axios.post('https://0x0.st', form, {
            headers: {
                ...form.getHeaders(),
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
            },
            timeout: 120000,
            maxBodyLength: Infinity,
            maxContentLength: Infinity
        })

        const url = String(data || '').trim()
        return url.startsWith('http') ? url : null
    } catch (e) {
        console.error('[0x0]', e.message)
        return null
    }
}

async function uploadFileio(buffer, filename) {
    try {
        const form = new FormData()
        form.append('file', buffer, { filename })

        const { data } = await axios.post('https://file.io', form, {
            headers: form.getHeaders(),
            timeout: 180000,
            maxBodyLength: Infinity,
            maxContentLength: Infinity
        })

        const url = data?.link
        return (typeof url === 'string' && url.startsWith('http')) ? url : null
    } catch (e) {
        console.error('[File.io]', e.message)
        return null
    }
}

async function uploadUguu(buffer, filename) {
    try {
        const form = new FormData()
        form.append('files[]', buffer, { filename })

        const { data } = await axios.post('https://uguu.se/upload', form, {
            headers: form.getHeaders(),
            timeout: 120000,
            maxBodyLength: Infinity,
            maxContentLength: Infinity
        })

        const url = data?.files?.[0]?.url
        return (typeof url === 'string' && url.startsWith('http')) ? url : null
    } catch (e) {
        console.error('[Uguu]', e.message)
        return null
    }
}

export const UPLOAD_SERVERS = {
    catbox: {
        name: 'Catbox',
        desc: 'Permanen, max 200 MB',
        maxSize: 200 * 1024 * 1024,
        upload: uploadCatbox
    },
    '0x0': {
        name: '0x0.st',
        desc: 'Permanen, max 512 MB',
        maxSize: 512 * 1024 * 1024,
        upload: upload0x0
    },
    fileio: {
        name: 'File.io',
        desc: 'Sekali download, max 2 GB',
        maxSize: 2000 * 1024 * 1024,
        upload: uploadFileio
    },
    uguu: {
        name: 'Uguu',
        desc: 'Sementara (3 jam), max 128 MB',
        maxSize: 128 * 1024 * 1024,
        upload: uploadUguu
    }
}

export default {
    uploadCatbox,
    upload0x0,
    uploadFileio,
    uploadUguu,
    UPLOAD_SERVERS
}
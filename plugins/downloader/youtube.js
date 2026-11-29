import yts from 'yt-search';

let yt = null;
async function getScraper() {
  if (!yt) {
    const mod = await import('@denzy-official/youtube_scraper');
    yt = mod.default || mod;
  }
  return yt;
}

export default {
  command: ["play", "ytmp3", "ytmp4"],

  run: async (nov4, m, ctx) => {
    const { command, text, reply } = ctx;

    if (!text) {
      if (command === 'play') return reply('Ketik judul lagu.\nContoh: .play perfect ed sheeran');
      return reply(`Kirim judul atau link YouTube.\nContoh: .${command} https://youtu.be/xxxx`);
    }

    try {
      const scraper = await getScraper();

      if (command === 'play') {
        await reply('Mencari...');
        
        const search = await yts(text);
        if (!search.videos.length) return reply('Video tidak ditemukan.');
        
        const video = search.videos[0];
        
        await nov4.sendMessage(m.chat, {
          image: { url: video.thumbnail },
          caption: `🎵 *${video.title}*\n⏱ ${video.timestamp}\n\n_Mendownload audio..._`
        }, { quoted: m });
        
        const result = await scraper.ytmp3(video.url);
        const link = result?.download?.url;
        
        if (!link) return reply('Gagal: link audio tidak ditemukan.');
        
        await nov4.sendMessage(m.chat, {
          audio: { url: link },
          mimetype: 'audio/mpeg',
          fileName: `${video.title}.mp3`
        }, { quoted: m });
        
        return;
      }
      await reply('Memproses...');
      
      if (command === 'ytmp3') {
        const result = await scraper.ytmp3(text);
        const link = result?.download?.url;
        if (!link) return reply('Gagal: link audio tidak ditemukan.');
        
        await nov4.sendMessage(m.chat, {
          audio: { url: link },
          mimetype: 'audio/mpeg',
          fileName: `${result?.metadata?.title || 'audio'}.mp3`
        }, { quoted: m });
        
      } else if (command === 'ytmp4') {
        const result = await scraper.ytmp4(text);
        const link = result?.download?.url;
        if (!link) return reply('Gagal: link video tidak ditemukan.');
        
        await nov4.sendMessage(m.chat, {
          video: { url: link },
          mimetype: 'video/mp4',
          fileName: `${result?.metadata?.title || 'video'}.mp4`,
          caption: result?.metadata?.title || ''
        }, { quoted: m });
      }
      
    } catch (err) {
      console.error('[YT Error]', err.message);
      reply('Terjadi kesalahan. Coba lagi.');
    }
  }
};
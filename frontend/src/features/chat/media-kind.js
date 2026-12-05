export function chatMediaKind(type, url = '') {
  if (type?.startsWith('image/')) return 'image'
  if (type?.startsWith('video/')) return 'video'
  if (type?.startsWith('audio/')) return 'audio'
  if (/\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(url)) return 'image'
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) return 'video'
  if (/\.(mp3|m4a|wav|ogg|opus|aac)(\?|$)/i.test(url)) return 'audio'
  return null
}

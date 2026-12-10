import { AVATAR_MAX, isAvatar } from './preferences-storage'

/**
 * Reduz a foto escolhida para um quadrado de 256 px em JPEG (poucos KB): cabe
 * no aparelho e no banco, e nada sai do celular além dessa miniatura.
 */
export async function avatarFromFile(file: File, size = 256): Promise<string> {
  if (!file.type.startsWith('image/')) throw new TypeError('Escolha uma imagem.')
  const bitmap = await loadImage(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Não foi possível ler a imagem.')
  // recorte central (quadrado)
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)
  for (const q of [0.85, 0.7, 0.5]) {
    const url = canvas.toDataURL('image/jpeg', q)
    if (url.length <= AVATAR_MAX && isAvatar(url)) return url
  }
  throw new Error('A imagem ficou grande demais. Tente outra.')
}

function loadImage(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  if ('createImageBitmap' in window) return createImageBitmap(file)
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    img.src = url
  })
}

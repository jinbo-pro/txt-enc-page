import { AppError } from './config.js'

const CHUNK_SIZE = 0x8000

export function bytesToBase64(bytes) {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + CHUNK_SIZE))
  }
  return btoa(binary)
}

function base64ToBytes(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

/**
 * 严格解码 Base64：去除空白后校验字符集、长度与规范填充，等价于原项目
 * 先去空白再重新编码比对的做法。
 */
export function decodeBase64Strict(text) {
  const cleaned = text.replace(/\s/g, '')
  if (cleaned.length === 0 || cleaned.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new AppError('INVALID_BASE64', '密文不是有效的 Base64')
  }
  let bytes
  try {
    bytes = base64ToBytes(cleaned)
  } catch {
    throw new AppError('INVALID_BASE64', '密文不是有效的 Base64')
  }
  if (bytesToBase64(bytes) !== cleaned) {
    throw new AppError('INVALID_BASE64', '密文不是有效的 Base64')
  }
  return bytes
}

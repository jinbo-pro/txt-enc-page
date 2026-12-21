import { MAX_INPUT_BYTES } from '../crypto/config.js'

export const MAX_BYTES = MAX_INPUT_BYTES

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) {
    const value = bytes / 1024
    return `${value.toFixed(value < 10 ? 2 : 1)} KB`
  }
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

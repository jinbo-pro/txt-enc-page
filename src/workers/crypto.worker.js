import { decryptText, encryptText } from '../crypto/text.js'

self.onmessage = async (event) => {
  const { id, action, payload } = event.data || {}
  try {
    const result = action === 'encrypt' ? await encryptText(payload) : await decryptText(payload)
    self.postMessage({ id, ok: true, result })
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: {
        code: error?.code || 'UNKNOWN',
        message: error?.message || '处理失败，请重试',
      },
    })
  }
}

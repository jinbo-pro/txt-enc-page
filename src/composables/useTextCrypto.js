import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  MAX_INPUT_BYTES,
  DEFAULT_COMPRESSION_TYPE,
  DEFAULT_SCRYPT_PROFILE,
} from '../crypto/config.js'

const encoder = new TextEncoder()

function byteLength(text) {
  if (!text) return 0
  return encoder.encode(text).length
}

function formatTimestamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

export function useTextCrypto() {
  const mode = ref('encrypt')
  const inputText = ref('')
  const outputText = ref('')
  const password = ref('')
  const processing = ref(false)
  const error = ref('')
  const notice = ref('')
  const metadata = ref(null)
  const compressionEnabled = ref(true)
  const scryptProfile = ref(DEFAULT_SCRYPT_PROFILE)

  let worker = null
  let requestId = 0
  let noticeTimer = null

  const isEncrypt = computed(() => mode.value === 'encrypt')
  const inputBytes = computed(() => byteLength(inputText.value))
  const isOverLimit = computed(() => inputBytes.value > MAX_INPUT_BYTES)
  const canSubmit = computed(
    () => Boolean(inputText.value) && Boolean(password.value) && !processing.value && !isOverLimit.value,
  )

  function getWorker() {
    if (!worker) {
      worker = new Worker(new URL('../workers/crypto.worker.js', import.meta.url), {
        type: 'module',
      })
    }
    return worker
  }

  function terminateWorker() {
    if (worker) {
      worker.terminate()
      worker = null
    }
  }

  function runWorker(action, payload) {
    return new Promise((resolve, reject) => {
      const currentWorker = getWorker()
      const id = (requestId += 1)
      const onMessage = (event) => {
        if (event.data?.id !== id) return
        currentWorker.removeEventListener('message', onMessage)
        currentWorker.removeEventListener('error', onError)
        if (event.data.ok) resolve(event.data.result)
        else {
          reject(
            Object.assign(new Error(event.data.error?.message || '处理失败，请重试'), {
              code: event.data.error?.code,
            }),
          )
        }
      }
      const onError = () => {
        currentWorker.removeEventListener('message', onMessage)
        currentWorker.removeEventListener('error', onError)
        terminateWorker()
        reject(new Error('处理组件运行失败，请刷新页面后重试'))
      }
      currentWorker.addEventListener('message', onMessage)
      currentWorker.addEventListener('error', onError)
      currentWorker.postMessage({ id, action, payload })
    })
  }

  function showNotice(text) {
    notice.value = text
    if (noticeTimer) clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => {
      notice.value = ''
    }, 2000)
  }

  function clearError() {
    error.value = ''
  }

  function clearAll() {
    if (processing.value) return
    inputText.value = ''
    outputText.value = ''
    metadata.value = null
    error.value = ''
  }

  watch(mode, () => {
    inputText.value = ''
    outputText.value = ''
    password.value = ''
    metadata.value = null
    error.value = ''
    notice.value = ''
  })

  watch([inputText, password], () => {
    if (error.value) error.value = ''
  })

  async function submit() {
    if (processing.value) return
    error.value = ''
    if (!inputText.value) {
      error.value = isEncrypt.value ? '请输入要加密的文本' : '请输入 Base64 密文'
      return
    }
    if (!password.value) {
      error.value = '请输入密码'
      return
    }
    if (isOverLimit.value) {
      error.value = '输入内容不能超过 5MB'
      return
    }
    processing.value = true
    outputText.value = ''
    metadata.value = null
    try {
      const result = isEncrypt.value
        ? await runWorker('encrypt', {
            text: inputText.value,
            password: password.value,
            compressionType: compressionEnabled.value ? DEFAULT_COMPRESSION_TYPE : 2,
            scryptProfile: scryptProfile.value,
          })
        : await runWorker('decrypt', { text: inputText.value, password: password.value })
      outputText.value = result.text
      metadata.value = result
      showNotice(result.text === '' ? '解密结果为空' : isEncrypt.value ? '加密完成' : '解密完成')
    } catch (err) {
      error.value = err?.message || '处理失败，请重试'
    } finally {
      processing.value = false
    }
  }

  async function loadFile(file) {
    if (processing.value) return
    error.value = ''
    if (!file) return
    if (!/\.txt$/i.test(file.name)) {
      error.value = '仅支持上传 TXT 文件'
      return
    }
    if (file.size > MAX_INPUT_BYTES) {
      error.value = '文件大小不能超过 5MB'
      return
    }
    try {
      const raw = await file.text()
      const text = raw.replace(/^\uFEFF/, '')
      if (byteLength(text) > MAX_INPUT_BYTES) {
        error.value = '文件内容不能超过 5MB'
        return
      }
      inputText.value = text
      outputText.value = ''
      metadata.value = null
      showNotice(`已读取 ${file.name}`)
    } catch {
      error.value = '读取文件失败，请重试'
    }
  }

  async function copyOutput() {
    if (!outputText.value) return
    error.value = ''
    try {
      await navigator.clipboard.writeText(outputText.value)
      showNotice('已复制')
    } catch {
      error.value = '复制失败，请手动复制'
    }
  }

  function downloadOutput() {
    if (!outputText.value) return
    const prefix = isEncrypt.value ? 'encrypted-base64' : 'decrypted-text'
    const fileName = `${prefix}-${formatTimestamp()}.txt`
    const blob = new Blob([outputText.value], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showNotice('已开始下载')
  }

  onBeforeUnmount(() => {
    terminateWorker()
    if (noticeTimer) clearTimeout(noticeTimer)
  })

  return {
    mode,
    inputText,
    outputText,
    password,
    processing,
    error,
    notice,
    metadata,
    compressionEnabled,
    scryptProfile,
    isEncrypt,
    inputBytes,
    isOverLimit,
    canSubmit,
    submit,
    clearAll,
    loadFile,
    copyOutput,
    downloadOutput,
    clearError,
  }
}

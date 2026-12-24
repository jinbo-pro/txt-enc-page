import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  MAX_INPUT_BYTES,
  DEFAULT_COMPRESSION_TYPE,
  DEFAULT_SCRYPT_PROFILE,
} from '../crypto/config.js'
import { t, translateError } from '../i18n/index.js'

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
  const errorState = ref(null)
  const noticeState = ref(null)
  const metadata = ref(null)
  const compressionEnabled = ref(true)
  const scryptProfile = ref(DEFAULT_SCRYPT_PROFILE)

  let worker = null
  let requestId = 0
  let noticeTimer = null

  const error = computed(() => {
    const state = errorState.value
    if (!state) return ''
    return state.key ? t(state.key, state.params) : translateError(state)
  })
  const notice = computed(() => {
    const state = noticeState.value
    if (!state) return ''
    return state.key ? t(state.key, state.params) : state.text || ''
  })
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
            Object.assign(new Error(event.data.error?.message || t('error.processFailed')), {
              code: event.data.error?.code,
            }),
          )
        }
      }
      const onError = () => {
        currentWorker.removeEventListener('message', onMessage)
        currentWorker.removeEventListener('error', onError)
        terminateWorker()
        reject(
          Object.assign(new Error(t('error.code.WORKER_FAILED')), { code: 'WORKER_FAILED' }),
        )
      }
      currentWorker.addEventListener('message', onMessage)
      currentWorker.addEventListener('error', onError)
      currentWorker.postMessage({ id, action, payload })
    })
  }

  function showNotice(key, params) {
    noticeState.value = { key, params }
    if (noticeTimer) clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => {
      noticeState.value = null
    }, 2000)
  }

  function setErrorKey(key, params) {
    errorState.value = { key, params }
  }

  function clearError() {
    errorState.value = null
  }

  function clearAll() {
    if (processing.value) return
    inputText.value = ''
    outputText.value = ''
    metadata.value = null
    errorState.value = null
  }

  watch(mode, () => {
    inputText.value = ''
    outputText.value = ''
    password.value = ''
    metadata.value = null
    errorState.value = null
    noticeState.value = null
  })

  watch([inputText, password], () => {
    if (errorState.value) errorState.value = null
  })

  async function submit() {
    if (processing.value) return
    errorState.value = null
    if (!inputText.value) {
      setErrorKey(isEncrypt.value ? 'error.inputEncryptRequired' : 'error.inputDecryptRequired')
      return
    }
    if (!password.value) {
      setErrorKey('error.passwordRequired')
      return
    }
    if (isOverLimit.value) {
      setErrorKey('error.inputTooLarge')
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
      if (result.text === '') showNotice('notice.decryptedEmpty')
      else showNotice(isEncrypt.value ? 'notice.encrypted' : 'notice.decrypted')
    } catch (err) {
      errorState.value = err?.code || err?.message ? err : { key: 'error.processFailed' }
    } finally {
      processing.value = false
    }
  }

  async function loadFile(file) {
    if (processing.value) return
    errorState.value = null
    if (!file) return
    if (!/\.txt$/i.test(file.name)) {
      setErrorKey('error.txtOnly')
      return
    }
    if (file.size > MAX_INPUT_BYTES) {
      setErrorKey('error.fileTooLarge')
      return
    }
    try {
      const raw = await file.text()
      const text = raw.replace(/^\uFEFF/, '')
      if (byteLength(text) > MAX_INPUT_BYTES) {
        setErrorKey('error.fileContentTooLarge')
        return
      }
      inputText.value = text
      outputText.value = ''
      metadata.value = null
      showNotice('notice.fileLoaded', { name: file.name })
    } catch {
      setErrorKey('error.fileReadFailed')
    }
  }

  async function copyOutput() {
    if (!outputText.value) return
    errorState.value = null
    try {
      await navigator.clipboard.writeText(outputText.value)
      showNotice('notice.copied')
    } catch {
      setErrorKey('error.copyFailed')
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
    showNotice('notice.downloadStarted')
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

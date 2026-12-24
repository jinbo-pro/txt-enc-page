import { ref, watch } from 'vue'

export const LOCALE_STORAGE_KEY = 'txt-enc.locale'
export const SUPPORTED_LOCALES = Object.freeze(['zh', 'en'])
export const LOCALE_OPTIONS = Object.freeze([
  { value: 'zh', label: '中文' },
  { value: 'en', label: 'English' },
])

const messages = {
  zh: {
    'app.title': '文本加解密 · FENC',
    'header.title': '文本加解密',
    'header.subtitlePrefix': '基于 FENC v1 协议，与',
    'header.subtitleLink': '原项目',
    'header.subtitleSuffix': '文本密文双向互通',
    'header.localOnly': '本地处理 · 不上传',
    'input.labelEncrypt': '原始文本',
    'input.labelDecrypt': 'Base64 密文',
    'input.placeholderEncrypt': '输入要加密的文本',
    'input.placeholderDecrypt': '输入 Base64 密文',
    'input.upload': '上传 TXT',
    'input.clear': '清空',
    'input.clearAria': '清空输入',
    'input.overLimit': '已超出 5MB 限制',
    'output.labelDecrypt': '解密结果',
    'output.placeholder': '处理结果',
    'output.copy': '复制',
    'output.download': '下载 TXT',
    'output.charCount': '0 字符',
    'password.label': '密码',
    'password.placeholder': '请输入密码',
    'password.show': '显示密码',
    'password.hide': '隐藏密码',
    'password.noteEncrypt': '密码仅用于本次加密，不会被保存或上传。',
    'password.noteDecrypt': '密码仅用于本次解密，不会被保存或上传。',
    'submit.processing': '正在处理…',
    'submit.encrypt': '开始加密',
    'submit.decrypt': '开始解密',
    'error.dismiss': '关闭错误提示',
    'tabs.aria': '功能切换',
    'tabs.encrypt': '加密',
    'tabs.decrypt': '解密',
    'tabs.settings': '设置',
    'settings.aria': '设置',
    'settings.title': '加密设置',
    'settings.description': '以下选项仅作用于加密；解密时会自动按密文中的参数处理。',
    'settings.compression.title': '压缩内容',
    'settings.compression.description': '使用 Gzip 压缩明文，可减小密文体积',
    'settings.scrypt.title': 'scrypt 档位',
    'settings.scrypt.description': '决定密钥派生强度，档位越高越安全但加密越慢',
    'settings.scrypt.logN': '（logN={logN}）',
    'settings.language.title': '语言',
    'settings.language.description': '界面显示语言',
    'settings.footer.local': '所有加解密均在浏览器本地完成，不会上传任何数据。',
    'settings.footer.protocolPrefix': '基于 FENC v1 协议，与',
    'settings.footer.protocolLink': '原项目',
    'settings.footer.protocolSuffix': '文本密文双向互通。',
    'compression.type.0': 'Gzip',
    'compression.type.1': 'Brotli',
    'compression.type.2': '不压缩',
    'scrypt.standard.label': '标准',
    'scrypt.standard.description': '安全与速度均衡',
    'scrypt.performance.label': '性能',
    'scrypt.performance.description': '速度最快，适合低性能设备',
    'scrypt.secure.label': '安全',
    'scrypt.secure.description': '最慢，抗暴力破解更强',
    'error.inputEncryptRequired': '请输入要加密的文本',
    'error.inputDecryptRequired': '请输入 Base64 密文',
    'error.passwordRequired': '请输入密码',
    'error.inputTooLarge': '输入内容不能超过 5MB',
    'error.processFailed': '处理失败，请重试',
    'error.txtOnly': '仅支持上传 TXT 文件',
    'error.fileTooLarge': '文件大小不能超过 5MB',
    'error.fileContentTooLarge': '文件内容不能超过 5MB',
    'error.fileReadFailed': '读取文件失败，请重试',
    'error.copyFailed': '复制失败，请手动复制',
    'error.code.PASSWORD_REQUIRED': '请输入密码',
    'error.code.INVALID_INPUT': '输入内容无效',
    'error.code.INPUT_TOO_LARGE': '输入内容不能超过 5MB',
    'error.code.ENCRYPT_FAILED': '文本加密失败',
    'error.code.DECRYPT_FAILED': '密码错误或密文已损坏',
    'error.code.INVALID_FORMAT': '密文格式无效或数据不完整',
    'error.code.INVALID_CONFIG': '加密配置无效',
    'error.code.UNSUPPORTED_PUBLIC_KEY': '该密文使用公钥加密，暂不支持解密',
    'error.code.UNSUPPORTED_BROTLI': '该密文使用 Brotli 压缩，暂不支持解密',
    'error.code.OUTPUT_TOO_LARGE': '解密结果超过 5MB 限制',
    'error.code.INVALID_BASE64': '密文不是有效的 Base64',
    'error.code.WORKER_FAILED': '处理组件运行失败，请刷新页面后重试',
    'error.code.UNKNOWN': '处理失败，请重试',
    'notice.encrypted': '加密完成',
    'notice.decrypted': '解密完成',
    'notice.decryptedEmpty': '解密结果为空',
    'notice.fileLoaded': '已读取 {name}',
    'notice.copied': '已复制',
    'notice.downloadStarted': '已开始下载',
  },
  en: {
    'app.title': 'Text Encryption · FENC',
    'header.title': 'Text Encryption',
    'header.subtitlePrefix': 'Two-way compatible with the ',
    'header.subtitleLink': 'original project',
    'header.subtitleSuffix': "'s text ciphertext, based on the FENC v1 protocol",
    'header.localOnly': 'Processed locally · Never uploaded',
    'input.labelEncrypt': 'Plain text',
    'input.labelDecrypt': 'Base64 ciphertext',
    'input.placeholderEncrypt': 'Enter text to encrypt',
    'input.placeholderDecrypt': 'Enter Base64 ciphertext',
    'input.upload': 'Upload TXT',
    'input.clear': 'Clear',
    'input.clearAria': 'Clear input',
    'input.overLimit': 'Exceeds the 5 MB limit',
    'output.labelDecrypt': 'Decrypted text',
    'output.placeholder': 'Result',
    'output.copy': 'Copy',
    'output.download': 'Download TXT',
    'output.charCount': '0 characters',
    'password.label': 'Password',
    'password.placeholder': 'Enter password',
    'password.show': 'Show password',
    'password.hide': 'Hide password',
    'password.noteEncrypt': 'The password is only used for this encryption and is never saved or uploaded.',
    'password.noteDecrypt': 'The password is only used for this decryption and is never saved or uploaded.',
    'submit.processing': 'Processing…',
    'submit.encrypt': 'Encrypt',
    'submit.decrypt': 'Decrypt',
    'error.dismiss': 'Dismiss error',
    'tabs.aria': 'Switch function',
    'tabs.encrypt': 'Encrypt',
    'tabs.decrypt': 'Decrypt',
    'tabs.settings': 'Settings',
    'settings.aria': 'Settings',
    'settings.title': 'Encryption settings',
    'settings.description':
      'These options apply to encryption only; decryption uses the parameters stored in the ciphertext.',
    'settings.compression.title': 'Compress content',
    'settings.compression.description': 'Compress plaintext with Gzip to reduce ciphertext size',
    'settings.scrypt.title': 'scrypt profile',
    'settings.scrypt.description':
      'Controls key derivation strength. Higher profiles are more secure but slower.',
    'settings.scrypt.logN': ' (logN={logN})',
    'settings.language.title': 'Language',
    'settings.language.description': 'Interface display language',
    'settings.footer.local':
      'All encryption and decryption happen locally in your browser; no data is uploaded.',
    'settings.footer.protocolPrefix': 'Two-way compatible with the ',
    'settings.footer.protocolLink': 'original project',
    'settings.footer.protocolSuffix': "'s text ciphertext, based on the FENC v1 protocol.",
    'compression.type.0': 'Gzip',
    'compression.type.1': 'Brotli',
    'compression.type.2': 'None',
    'scrypt.standard.label': 'Standard',
    'scrypt.standard.description': 'Balanced security and speed',
    'scrypt.performance.label': 'Performance',
    'scrypt.performance.description': 'Fastest, suitable for low-end devices',
    'scrypt.secure.label': 'Secure',
    'scrypt.secure.description': 'Slowest, stronger resistance to brute force',
    'error.inputEncryptRequired': 'Please enter the text to encrypt',
    'error.inputDecryptRequired': 'Please enter the Base64 ciphertext',
    'error.passwordRequired': 'Please enter the password',
    'error.inputTooLarge': 'Input must not exceed 5 MB',
    'error.processFailed': 'Processing failed. Please try again.',
    'error.txtOnly': 'Only TXT files are supported',
    'error.fileTooLarge': 'File size must not exceed 5 MB',
    'error.fileContentTooLarge': 'File content must not exceed 5 MB',
    'error.fileReadFailed': 'Failed to read the file. Please try again.',
    'error.copyFailed': 'Copy failed. Please copy manually.',
    'error.code.PASSWORD_REQUIRED': 'Please enter the password',
    'error.code.INVALID_INPUT': 'Invalid input',
    'error.code.INPUT_TOO_LARGE': 'Input must not exceed 5 MB',
    'error.code.ENCRYPT_FAILED': 'Text encryption failed',
    'error.code.DECRYPT_FAILED': 'Incorrect password or corrupted ciphertext',
    'error.code.INVALID_FORMAT': 'Invalid or incomplete ciphertext format',
    'error.code.INVALID_CONFIG': 'Invalid encryption configuration',
    'error.code.UNSUPPORTED_PUBLIC_KEY': 'Public-key encrypted data is not supported',
    'error.code.UNSUPPORTED_BROTLI': 'Brotli-compressed data is not supported',
    'error.code.OUTPUT_TOO_LARGE': 'Decrypted result exceeds the 5 MB limit',
    'error.code.INVALID_BASE64': 'Ciphertext is not valid Base64',
    'error.code.WORKER_FAILED': 'The processing component failed. Please refresh the page and try again.',
    'error.code.UNKNOWN': 'Processing failed. Please try again.',
    'notice.encrypted': 'Encryption complete',
    'notice.decrypted': 'Decryption complete',
    'notice.decryptedEmpty': 'Decryption result is empty',
    'notice.fileLoaded': 'Loaded {name}',
    'notice.copied': 'Copied',
    'notice.downloadStarted': 'Download started',
  },
}

function normalizeLocale(value) {
  return SUPPORTED_LOCALES.includes(value) ? value : null
}

function detectLocale() {
  try {
    const saved = normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY))
    if (saved) return saved
  } catch {
    // 忽略本地存储不可用的情况
  }
  const systemLanguage = typeof navigator !== 'undefined' ? navigator.language : ''
  if (!systemLanguage) return 'zh'
  return systemLanguage.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

export const locale = ref(detectLocale())

export function t(key, params) {
  const template = messages[locale.value]?.[key] ?? messages.zh[key] ?? key
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  )
}

function hasMessage(key) {
  return Boolean(messages[locale.value]?.[key] ?? messages.zh[key])
}

export function setLocale(value) {
  const next = normalizeLocale(value)
  if (!next) return
  locale.value = next
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next)
  } catch {
    // 忽略本地存储不可用的情况
  }
}

export function translateError(err) {
  const code = err?.code
  if (code && locale.value !== 'zh') {
    const key = `error.code.${code}`
    if (hasMessage(key)) return t(key)
  }
  return err?.message || t('error.code.UNKNOWN')
}

function applyDocumentLocale(value) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = value === 'zh' ? 'zh-CN' : 'en'
  document.title = t('app.title')
}

watch(locale, applyDocumentLocale, { immediate: true })

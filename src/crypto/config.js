/**
 * FENC v1 协议常量与配置表，数值与参考项目 preload/config.ts 保持一致。
 */

export const FILE_MAGIC = 'FENC'
export const MAGIC_SIZE = 4
export const CURRENT_PROTOCOL_VERSION = 1
export const CONFIG_LENGTH_OFFSET = 2
export const CONFIG_LENGTH_SIZE = 2
export const COMPRESSION_TYPE_OFFSET = 4
export const ENCRYPTION_TYPE_OFFSET = 5
export const CHUNK_SIZE_OFFSET = 6
export const PAYLOAD_NONCE_PREFIX_OFFSET = 10
export const PAYLOAD_NONCE_PREFIX_SIZE = 8
export const WRAP_IV_OFFSET = 18
export const IV_SIZE = 12
export const WRAPPED_DEK_OFFSET = 30
export const DEK_SIZE = 32
export const WRAP_AUTH_TAG_OFFSET = 62
export const AUTH_TAG_SIZE = 16
export const KEY_METADATA_OFFSET = 78
export const SCRYPT_PROFILE_OFFSET = 78
export const SALT_OFFSET = 79
export const SALT_SIZE = 24
export const PASSWORD_FILE_METADATA_OFFSET = 103
export const RECIPIENT_FINGERPRINT_OFFSET = 78
export const RECIPIENT_FINGERPRINT_SIZE = 32
export const EPHEMERAL_PUBLIC_KEY_OFFSET = 110
export const EPHEMERAL_PUBLIC_KEY_SIZE = 44
export const HKDF_SALT_OFFSET = 154
export const HKDF_SALT_SIZE = 32
export const PUBLIC_KEY_FILE_METADATA_OFFSET = 186
export const ORIGINAL_EXTENSION_LENGTH_SIZE = 2
export const MAX_ORIGINAL_EXTENSION_SIZE = 1024
export const PASSWORD_CONFIG_SIZE = PASSWORD_FILE_METADATA_OFFSET + ORIGINAL_EXTENSION_LENGTH_SIZE
export const PUBLIC_KEY_CONFIG_SIZE = PUBLIC_KEY_FILE_METADATA_OFFSET + ORIGINAL_EXTENSION_LENGTH_SIZE
export const MAX_CONFIG_SIZE = PUBLIC_KEY_CONFIG_SIZE + MAX_ORIGINAL_EXTENSION_SIZE
export const MIN_HEADER_SIZE = MAGIC_SIZE + PASSWORD_CONFIG_SIZE
export const MIN_ENCRYPTED_SIZE = MIN_HEADER_SIZE + 5 + AUTH_TAG_SIZE

export const DEFAULT_CHUNK_SIZE = 1024 * 1024
export const MIN_CHUNK_SIZE = 64 * 1024
export const MAX_CHUNK_SIZE = 16 * 1024 * 1024
export const CHUNK_LENGTH_SIZE = 4
export const CHUNK_FLAGS_SIZE = 1
export const CHUNK_HEADER_SIZE = CHUNK_LENGTH_SIZE + CHUNK_FLAGS_SIZE
export const FINAL_CHUNK_FLAG = 0x01
export const MAX_CHUNK_INDEX = 0xffffffff
export const PAYLOAD_KEY_INFO = 'FENC/v1/payload-key'

export const MAX_INPUT_BYTES = 5 * 1024 * 1024
export const DEFAULT_COMPRESSION_TYPE = 0
export const DEFAULT_SCRYPT_PROFILE = 0
export const TEXT_ORIGINAL_EXTENSION = '.txt'

export const COMPRESSION_LABELS = Object.freeze({
  0: 'Gzip',
  1: 'Brotli',
  2: '不压缩',
})

export const SCRYPT_PROFILES = Object.freeze({
  0: Object.freeze({ name: 'standard', label: '标准', logN: 14, r: 8, p: 1, dkLen: 32 }),
  1: Object.freeze({ name: 'performance', label: '性能', logN: 13, r: 8, p: 1, dkLen: 32 }),
  2: Object.freeze({ name: 'secure', label: '安全', logN: 16, r: 8, p: 1, dkLen: 32 }),
})

export class AppError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'AppError'
    this.code = code
  }
}

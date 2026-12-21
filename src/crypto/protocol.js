/**
 * FENC v1 配置区与分块头的编码、解析与校验。
 */

import {
  AppError,
  FILE_MAGIC,
  MAGIC_SIZE,
  CURRENT_PROTOCOL_VERSION,
  CONFIG_LENGTH_OFFSET,
  COMPRESSION_TYPE_OFFSET,
  ENCRYPTION_TYPE_OFFSET,
  CHUNK_SIZE_OFFSET,
  PAYLOAD_NONCE_PREFIX_OFFSET,
  PAYLOAD_NONCE_PREFIX_SIZE,
  WRAP_IV_OFFSET,
  IV_SIZE,
  SCRYPT_PROFILE_OFFSET,
  SALT_OFFSET,
  SALT_SIZE,
  PASSWORD_FILE_METADATA_OFFSET,
  RECIPIENT_FINGERPRINT_OFFSET,
  RECIPIENT_FINGERPRINT_SIZE,
  EPHEMERAL_PUBLIC_KEY_OFFSET,
  EPHEMERAL_PUBLIC_KEY_SIZE,
  HKDF_SALT_OFFSET,
  HKDF_SALT_SIZE,
  PUBLIC_KEY_FILE_METADATA_OFFSET,
  ORIGINAL_EXTENSION_LENGTH_SIZE,
  MAX_ORIGINAL_EXTENSION_SIZE,
  PASSWORD_CONFIG_SIZE,
  MAX_CONFIG_SIZE,
  DEFAULT_CHUNK_SIZE,
  MIN_CHUNK_SIZE,
  MAX_CHUNK_SIZE,
  CHUNK_HEADER_SIZE,
  FINAL_CHUNK_FLAG,
  MAX_CHUNK_INDEX,
  SCRYPT_PROFILES,
} from './config.js'

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8')

export const FILE_MAGIC_BYTES = encoder.encode(FILE_MAGIC)

export function concatBytes(chunks, totalLength) {
  if (chunks.length === 1) return chunks[0]
  let total = totalLength
  if (total == null) {
    total = 0
    for (const chunk of chunks) total += chunk.length
  }
  const result = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.length
  }
  return result
}

export function randomBytes(length) {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

function readUInt16BE(bytes, offset) {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function writeUInt16BE(bytes, offset, value) {
  bytes[offset] = (value >>> 8) & 0xff
  bytes[offset + 1] = value & 0xff
}

function writeUInt32BE(bytes, offset, value) {
  bytes[offset] = (value >>> 24) & 0xff
  bytes[offset + 1] = (value >>> 16) & 0xff
  bytes[offset + 2] = (value >>> 8) & 0xff
  bytes[offset + 3] = value & 0xff
}

function readUInt32BE(bytes, offset) {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  )
}

export function getScryptProfile(code) {
  if (!Number.isInteger(code) || !Object.prototype.hasOwnProperty.call(SCRYPT_PROFILES, code)) {
    return undefined
  }
  return SCRYPT_PROFILES[code]
}

function encodeOriginalExtension(originalExtension) {
  if (typeof originalExtension !== 'string') {
    throw new AppError('INVALID_CONFIG', '原文件后缀必须是字符串')
  }
  if (originalExtension && !originalExtension.startsWith('.')) {
    throw new AppError('INVALID_CONFIG', '原文件后缀必须以点号开头')
  }
  if (/[\\/\0]/.test(originalExtension)) {
    throw new AppError('INVALID_CONFIG', '原文件后缀包含非法字符')
  }
  const bytes = encoder.encode(originalExtension)
  if (bytes.length > MAX_ORIGINAL_EXTENSION_SIZE) {
    throw new AppError('INVALID_CONFIG', `原文件后缀不能超过 ${MAX_ORIGINAL_EXTENSION_SIZE} 字节`)
  }
  return bytes
}

/**
 * 生成密码方式的 v1 配置区，仅写入随机字段，DEK 包装字段由调用方填充。
 */
export function encodePasswordConfig(compressionType, scryptProfile, originalExtension = '') {
  if (![0, 1, 2].includes(compressionType)) {
    throw new AppError('INVALID_CONFIG', '不支持的压缩方式')
  }
  if (compressionType === 1) {
    throw new AppError('UNSUPPORTED_BROTLI', '暂不支持 Brotli 压缩')
  }
  if (!getScryptProfile(scryptProfile)) {
    throw new AppError('INVALID_CONFIG', '不支持的 scrypt 配置档位')
  }
  const extension = encodeOriginalExtension(originalExtension)
  const configSize =
    PASSWORD_FILE_METADATA_OFFSET + ORIGINAL_EXTENSION_LENGTH_SIZE + extension.length
  const config = new Uint8Array(configSize)
  writeUInt16BE(config, 0, CURRENT_PROTOCOL_VERSION)
  writeUInt16BE(config, CONFIG_LENGTH_OFFSET, configSize)
  config[COMPRESSION_TYPE_OFFSET] = compressionType
  config[ENCRYPTION_TYPE_OFFSET] = 0
  writeUInt32BE(config, CHUNK_SIZE_OFFSET, DEFAULT_CHUNK_SIZE)
  config.set(randomBytes(PAYLOAD_NONCE_PREFIX_SIZE), PAYLOAD_NONCE_PREFIX_OFFSET)
  config.set(randomBytes(IV_SIZE), WRAP_IV_OFFSET)
  config[SCRYPT_PROFILE_OFFSET] = scryptProfile
  config.set(randomBytes(SALT_SIZE), SALT_OFFSET)
  writeUInt16BE(config, PASSWORD_FILE_METADATA_OFFSET, extension.length)
  config.set(extension, PASSWORD_FILE_METADATA_OFFSET + ORIGINAL_EXTENSION_LENGTH_SIZE)
  return config
}

export function assertFileMagic(buffer) {
  if (!(buffer instanceof Uint8Array) || buffer.length < MAGIC_SIZE) {
    throw new AppError('INVALID_FORMAT', '文件魔数字段不完整')
  }
  for (let index = 0; index < MAGIC_SIZE; index += 1) {
    if (buffer[index] !== FILE_MAGIC_BYTES[index]) {
      throw new AppError('INVALID_FORMAT', `不是有效的 ${FILE_MAGIC} 加密数据`)
    }
  }
}

function decodeProtocolVersion(buffer) {
  if (!(buffer instanceof Uint8Array) || buffer.length < 2) {
    throw new AppError('INVALID_FORMAT', '协议版本字段不完整')
  }
  const version = readUInt16BE(buffer, 0)
  if (version !== CURRENT_PROTOCOL_VERSION) {
    throw new AppError('INVALID_FORMAT', `不支持的协议版本：${version}`)
  }
  return version
}

function getVersionedConfigSize(buffer) {
  const version = decodeProtocolVersion(buffer)
  if (buffer.length < CONFIG_LENGTH_OFFSET + 2) {
    throw new AppError('INVALID_FORMAT', '配置区长度字段不完整')
  }
  const configSize = readUInt16BE(buffer, CONFIG_LENGTH_OFFSET)
  if (configSize < PASSWORD_CONFIG_SIZE || configSize > MAX_CONFIG_SIZE) {
    throw new AppError('INVALID_FORMAT', `v${version} 配置区长度无效：${configSize} 字节`)
  }
  return configSize
}

export function decodeFileConfig(config) {
  const version = decodeProtocolVersion(config)
  const configSize = getVersionedConfigSize(config)
  if (config.length !== configSize) {
    throw new AppError(
      'INVALID_FORMAT',
      `v${version} 配置区不完整：声明 ${configSize} 字节，实际为 ${config.length} 字节`,
    )
  }

  const compressionType = config[COMPRESSION_TYPE_OFFSET]
  const encryptionType = config[ENCRYPTION_TYPE_OFFSET]
  if (![0, 1, 2].includes(compressionType)) {
    throw new AppError('INVALID_FORMAT', `不支持的压缩方式编号：${compressionType}`)
  }
  if (![0, 1].includes(encryptionType)) {
    throw new AppError('INVALID_FORMAT', `不支持的加密方式编号：${encryptionType}`)
  }

  const fileMetadataOffset =
    encryptionType === 0 ? PASSWORD_FILE_METADATA_OFFSET : PUBLIC_KEY_FILE_METADATA_OFFSET
  if (configSize < fileMetadataOffset + ORIGINAL_EXTENSION_LENGTH_SIZE) {
    throw new AppError('INVALID_FORMAT', `加密方式 ${encryptionType} 的配置区长度无效`)
  }

  let scryptProfile = 0
  let salt = new Uint8Array(0)
  let recipientFingerprint = new Uint8Array(0)
  let ephemeralPublicKey = new Uint8Array(0)
  let hkdfSalt = new Uint8Array(0)
  if (encryptionType === 0) {
    const rawProfile = config[SCRYPT_PROFILE_OFFSET]
    if (![0, 1, 2].includes(rawProfile)) {
      throw new AppError('INVALID_FORMAT', `不支持的 scrypt 配置档位：${rawProfile}`)
    }
    scryptProfile = rawProfile
    salt = config.subarray(SALT_OFFSET, SALT_OFFSET + SALT_SIZE)
  } else {
    recipientFingerprint = config.subarray(
      RECIPIENT_FINGERPRINT_OFFSET,
      RECIPIENT_FINGERPRINT_OFFSET + RECIPIENT_FINGERPRINT_SIZE,
    )
    ephemeralPublicKey = config.subarray(
      EPHEMERAL_PUBLIC_KEY_OFFSET,
      EPHEMERAL_PUBLIC_KEY_OFFSET + EPHEMERAL_PUBLIC_KEY_SIZE,
    )
    hkdfSalt = config.subarray(HKDF_SALT_OFFSET, HKDF_SALT_OFFSET + HKDF_SALT_SIZE)
    if ([recipientFingerprint, ephemeralPublicKey, hkdfSalt].some((item) => item.every((byte) => byte === 0))) {
      throw new AppError('INVALID_FORMAT', '公钥加密配置字段不完整')
    }
  }

  const chunkSize = readUInt32BE(config, CHUNK_SIZE_OFFSET)
  if (chunkSize < MIN_CHUNK_SIZE || chunkSize > MAX_CHUNK_SIZE) {
    throw new AppError('INVALID_FORMAT', `分块大小无效：${chunkSize}`)
  }

  const extensionSize = readUInt16BE(config, fileMetadataOffset)
  if (
    extensionSize > MAX_ORIGINAL_EXTENSION_SIZE ||
    configSize !== fileMetadataOffset + ORIGINAL_EXTENSION_LENGTH_SIZE + extensionSize
  ) {
    throw new AppError('INVALID_FORMAT', '原文件后缀长度无效')
  }
  const extensionBytes = config.subarray(
    fileMetadataOffset + ORIGINAL_EXTENSION_LENGTH_SIZE,
    configSize,
  )
  const originalExtension = decoder.decode(extensionBytes)
  const roundTrip = encoder.encode(originalExtension)
  const sameBytes =
    roundTrip.length === extensionBytes.length &&
    roundTrip.every((byte, index) => byte === extensionBytes[index])
  if (
    !sameBytes ||
    (originalExtension && !originalExtension.startsWith('.')) ||
    /[\\/\0]/.test(originalExtension)
  ) {
    throw new AppError('INVALID_FORMAT', '原文件后缀内容无效')
  }

  return {
    protocolVersion: version,
    configSize,
    compressionType,
    encryptionType,
    scryptProfile,
    salt,
    chunkSize,
    payloadNoncePrefix: config.subarray(
      PAYLOAD_NONCE_PREFIX_OFFSET,
      PAYLOAD_NONCE_PREFIX_OFFSET + PAYLOAD_NONCE_PREFIX_SIZE,
    ),
    recipientFingerprint,
    ephemeralPublicKey,
    hkdfSalt,
    originalExtension,
    wrapIv: config.subarray(WRAP_IV_OFFSET, WRAP_IV_OFFSET + IV_SIZE),
    wrappedDek: config.subarray(30, 62),
    wrapAuthTag: config.subarray(62, 78),
    scryptParams: encryptionType === 0 ? getScryptProfile(scryptProfile) : null,
  }
}

export function decodeEncryptedHeader(data) {
  if (!(data instanceof Uint8Array) || data.length < MAGIC_SIZE + CONFIG_LENGTH_OFFSET + 2) {
    throw new AppError('INVALID_FORMAT', '加密数据头不完整')
  }
  assertFileMagic(data)
  const configSize = getVersionedConfigSize(data.subarray(MAGIC_SIZE))
  const headerSize = MAGIC_SIZE + configSize
  if (data.length < headerSize) {
    throw new AppError('INVALID_FORMAT', '加密数据头不完整')
  }
  const authenticatedConfig = data.subarray(0, headerSize)
  const config = authenticatedConfig.subarray(MAGIC_SIZE)
  return {
    headerSize,
    config,
    authenticatedConfig,
    decodedConfig: decodeFileConfig(config),
  }
}

export function createChunkHeader(dataLength, isFinal) {
  if (!Number.isInteger(dataLength) || dataLength < 0 || dataLength > MAX_CHUNK_SIZE) {
    throw new AppError('INVALID_CONFIG', '分块长度无效')
  }
  const header = new Uint8Array(CHUNK_HEADER_SIZE)
  writeUInt32BE(header, 0, dataLength)
  header[4] = isFinal ? FINAL_CHUNK_FLAG : 0
  return header
}

export function decodeChunkHeader(header, chunkSize) {
  if (!(header instanceof Uint8Array) || header.length !== CHUNK_HEADER_SIZE) {
    throw new AppError('DECRYPT_FAILED', '分块头不完整')
  }
  const dataLength = readUInt32BE(header, 0)
  const flags = header[4]
  if ((flags & ~FINAL_CHUNK_FLAG) !== 0) {
    throw new AppError('DECRYPT_FAILED', '分块标志无效')
  }
  const isFinal = Boolean(flags & FINAL_CHUNK_FLAG)
  if (dataLength > chunkSize || (!isFinal && dataLength !== chunkSize)) {
    throw new AppError('DECRYPT_FAILED', `分块长度无效：${dataLength}`)
  }
  return { dataLength, isFinal }
}

export { MAX_CHUNK_INDEX }

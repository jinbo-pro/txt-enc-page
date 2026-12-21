/**
 * 密钥派生、DEK 包装与分块 AEAD（WebCrypto AES-GCM / HKDF + @noble/hashes scrypt）。
 * 布局与 AAD 组成逐字节对齐参考项目 preload/utils/crypto.ts 的密码方式路径。
 */

import { scrypt } from '@noble/hashes/scrypt.js'
import {
  AppError,
  FILE_MAGIC,
  MAGIC_SIZE,
  CHUNK_SIZE_OFFSET,
  PAYLOAD_NONCE_PREFIX_OFFSET,
  PAYLOAD_NONCE_PREFIX_SIZE,
  WRAPPED_DEK_OFFSET,
  WRAP_AUTH_TAG_OFFSET,
  AUTH_TAG_SIZE,
  IV_SIZE,
  KEY_METADATA_OFFSET,
  PUBLIC_KEY_FILE_METADATA_OFFSET,
  PASSWORD_FILE_METADATA_OFFSET,
  DEK_SIZE,
  PAYLOAD_KEY_INFO,
  CHUNK_HEADER_SIZE,
  MAX_CHUNK_INDEX,
} from './config.js'
import {
  FILE_MAGIC_BYTES,
  concatBytes,
  randomBytes,
  encodePasswordConfig,
  decodeFileConfig,
  assertFileMagic,
  createChunkHeader,
  decodeChunkHeader,
} from './protocol.js'

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8')

function createWrapAad(config) {
  return concatBytes([
    FILE_MAGIC_BYTES,
    config.subarray(0, WRAPPED_DEK_OFFSET),
    config.subarray(WRAP_AUTH_TAG_OFFSET + AUTH_TAG_SIZE),
  ])
}

function createPayloadAad(config) {
  const parts = [
    FILE_MAGIC_BYTES,
    config.subarray(0, 6),
    config.subarray(CHUNK_SIZE_OFFSET, PAYLOAD_NONCE_PREFIX_OFFSET + PAYLOAD_NONCE_PREFIX_SIZE),
  ]
  if (config[5] === 1) {
    parts.push(config.subarray(KEY_METADATA_OFFSET, PUBLIC_KEY_FILE_METADATA_OFFSET))
    parts.push(config.subarray(PUBLIC_KEY_FILE_METADATA_OFFSET))
  } else {
    parts.push(config.subarray(PASSWORD_FILE_METADATA_OFFSET))
  }
  return concatBytes(parts)
}

function deriveKek(password, decodedConfig) {
  const params = decodedConfig.scryptParams
  if (!params) throw new AppError('INVALID_FORMAT', '该加密包不使用密码保护')
  return scrypt(encoder.encode(password), decodedConfig.salt, {
    N: 2 ** params.logN,
    r: params.r,
    p: params.p,
    dkLen: params.dkLen,
  })
}

async function importAesGcmKey(rawKey, usages) {
  return crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, usages)
}

async function aesGcmEncrypt(key, iv, plaintext, additionalData) {
  const result = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData, tagLength: 128 },
    key,
    plaintext,
  )
  return new Uint8Array(result)
}

async function aesGcmDecrypt(key, iv, ciphertext, additionalData) {
  const result = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData, tagLength: 128 },
    key,
    ciphertext,
  )
  return new Uint8Array(result)
}

async function derivePayloadKey(dek, decodedConfig) {
  const hkdfKey = await crypto.subtle.importKey('raw', dek, 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: decodedConfig.payloadNoncePrefix,
      info: encoder.encode(PAYLOAD_KEY_INFO),
    },
    hkdfKey,
    DEK_SIZE * 8,
  )
  return new Uint8Array(bits)
}

export async function createEncryptionContext(
  password,
  compressionType,
  scryptProfile,
  originalExtension = '',
) {
  const config = encodePasswordConfig(compressionType, scryptProfile, originalExtension)
  const decodedConfig = decodeFileConfig(config)
  const dek = randomBytes(DEK_SIZE)
  const kek = deriveKek(password, decodedConfig)
  try {
    const kekKey = await importAesGcmKey(kek, ['encrypt'])
    const wrapped = await aesGcmEncrypt(kekKey, decodedConfig.wrapIv, dek, createWrapAad(config))
    if (wrapped.length !== DEK_SIZE + AUTH_TAG_SIZE) {
      throw new AppError('ENCRYPT_FAILED', 'wrapped DEK 长度无效')
    }
    config.set(wrapped.subarray(0, DEK_SIZE), WRAPPED_DEK_OFFSET)
    config.set(wrapped.subarray(DEK_SIZE), WRAP_AUTH_TAG_OFFSET)
    const payloadKey = await derivePayloadKey(dek, decodedConfig)
    return {
      config,
      authenticatedConfig: concatBytes([FILE_MAGIC_BYTES, config]),
      payloadAad: createPayloadAad(config),
      decodedConfig,
      payloadKey,
    }
  } finally {
    dek.fill(0)
    kek.fill(0)
  }
}

export async function unwrapEncryptionContext(authenticatedConfig, password) {
  assertFileMagic(authenticatedConfig)
  const config = authenticatedConfig.subarray(MAGIC_SIZE)
  const decodedConfig = decodeFileConfig(config)
  if (decodedConfig.encryptionType !== 0) {
    throw new AppError('UNSUPPORTED_PUBLIC_KEY', '该密文使用公钥加密，暂不支持解密')
  }
  const kek = deriveKek(password, decodedConfig)
  let dek
  try {
    const wrappedDek = config.subarray(WRAPPED_DEK_OFFSET, WRAP_AUTH_TAG_OFFSET + AUTH_TAG_SIZE)
    let kekKey
    try {
      kekKey = await importAesGcmKey(kek, ['decrypt'])
      dek = await aesGcmDecrypt(kekKey, decodedConfig.wrapIv, wrappedDek, createWrapAad(config))
    } catch {
      throw new AppError('DECRYPT_FAILED', '密码错误或密文已损坏')
    }
    if (dek.length !== DEK_SIZE) {
      throw new AppError('DECRYPT_FAILED', '密码错误或密文已损坏')
    }
    const payloadKey = await derivePayloadKey(dek, decodedConfig)
    return {
      config,
      authenticatedConfig,
      payloadAad: createPayloadAad(config),
      decodedConfig,
      payloadKey,
    }
  } finally {
    if (dek) dek.fill(0)
    kek.fill(0)
  }
}

function createChunkNonce(noncePrefix, chunkIndex) {
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > MAX_CHUNK_INDEX) {
    throw new AppError('ENCRYPT_FAILED', '分块序号超出协议限制')
  }
  const nonce = new Uint8Array(IV_SIZE)
  nonce.set(noncePrefix, 0)
  new DataView(nonce.buffer).setUint32(PAYLOAD_NONCE_PREFIX_SIZE, chunkIndex, false)
  return nonce
}

function createChunkAad(payloadAad, chunkIndex, chunkHeader) {
  const result = new Uint8Array(payloadAad.length + 4 + CHUNK_HEADER_SIZE)
  result.set(payloadAad, 0)
  new DataView(result.buffer).setUint32(payloadAad.length, chunkIndex, false)
  result.set(chunkHeader, payloadAad.length + 4)
  return result
}

async function encryptChunkRecord(plaintext, payloadKeyHandle, context, chunkIndex, isFinal) {
  const { payloadAad, decodedConfig } = context
  if (plaintext.length > decodedConfig.chunkSize) {
    throw new AppError('ENCRYPT_FAILED', '分块数据超过配置大小')
  }
  if (!isFinal && plaintext.length !== decodedConfig.chunkSize) {
    throw new AppError('ENCRYPT_FAILED', '非最终块长度必须等于配置分块大小')
  }
  const chunkHeader = createChunkHeader(plaintext.length, isFinal)
  const nonce = createChunkNonce(decodedConfig.payloadNoncePrefix, chunkIndex)
  const aad = createChunkAad(payloadAad, chunkIndex, chunkHeader)
  const ciphertext = await aesGcmEncrypt(payloadKeyHandle, nonce, plaintext, aad)
  return concatBytes([chunkHeader, ciphertext])
}

export async function encryptChunkedBuffer(data, context) {
  const { payloadAad, decodedConfig } = context
  const key = await importAesGcmKey(context.payloadKey, ['encrypt'])
  const chunkSize = decodedConfig.chunkSize
  const records = []
  if (data.length === 0) {
    records.push(await encryptChunkRecord(data, key, context, 0, true))
  } else {
    let chunkIndex = 0
    for (let offset = 0; offset < data.length; offset += chunkSize) {
      const end = Math.min(offset + chunkSize, data.length)
      records.push(
        await encryptChunkRecord(
          data.subarray(offset, end),
          key,
          { payloadAad, decodedConfig },
          chunkIndex,
          end === data.length,
        ),
      )
      chunkIndex += 1
    }
  }
  return concatBytes(records)
}

export async function decryptChunkedBuffer(payload, context) {
  const key = await importAesGcmKey(context.payloadKey, ['decrypt'])
  const chunks = []
  let totalLength = 0
  let offset = 0
  let chunkIndex = 0
  let finalSeen = false

  while (offset < payload.length) {
    if (finalSeen) {
      throw new AppError('DECRYPT_FAILED', '最终块后存在多余数据')
    }
    if (payload.length - offset < CHUNK_HEADER_SIZE) {
      throw new AppError('DECRYPT_FAILED', '分块头不完整')
    }
    const chunkHeader = payload.subarray(offset, offset + CHUNK_HEADER_SIZE)
    const { dataLength, isFinal } = decodeChunkHeader(chunkHeader, context.decodedConfig.chunkSize)
    const recordSize = CHUNK_HEADER_SIZE + dataLength + AUTH_TAG_SIZE
    if (payload.length - offset < recordSize) {
      throw new AppError('DECRYPT_FAILED', '分块数据不完整')
    }
    const record = payload.subarray(offset + CHUNK_HEADER_SIZE, offset + recordSize)
    const nonce = createChunkNonce(context.decodedConfig.payloadNoncePrefix, chunkIndex)
    const aad = createChunkAad(context.payloadAad, chunkIndex, chunkHeader)
    let plaintext
    try {
      plaintext = await aesGcmDecrypt(key, nonce, record, aad)
    } catch {
      throw new AppError('DECRYPT_FAILED', '密码错误或密文已损坏')
    }
    chunks.push(plaintext)
    totalLength += plaintext.length
    offset += recordSize
    chunkIndex += 1
    finalSeen = isFinal
  }

  if (!finalSeen) {
    throw new AppError('DECRYPT_FAILED', '缺少最终认证块')
  }
  return concatBytes(chunks, totalLength)
}

export { encoder as utf8Encoder, decoder as utf8Decoder }

/**
 * 文本加解密入口：UTF-8 文本 <-> FENC 二进制 <-> 标准 Base64。
 */

import {
  AppError,
  MAX_INPUT_BYTES,
  MIN_ENCRYPTED_SIZE,
  DEFAULT_COMPRESSION_TYPE,
  DEFAULT_SCRYPT_PROFILE,
  TEXT_ORIGINAL_EXTENSION,
} from './config.js'
import { concatBytes, decodeEncryptedHeader } from './protocol.js'
import {
  createEncryptionContext,
  unwrapEncryptionContext,
  encryptChunkedBuffer,
  decryptChunkedBuffer,
} from './crypto.js'
import { compressBytes, decompressBytes } from './compression.js'
import { bytesToBase64, decodeBase64Strict } from './base64.js'

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8')

export function utf8ByteLength(text) {
  return encoder.encode(text).length
}

export async function encryptText({
  text,
  password,
  compressionType = DEFAULT_COMPRESSION_TYPE,
  scryptProfile = DEFAULT_SCRYPT_PROFILE,
}) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new AppError('PASSWORD_REQUIRED', '请输入密码')
  }
  if (typeof text !== 'string') {
    throw new AppError('INVALID_INPUT', '请输入要加密的文本')
  }
  const source = encoder.encode(text)
  if (source.length > MAX_INPUT_BYTES) {
    throw new AppError('INPUT_TOO_LARGE', '输入内容不能超过 5MB')
  }

  let context
  try {
    context = await createEncryptionContext(
      password,
      compressionType,
      scryptProfile,
      TEXT_ORIGINAL_EXTENSION,
    )
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError('ENCRYPT_FAILED', `文本加密失败：${error?.message || '未知错误'}`)
  }

  try {
    const compressed = await compressBytes(source, compressionType)
    const records = await encryptChunkedBuffer(compressed, context)
    const encrypted = concatBytes([context.authenticatedConfig, records])
    return {
      text: bytesToBase64(encrypted),
      sourceSize: source.length,
      outputSize: encrypted.length,
      compressionType,
      encryptionType: 0,
      scryptProfile,
    }
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError('ENCRYPT_FAILED', `文本加密失败：${error?.message || '未知错误'}`)
  } finally {
    context.payloadKey.fill(0)
  }
}

export async function decryptText({ text, password }) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new AppError('PASSWORD_REQUIRED', '请输入密码')
  }
  if (typeof text !== 'string' || text.trim() === '') {
    throw new AppError('INVALID_INPUT', '请输入 Base64 密文')
  }
  if (utf8ByteLength(text) > MAX_INPUT_BYTES) {
    throw new AppError('INPUT_TOO_LARGE', '输入内容不能超过 5MB')
  }

  const encrypted = decodeBase64Strict(text)
  if (encrypted.length < MIN_ENCRYPTED_SIZE) {
    throw new AppError('INVALID_FORMAT', '加密数据头不完整')
  }

  const header = decodeEncryptedHeader(encrypted)
  const { decodedConfig } = header
  if (decodedConfig.encryptionType !== 0) {
    throw new AppError('UNSUPPORTED_PUBLIC_KEY', '该密文使用公钥加密，暂不支持解密')
  }
  if (decodedConfig.compressionType === 1) {
    throw new AppError('UNSUPPORTED_BROTLI', '该密文使用 Brotli 压缩，暂不支持解密')
  }

  let context
  try {
    context = await unwrapEncryptionContext(header.authenticatedConfig, password)
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError('DECRYPT_FAILED', '密码错误或密文已损坏')
  }

  try {
    const compressed = await decryptChunkedBuffer(encrypted.subarray(header.headerSize), context)
    const decompressed = await decompressBytes(
      compressed,
      decodedConfig.compressionType,
      MAX_INPUT_BYTES,
    )
    if (decompressed.length > MAX_INPUT_BYTES) {
      throw new AppError('OUTPUT_TOO_LARGE', '解密结果超过 5MB 限制')
    }
    return {
      text: decoder.decode(decompressed),
      sourceSize: encrypted.length,
      outputSize: decompressed.length,
      compressionType: decodedConfig.compressionType,
      encryptionType: 0,
      scryptProfile: decodedConfig.scryptProfile,
    }
  } finally {
    context.payloadKey.fill(0)
  }
}

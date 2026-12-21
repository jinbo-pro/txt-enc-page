/**
 * 压缩适配：仅支持 Gzip（原生 Compression Streams）与不压缩，
 * 解密遇到 Brotli（编号 1）直接报不支持。
 */

import { AppError } from './config.js'

const WRITE_CHUNK_SIZE = 64 * 1024

async function transformStream(stream, bytes, { maxOutputBytes, errorCode, errorMessage }) {
  const writer = stream.writable.getWriter()
  const reader = stream.readable.getReader()
  let writeError = null
  const writeTask = (async () => {
    try {
      for (let offset = 0; offset < bytes.length; offset += WRITE_CHUNK_SIZE) {
        await writer.write(bytes.subarray(offset, Math.min(offset + WRITE_CHUNK_SIZE, bytes.length)))
      }
      await writer.close()
    } catch (error) {
      writeError = error
      try {
        await writer.abort(error)
      } catch {
        // 读端已取消时忽略中止错误
      }
    }
  })()

  const chunks = []
  let total = 0
  let limitError = null
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (maxOutputBytes != null && total > maxOutputBytes) {
        limitError = new AppError('OUTPUT_TOO_LARGE', '解密结果超过 5MB 限制')
        try {
          await reader.cancel(limitError)
        } catch {
          // 忽略取消时的流错误
        }
        break
      }
      chunks.push(value)
    }
  } catch (error) {
    try {
      await reader.cancel(error)
    } catch {
      // 忽略取消失败
    }
    await writeTask
    if (error instanceof AppError) throw error
    throw new AppError(errorCode, errorMessage)
  }
  await writeTask
  if (limitError) throw limitError
  if (writeError) throw new AppError(errorCode, errorMessage)

  const result = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.byteLength
  }
  return result
}

export async function compressBytes(bytes, compressionType) {
  if (compressionType === 2) return bytes
  if (compressionType === 1) {
    throw new AppError('UNSUPPORTED_BROTLI', '暂不支持 Brotli 压缩')
  }
  if (compressionType !== 0) {
    throw new AppError('INVALID_FORMAT', `不支持的压缩方式编号：${compressionType}`)
  }
  const stream = new CompressionStream('gzip')
  return transformStream(stream, bytes, {
    errorCode: 'COMPRESS_FAILED',
    errorMessage: '压缩处理失败',
  })
}

export async function decompressBytes(bytes, compressionType, maxOutputBytes) {
  if (compressionType === 2) {
    if (maxOutputBytes != null && bytes.length > maxOutputBytes) {
      throw new AppError('OUTPUT_TOO_LARGE', '解密结果超过 5MB 限制')
    }
    return bytes
  }
  if (compressionType === 1) {
    throw new AppError('UNSUPPORTED_BROTLI', '该密文使用 Brotli 压缩，暂不支持解密')
  }
  if (compressionType !== 0) {
    throw new AppError('INVALID_FORMAT', `不支持的压缩方式编号：${compressionType}`)
  }
  const stream = new DecompressionStream('gzip')
  return transformStream(stream, bytes, {
    maxOutputBytes,
    errorCode: 'DECOMPRESS_FAILED',
    errorMessage: '解压失败，密文可能已损坏',
  })
}

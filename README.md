# 文本加解密（FENC 网页版）

在线地址：https://jinbo-pro.github.io/txt-enc-page/

纯前端文本加解密工具，所有加解密均在浏览器本地完成，不上传任何数据。密码学协议与原项目 `file-encryption` 的 FENC v1 密码方式完全一致，文本密文可双向互通。

原项目（Electron 桌面客户端 / uTools 插件，支持文件加解密、改密、哈希校验、密钥管理等功能）：
👉 [https://github.com/jinbo-pro/file-encryption](https://github.com/jinbo-pro/file-encryption)

## 功能

- 加密文本：UTF-8 文本按 FENC 协议加密（固定 Gzip 压缩 + 标准 scrypt 档位、原文件后缀 `.txt`），输出标准 Base64 文本
- 解密文本：支持原项目密码方式密文（Gzip / 不压缩，三档 scrypt 均可解密）；Brotli 压缩与 X25519 公钥密文会明确提示不支持
- 上传 `.txt`（自动去 BOM）、复制结果、下载为 `.txt`（文件名带时间戳，如 `encrypted-base64-20261221-153045.txt`）
- 限制：输入（加密原文、解密密文/上传文件）与解密结果均不超过 5MB（5 × 1024 × 1024 字节）
- 响应式布局，移动端优先；面向支持安全上下文（HTTPS / localhost）的最新 Chrome

## 使用说明

- 加密结果下载的 `.txt` 可直接在原项目「文本解密」中解密；原项目「文本加密」生成的 Base64 文本（小于 5MB）也可粘贴或上传到本页面解密。
- 密码不会保存或上传，忘记密码将无法恢复密文。
- 页面无后端依赖，构建产物使用相对路径资源，可部署在任意 HTTPS 子路径下。

## 开发

```bash
pnpm install
pnpm dev      # 本地开发
pnpm build    # 构建到 dist
pnpm preview  # 预览构建产物
```

## 部署到 GitHub Pages

项目已配置 GitHub Actions 自动部署，工作流文件为 `.github/workflows/deploy.yml`。

- 触发方式：向 GitHub 仓库的 `master` 分支 push 代码后自动触发构建并发布，也可在 Actions 页面手动触发
- 构建流程：安装依赖 → `pnpm build` → 上传 `dist` 目录 → 发布到 GitHub Pages
- 线上地址：https://jinbo-pro.github.io/txt-enc-page/

```bash
git push github master
```

首次部署需确认仓库的 Settings → Pages → Build and deployment 中 Source 为 **GitHub Actions**（工作流会尝试自动启用）。

## 技术栈

Vue 3（JavaScript）+ Vite 8 + Tailwind CSS 4；加解密在 Web Worker 中使用 WebCrypto（AES-GCM / HKDF）、`@noble/hashes`（scrypt）与原生 `CompressionStream`（Gzip）完成。

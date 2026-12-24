<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PasswordField from './components/PasswordField.vue'
import TextPanel from './components/TextPanel.vue'
import { useTextCrypto } from './composables/useTextCrypto.js'
import { SCRYPT_PROFILES } from './crypto/config.js'
import { formatBytes } from './utils/limits.js'
import { LOCALE_OPTIONS, locale, setLocale, t } from './i18n/index.js'

const {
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
} = useTextCrypto()

const fileInput = ref(null)
const activeTab = ref('encrypt')
const keyboardOpen = ref(false)
let baseViewportHeight = 0
let editableFocused = false

function updateKeyboardState() {
  const height = window.visualViewport?.height ?? window.innerHeight
  if (!height) return
  if (!baseViewportHeight || height > baseViewportHeight) baseViewportHeight = height
  keyboardOpen.value = editableFocused && baseViewportHeight - height > 120
}

function handleFocusIn(event) {
  const target = event.target
  if (target instanceof HTMLElement && target.matches('input, textarea')) {
    editableFocused = true
    updateKeyboardState()
  }
}

function handleFocusOut() {
  editableFocused = false
  keyboardOpen.value = false
}

onMounted(() => {
  window.visualViewport?.addEventListener('resize', updateKeyboardState)
  window.addEventListener('resize', updateKeyboardState)
  document.addEventListener('focusin', handleFocusIn)
  document.addEventListener('focusout', handleFocusOut)
  updateKeyboardState()
})

onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', updateKeyboardState)
  window.removeEventListener('resize', updateKeyboardState)
  document.removeEventListener('focusin', handleFocusIn)
  document.removeEventListener('focusout', handleFocusOut)
})

function selectTab(tab) {
  if (processing.value || activeTab.value === tab) return
  activeTab.value = tab
  if (tab !== 'settings') mode.value = tab
}

function triggerUpload() {
  if (processing.value) return
  fileInput.value?.click()
}

async function onFileChange(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  await loadFile(file)
}

const sizeText = computed(() => `${formatBytes(inputBytes.value)} / 5 MB`)
const compressionLabel = computed(() => {
  const type = metadata.value?.compressionType
  return type === undefined || type === null ? '' : t(`compression.type.${type}`)
})
const scryptLabel = computed(() => {
  const profile = SCRYPT_PROFILES[metadata.value?.scryptProfile]
  return profile ? t(`scrypt.${profile.name}.label`) : ''
})

const actionButtonClass =
  'inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-[#176b4d] transition hover:bg-[#eef5f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:text-[#b3bcb9] disabled:hover:bg-transparent'
const iconButtonClass =
  'inline-flex size-8 items-center justify-center rounded-lg text-[#68736f] transition hover:bg-[#eef5f2] hover:text-[#176b4d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:text-[#c3cac8] disabled:hover:bg-transparent disabled:hover:text-[#c3cac8]'
</script>

<template>
  <div class="min-h-svh bg-[radial-gradient(circle_at_top,_#e8f3ee_0,_#f4f6f5_42%)]">
    <div
      class="mx-auto flex w-full max-w-[1100px] flex-col gap-3 px-3 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:gap-5 sm:px-6 sm:pt-8"
    >
      <header class="hidden sm:flex sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[#176b4d] sm:text-2xl">{{ t('header.title') }}</h1>
          <p class="mt-1 text-sm leading-6 text-[#6b7472]">
            {{ t('header.subtitlePrefix') }}<a
              href="https://github.com/jinbo-pro/file-encryption"
              target="_blank"
              rel="noopener noreferrer"
              class="text-[#176b4d] underline underline-offset-2 transition hover:text-[#12573e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d]"
              >{{ t('header.subtitleLink') }}</a
            >{{ t('header.subtitleSuffix') }}
          </p>
        </div>
        <div
          class="hidden items-center gap-1.5 self-start rounded-full bg-[#e3f0eb] px-3 py-1 text-xs font-medium text-[#176b4d] sm:inline-flex sm:self-auto"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="size-3.5"
            aria-hidden="true"
          >
            <path d="M12 3l7 3v5c0 4.4-2.9 8.3-7 9.5C7.9 19.3 5 15.4 5 11V6l7-3Z" />
            <path d="M9.5 12l1.8 1.8L15 10" />
          </svg>
          {{ t('header.localOnly') }}
        </div>
      </header>

      <main
        class="rounded-2xl border border-[#e1e7e4] bg-white p-3 shadow-[0_8px_30px_rgba(23,107,77,0.06)] sm:p-6"
      >
        <form v-if="activeTab !== 'settings'" class="grid min-w-0 gap-3 sm:gap-5" @submit.prevent="submit">
          <div class="grid min-w-0 gap-3 sm:gap-5 lg:grid-cols-2 lg:gap-6">
            <TextPanel
              id="crypto-input"
              :label="isEncrypt ? t('input.labelEncrypt') : t('input.labelDecrypt')"
              v-model="inputText"
              :placeholder="isEncrypt ? t('input.placeholderEncrypt') : t('input.placeholderDecrypt')"
              :disabled="processing"
            >
              <template #actions>
                <button type="button" :class="actionButtonClass" :disabled="processing" @click="triggerUpload">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="size-4"
                    aria-hidden="true"
                  >
                    <path d="M12 16V4" />
                    <path d="M7.5 8.5L12 4l4.5 4.5" />
                    <path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16" />
                  </svg>
                  {{ t('input.upload') }}
                </button>
                <button
                  type="button"
                  :class="iconButtonClass"
                  :aria-label="t('input.clearAria')"
                  :title="t('input.clear')"
                  :disabled="!inputText || processing"
                  @click="clearAll"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="size-4"
                    aria-hidden="true"
                  >
                    <path d="M4 7h16" />
                    <path d="M9 7V5h6v2" />
                    <path d="M6.5 7l.8 12.1A1.5 1.5 0 0 0 8.8 20.5h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7" />
                    <path d="M10 11v5.5" />
                    <path d="M14 11v5.5" />
                  </svg>
                </button>
              </template>
              <template #footer>
                <span :class="isOverLimit ? 'font-semibold text-red-600' : ''">{{ sizeText }}</span>
                <span v-if="isOverLimit" class="text-red-600">{{ t('input.overLimit') }}</span>
              </template>
            </TextPanel>
            <input
              ref="fileInput"
              type="file"
              accept=".txt,text/plain"
              class="hidden"
              @change="onFileChange"
            />

            <TextPanel
              id="crypto-output"
              :label="isEncrypt ? t('input.labelDecrypt') : t('output.labelDecrypt')"
              :model-value="outputText"
              :placeholder="t('output.placeholder')"
              readonly
              mono
            >
              <template #actions>
                <button
                  type="button"
                  :class="actionButtonClass"
                  :disabled="!outputText || processing"
                  @click="copyOutput"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="size-4"
                    aria-hidden="true"
                  >
                    <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
                    <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
                  </svg>
                  {{ t('output.copy') }}
                </button>
                <button
                  type="button"
                  :class="actionButtonClass"
                  :disabled="!outputText || processing"
                  @click="downloadOutput"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="size-4"
                    aria-hidden="true"
                  >
                    <path d="M12 4v11" />
                    <path d="M7.5 10.5L12 15l4.5-4.5" />
                    <path d="M4 19h16" />
                  </svg>
                  {{ t('output.download') }}
                </button>
              </template>
              <template #footer>
                <template v-if="metadata">
                  <span>{{ formatBytes(metadata.sourceSize) }} → {{ formatBytes(metadata.outputSize) }}</span>
                  <span class="flex items-center gap-1.5">
                    <span class="rounded bg-[#eef3f1] px-1.5 py-0.5 text-[#5c6763]">{{ compressionLabel }}</span>
                    <span class="rounded bg-[#eef3f1] px-1.5 py-0.5 text-[#5c6763]">scrypt {{ scryptLabel }}</span>
                  </span>
                </template>
                <span v-else>{{ t('output.charCount') }}</span>
              </template>
            </TextPanel>
          </div>

          <div class="grid min-w-0 gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-start">
            <div class="min-w-0">
              <PasswordField v-model="password" :disabled="processing" @enter="canSubmit && submit()" />
              <p class="mt-1 text-xs leading-5 text-[#7b8582] sm:mt-2">
                {{ t(isEncrypt ? 'password.noteEncrypt' : 'password.noteDecrypt') }}
              </p>
            </div>
            <button
              type="submit"
              :disabled="!canSubmit"
              class="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#176b4d] px-5 text-[15px] font-semibold text-white transition hover:bg-[#217d5c] active:bg-[#12573e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:bg-[#a9c3b8] lg:mt-7"
            >
              <svg
                v-if="processing"
                viewBox="0 0 24 24"
                fill="none"
                class="size-4 animate-spin"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.25" stroke-width="2.5" />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
              </svg>
              <svg
                v-else
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="size-4"
                aria-hidden="true"
              >
                <template v-if="isEncrypt">
                  <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
                  <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
                </template>
                <template v-else>
                  <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
                  <path d="M8 10.5V8a4 4 0 0 1 7.5-2" />
                </template>
              </svg>
              {{
                processing
                  ? t('submit.processing')
                  : t(isEncrypt ? 'submit.encrypt' : 'submit.decrypt')
              }}
            </button>
          </div>

          <div
            v-if="error"
            role="alert"
            class="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm leading-5 text-red-700"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5" />
              <path d="M12 16h.01" />
            </svg>
            <span class="min-w-0 break-words">{{ error }}</span>
            <button
              type="button"
              class="ml-auto shrink-0 rounded p-0.5 text-red-400 transition hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              :aria-label="t('error.dismiss')"
              @click="clearError"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                class="size-4"
                aria-hidden="true"
              >
                <path d="M6 6l12 12" />
                <path d="M18 6L6 18" />
              </svg>
            </button>
          </div>
        </form>

        <section v-else :aria-label="t('settings.aria')" class="grid gap-5">
          <div>
            <h2 class="text-base font-semibold text-[#1f2a26]">{{ t('settings.title') }}</h2>
            <p class="mt-1 text-xs leading-5 text-[#7b8582]">
              {{ t('settings.description') }}
            </p>
          </div>

          <div
            class="flex items-center justify-between gap-4 rounded-xl border border-[#e1e7e4] px-4 py-3.5"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium text-[#1f2a26]">{{ t('settings.compression.title') }}</p>
              <p class="mt-0.5 text-xs leading-5 text-[#7b8582]">
                {{ t('settings.compression.description') }}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              :aria-checked="compressionEnabled"
              :aria-label="t('settings.compression.title')"
              :disabled="processing"
              class="relative h-6 w-11 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:opacity-60"
              :class="compressionEnabled ? 'bg-[#176b4d]' : 'bg-[#c8d2ce]'"
              @click="compressionEnabled = !compressionEnabled"
            >
              <span
                class="absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-all"
                :class="compressionEnabled ? 'left-[22px]' : 'left-0.5'"
              ></span>
            </button>
          </div>

          <div>
            <p class="text-sm font-medium text-[#1f2a26]">{{ t('settings.scrypt.title') }}</p>
            <p class="mt-0.5 text-xs leading-5 text-[#7b8582]">
              {{ t('settings.scrypt.description') }}
            </p>
            <div
              role="radiogroup"
              :aria-label="t('settings.scrypt.title')"
              class="mt-2 grid gap-2 sm:grid-cols-3"
            >
              <button
                v-for="(profile, key) in SCRYPT_PROFILES"
                :key="key"
                type="button"
                role="radio"
                :aria-checked="scryptProfile === Number(key)"
                :disabled="processing"
                class="rounded-xl border px-3.5 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:opacity-60"
                :class="
                  scryptProfile === Number(key)
                    ? 'border-[#176b4d] bg-[#eef5f2]'
                    : 'border-[#e1e7e4] hover:border-[#b9cbc4] hover:bg-[#f7faf8]'
                "
                @click="scryptProfile = Number(key)"
              >
                <span class="flex items-center gap-1.5">
                  <span class="text-sm font-semibold text-[#1f2a26]">{{ t(`scrypt.${profile.name}.label`) }}</span>
                  <span class="text-xs text-[#7b8582]">{{ profile.name }}</span>
                  <svg
                    v-if="scryptProfile === Number(key)"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="ml-auto size-4 text-[#176b4d]"
                    aria-hidden="true"
                  >
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span class="mt-1 block text-xs leading-5 text-[#6b7472]">
                  {{ t(`scrypt.${profile.name}.description`) }}{{ t('settings.scrypt.logN', { logN: profile.logN }) }}
                </span>
              </button>
            </div>
          </div>

          <div class="border-t border-[#e1e7e4] pt-4">
            <div class="flex items-center justify-between gap-4">
              <div class="min-w-0">
                <p class="text-sm font-medium text-[#1f2a26]">{{ t('settings.language.title') }}</p>
                <p class="mt-0.5 text-xs leading-5 text-[#7b8582]">
                  {{ t('settings.language.description') }}
                </p>
              </div>
              <div
                role="radiogroup"
                :aria-label="t('settings.language.title')"
                class="flex shrink-0 gap-1 rounded-xl bg-[#eef3f1] p-1"
              >
                <button
                  v-for="option in LOCALE_OPTIONS"
                  :key="option.value"
                  type="button"
                  role="radio"
                  :aria-checked="locale === option.value"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d]"
                  :class="
                    locale === option.value
                      ? 'bg-white text-[#176b4d] shadow-sm'
                      : 'text-[#5c6763] hover:text-[#176b4d]'
                  "
                  @click="setLocale(option.value)"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>
          </div>

          <div class="border-t border-[#e1e7e4] pt-4 text-xs leading-5 text-[#8a9390]">
            <p>{{ t('settings.footer.local') }}</p>
            <p class="mt-1">
              {{ t('settings.footer.protocolPrefix') }}<a
                href="https://github.com/jinbo-pro/file-encryption"
                target="_blank"
                rel="noopener noreferrer"
                class="text-[#5c6763] underline-offset-2 transition hover:text-[#176b4d] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d]"
                >{{ t('settings.footer.protocolLink') }}</a
              >{{ t('settings.footer.protocolSuffix') }}
            </p>
            <p class="mt-1">
              <a
                href="https://github.com/jinbo-pro/txt-enc-page"
                target="_blank"
                rel="noopener noreferrer"
                class="text-[#5c6763] underline-offset-2 transition hover:text-[#176b4d] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d]"
              >
                GitHub：https://github.com/jinbo-pro/txt-enc-page
              </a>
            </p>
          </div>
        </section>
      </main>
    </div>

    <nav
      :aria-hidden="keyboardOpen"
      class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-all duration-200"
      :class="keyboardOpen ? 'invisible translate-y-full opacity-0' : 'visible translate-y-0 opacity-100'"
    >
      <div
        role="tablist"
        :aria-label="t('tabs.aria')"
        class="pointer-events-auto grid w-full max-w-sm grid-cols-3 gap-1 rounded-2xl border border-[#e1e7e4] bg-white/90 p-1.5 shadow-[0_10px_30px_rgba(23,107,77,0.18)] backdrop-blur-md"
      >
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'encrypt'"
          :disabled="processing"
          class="flex flex-col items-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:opacity-60"
          :class="activeTab === 'encrypt' ? 'bg-[#176b4d] text-white shadow-sm' : 'text-[#5c6763] hover:bg-[#eef5f2]'"
          @click="selectTab('encrypt')"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="size-5"
            aria-hidden="true"
          >
            <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
            <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
          </svg>
          {{ t('tabs.encrypt') }}
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'decrypt'"
          :disabled="processing"
          class="flex flex-col items-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:opacity-60"
          :class="activeTab === 'decrypt' ? 'bg-[#176b4d] text-white shadow-sm' : 'text-[#5c6763] hover:bg-[#eef5f2]'"
          @click="selectTab('decrypt')"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="size-5"
            aria-hidden="true"
          >
            <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
            <path d="M8 10.5V8a4 4 0 0 1 7.5-2" />
          </svg>
          {{ t('tabs.decrypt') }}
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'settings'"
          :disabled="processing"
          class="flex flex-col items-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:opacity-60"
          :class="activeTab === 'settings' ? 'bg-[#176b4d] text-white shadow-sm' : 'text-[#5c6763] hover:bg-[#eef5f2]'"
          @click="selectTab('settings')"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="size-5"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path
              d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
            />
          </svg>
          {{ t('tabs.settings') }}
        </button>
      </div>
    </nav>

    <div class="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <Transition
        enter-active-class="transition duration-150 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="notice"
          role="status"
          class="rounded-full bg-[#1f2a26] px-4 py-2 text-sm text-white shadow-lg"
        >
          {{ notice }}
        </div>
      </Transition>
    </div>
  </div>
</template>

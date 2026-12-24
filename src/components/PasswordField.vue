<script setup>
import { ref } from 'vue'
import { t } from '../i18n/index.js'

defineProps({
  modelValue: { type: String, default: '' },
  disabled: Boolean,
})

const emit = defineEmits(['update:modelValue', 'enter'])

const visible = ref(false)

function onInput(event) {
  emit('update:modelValue', event.target.value)
}
</script>

<template>
  <div class="flex flex-col gap-1.5 sm:gap-2">
    <label for="crypto-password" class="text-sm font-semibold text-[#2f363d]">{{ t('password.label') }}</label>
    <div class="relative">
      <input
        id="crypto-password"
        :type="visible ? 'text' : 'password'"
        :value="modelValue"
        :disabled="disabled"
        :placeholder="t('password.placeholder')"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        class="h-11 w-full rounded-xl border border-[#dfe4e2] bg-white pr-12 pl-3.5 text-[15px] text-[#1f2428] outline-none transition placeholder:text-[#9aa3a0] focus:border-[#176b4d] focus:ring-2 focus:ring-[#176b4d]/15 disabled:cursor-not-allowed disabled:bg-[#f7f9f8]"
        @input="onInput"
        @keydown.enter.prevent="emit('enter')"
      />
      <button
        type="button"
        class="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-[#7b8582] transition hover:text-[#176b4d] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#176b4d] disabled:cursor-not-allowed"
        :disabled="disabled"
        :aria-label="visible ? t('password.hide') : t('password.show')"
        :aria-pressed="visible"
        @click="visible = !visible"
      >
        <svg
          v-if="visible"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="size-5"
          aria-hidden="true"
        >
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 5.2A10.4 10.4 0 0 1 12 5c5 0 8.5 4.2 9.5 7a11.7 11.7 0 0 1-2.2 3.5" />
          <path d="M6.3 6.8A11.8 11.8 0 0 0 2.5 12c1 2.8 4.5 7 9.5 7a10 10 0 0 0 3.6-.7" />
        </svg>
        <svg
          v-else
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="size-5"
          aria-hidden="true"
        >
          <path d="M2.5 12c1-2.8 4.5-7 9.5-7s8.5 4.2 9.5 7c-1 2.8-4.5 7-9.5 7s-8.5-4.2-9.5-7Z" />
          <circle cx="12" cy="12" r="2.6" />
        </svg>
      </button>
    </div>
  </div>
</template>

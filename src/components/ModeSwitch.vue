<script setup>
defineProps({
  modelValue: { type: String, required: true },
  disabled: Boolean,
})

const emit = defineEmits(['update:modelValue'])

const options = [
  { label: '加密文本', value: 'encrypt' },
  { label: '解密文本', value: 'decrypt' },
]
</script>

<template>
  <div
    role="tablist"
    aria-label="加解密模式"
    class="grid grid-cols-2 gap-1 rounded-2xl bg-[#e9efec] p-1"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === option.value"
      :disabled="disabled"
      class="h-11 rounded-xl text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176b4d] disabled:cursor-not-allowed disabled:opacity-60"
      :class="
        modelValue === option.value
          ? 'bg-[#176b4d] text-white shadow-sm'
          : 'text-[#4c5753] hover:bg-white/70'
      "
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup>
defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  readonly: Boolean,
  disabled: Boolean,
  mono: Boolean,
})

const emit = defineEmits(['update:modelValue'])

function onInput(event) {
  emit('update:modelValue', event.target.value)
}
</script>

<template>
  <section class="flex min-w-0 flex-col gap-2">
    <div class="flex min-h-8 items-center justify-between gap-3">
      <label :for="id" class="text-sm font-semibold text-[#2f363d]">{{ label }}</label>
      <div class="flex shrink-0 items-center gap-1">
        <slot name="actions" />
      </div>
    </div>
    <textarea
      :id="id"
      :value="modelValue"
      :placeholder="placeholder"
      :readonly="readonly"
      :disabled="disabled"
      rows="8"
      spellcheck="false"
      autocomplete="off"
      class="block min-h-44 w-full resize-y rounded-xl border border-[#dfe4e2] bg-white px-3.5 py-3 text-[15px] leading-6 text-[#1f2428] outline-none transition placeholder:text-[#9aa3a0] focus:border-[#176b4d] focus:ring-2 focus:ring-[#176b4d]/15 disabled:cursor-not-allowed disabled:bg-[#f7f9f8] disabled:text-[#6b7472] sm:min-h-52"
      :class="[
        readonly ? 'bg-[#fafbfb] font-mono text-[13.5px]' : '',
        readonly && mono ? 'break-all' : '',
      ]"
      @input="onInput"
    />
    <div
      v-if="$slots.footer"
      class="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#7b8582]"
    >
      <slot name="footer" />
    </div>
  </section>
</template>

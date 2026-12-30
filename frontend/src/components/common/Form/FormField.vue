<script setup>
defineOptions({ inheritAttrs: false })

defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  tipe: { type: String, default: 'text' },
  opsi: { type: Array, default: () => [] },
  petunjuk: { type: String, default: '' },
})

const model = defineModel({
  type: [String, Number],
  default: '',
})

const kelasInput =
  'w-full rounded-2xl border-2 border-[#2F523E] p-2 outline-none focus:border-[#183b28]'
</script>

<template>
  <div class="flex flex-col gap-2">
    <label :for="id">{{ label }}</label>

    <textarea
      v-if="tipe === 'textarea'"
      :id="id"
      v-model="model"
      :class="kelasInput"
      v-bind="$attrs"
    ></textarea>

    <select
      v-else-if="tipe === 'select'"
      :id="id"
      v-model="model"
      :class="kelasInput"
      v-bind="$attrs"
    >
      <option
        v-for="item in opsi"
        :key="item"
        :value="item"
      >
        {{ item }}
      </option>
    </select>

    <input
      v-else-if="tipe === 'number'"
      :id="id"
      v-model.number="model"
      type="number"
      :class="kelasInput"
      v-bind="$attrs"
    />

    <input
      v-else
      :id="id"
      v-model="model"
      :type="tipe"
      :class="kelasInput"
      v-bind="$attrs"
    />

    <p v-if="petunjuk" class="text-xs text-gray-500">
      {{ petunjuk }}
    </p>
  </div>
</template>

<style scoped>
label {
  font-weight: bolder;
}
</style>

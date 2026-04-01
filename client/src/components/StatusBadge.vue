<template>
  <span class="status-badge" :class="tone">{{ label }}</span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  status: { type: String, default: 'idle' }
})

const tone = computed(() => props.status)
const label = computed(() => {
  if (props.status === 'running') return 'En marcha'
  if (props.status === 'completed') return 'Completado'
  if (props.status === 'failed') return 'Fallido'
  return props.status || 'Idle'
})
</script>

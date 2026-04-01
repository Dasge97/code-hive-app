<template>
  <RouterView />
  <Transition name="fade">
    <div v-if="uiStore.toast" class="toast" :class="uiStore.toast.tone">
      {{ uiStore.toast.message }}
    </div>
  </Transition>
</template>

<script setup>
import { RouterView } from 'vue-router'
import { useUiStore } from './stores/ui'

const uiStore = useUiStore()
</script>

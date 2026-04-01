<template>
  <div class="quick-actions">
    <button class="primary-button" @click="$emit('plan')">🧠 Planificar</button>
    <button class="secondary-button" @click="$emit('spec')">📄 Ver spec</button>
    <button class="secondary-button" @click="$emit('build')">🛠️ Build</button>
  </div>
</template>

<template>
  <section class="panel">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Despliegue</p>
        <h2>Publicación del proyecto</h2>
      </div>
    </header>

    <div v-if="deployment" class="deployment-summary">
      <p><strong>Dominio:</strong> {{ deployment.domain }}</p>
      <p><strong>Estado:</strong> {{ deployment.status }}</p>
      <p><strong>URL:</strong> {{ deployment.url }}</p>
      <p><strong>Modo:</strong> {{ deployment.deploy_mode }}</p>
      <p><strong>Servicio público:</strong> {{ deployment.public_service }}</p>
      <p v-if="deployment.services?.length"><strong>Servicios:</strong> {{ deployment.services.join(', ') }}</p>
    </div>
    <p v-else class="summary-copy">Todavía no hay despliegue activo.</p>

    <form class="task-form" @submit.prevent="$emit('deploy')">
      <input :value="domain" placeholder="demo.code-hive.space" @input="$emit('update:domain', $event.target.value)" />
      <div class="topbar-actions">
        <button class="primary-button">Deploy</button>
        <button type="button" class="secondary-button" @click="$emit('redeploy')">Redeploy</button>
        <button type="button" class="secondary-button" @click="$emit('stop')">Stop</button>
      </div>
    </form>

    <div v-if="credentials && Object.keys(credentials).length" class="credentials-box">
      <p class="eyebrow">Credenciales generadas</p>
      <div v-for="(value, key) in credentials" :key="key" class="credential-row">
        <strong>{{ key }}</strong>
        <code>{{ value || 'vacío' }}</code>
      </div>
    </div>
  </section>
</template>

<script setup>
defineProps({
  deployment: { type: Object, default: null },
  credentials: { type: Object, default: null },
  domain: { type: String, default: '' }
})

defineEmits(['update:domain', 'deploy', 'redeploy', 'stop'])
</script>

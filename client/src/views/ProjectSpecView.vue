<template>
  <AppShell>
    <section class="spec-grid">
      <section class="panel spec-panel">
        <header class="panel-header">
          <div>
            <p class="eyebrow">Spec</p>
            <h1>{{ route.params.name }}</h1>
          </div>
          <div class="panel-header-actions">
            <button class="secondary-button" @click="goToPlan">Planificar</button>
            <button class="primary-button" :disabled="specStore.saving" @click="save">Guardar</button>
          </div>
        </header>
        <textarea v-model="specStore.content" class="spec-editor" />
      </section>

      <section class="panel summary-panel">
        <p class="eyebrow">Siguiente paso</p>
        <h2>Construcción</h2>
        <p class="summary-copy">Cuando cierres el spec, puedes lanzar el build y seguir el resultado desde jobs.</p>
        <button class="primary-button" @click="runBuild">🛠️ Lanzar build</button>
      </section>
    </section>
  </AppShell>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import { useSpecStore } from '../stores/spec'
import { useJobStore } from '../stores/jobs'
import { useUiStore } from '../stores/ui'

const route = useRoute()
const router = useRouter()
const specStore = useSpecStore()
const jobStore = useJobStore()
const uiStore = useUiStore()

onMounted(async () => {
  await specStore.fetch(route.params.name)
})

async function save() {
  await specStore.save(route.params.name)
  uiStore.showToast('Spec guardado.', 'success')
}

function goToPlan() {
  router.push(`/projects/${encodeURIComponent(route.params.name)}/plan`)
}

async function runBuild() {
  const result = await jobStore.runBuild(route.params.name)
  uiStore.showToast(result.result_summary || 'Build completado.', 'success')
  router.push(`/projects/${encodeURIComponent(route.params.name)}/jobs`)
}
</script>

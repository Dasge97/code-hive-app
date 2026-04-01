<template>
  <AppShell>
    <section class="dashboard-grid">
      <section class="panel hero-panel">
        <p class="eyebrow">Resumen</p>
        <h1>Centro de control de CodeHive</h1>
        <p class="hero-copy">Crea proyectos, planifica el spec conversando con el planner y lanza builds desde una sola vista.</p>
        <QuickActions @plan="goToPlan" @spec="goToSpec" @build="runBuild" />
      </section>

      <section class="panel summary-panel">
        <p class="eyebrow">Proyecto activo</p>
        <h2>{{ workspaceStore.activeName || 'Sin proyecto activo' }}</h2>
        <p v-if="workspaceStore.current">Creado el {{ formatDate(workspaceStore.current.created_at) }}</p>
        <StatusBadge :status="workspaceStore.current?.status || 'idle'" />
      </section>

      <JobList :jobs="jobStore.items.slice(0, 5)" />
    </section>
  </AppShell>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import QuickActions from '../components/QuickActions.vue'
import JobList from '../components/JobList.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { useWorkspaceStore } from '../stores/workspaces'
import { useJobStore } from '../stores/jobs'
import { useUiStore } from '../stores/ui'

const router = useRouter()
const workspaceStore = useWorkspaceStore()
const jobStore = useJobStore()
const uiStore = useUiStore()

onMounted(async () => {
  await workspaceStore.fetchAll()
  if (workspaceStore.activeName) {
    await workspaceStore.fetchOne(workspaceStore.activeName)
    await jobStore.fetchAll(workspaceStore.activeName)
  }
})

function formatDate(value) {
  return new Date(value).toLocaleString('es-ES')
}

function goToPlan() {
  if (!workspaceStore.activeName) return
  router.push(`/projects/${encodeURIComponent(workspaceStore.activeName)}/plan`)
}

function goToSpec() {
  if (!workspaceStore.activeName) return
  router.push(`/projects/${encodeURIComponent(workspaceStore.activeName)}/spec`)
}

async function runBuild() {
  if (!workspaceStore.activeName) return
  const result = await jobStore.runBuild(workspaceStore.activeName)
  uiStore.showToast(result.result_summary || 'Build completado.', 'success')
  await jobStore.fetchAll(workspaceStore.activeName)
}
</script>

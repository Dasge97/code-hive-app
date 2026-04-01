<template>
  <AppShell>
    <section class="project-grid">
      <section class="panel hero-panel">
        <p class="eyebrow">Proyecto</p>
        <h1>{{ route.params.name }}</h1>
        <p class="hero-copy">Gestiona el ciclo completo: planificación, spec, builds y tareas rápidas.</p>
        <QuickActions @plan="go('plan')" @spec="go('spec')" @build="runBuild" />
      </section>

      <section class="panel summary-panel">
        <p class="eyebrow">Estado</p>
        <h2>{{ workspace?.name }}</h2>
        <StatusBadge :status="workspace?.status || 'idle'" />
        <p class="summary-copy">Último job: {{ jobs[0]?.type || 'Todavía no hay ejecuciones' }}</p>
        <p class="summary-copy">Deploy: {{ deployment?.status || 'sin publicar' }}</p>
        <p v-if="deployment?.url" class="summary-copy">{{ deployment.url }}</p>
      </section>

      <TaskComposer v-model="instruction" @submit="runTask" />
      <DeploymentPanel
        v-model:domain="domain"
        :deployment="deployment"
        :credentials="credentials"
        @deploy="deploy"
        @redeploy="redeploy"
        @stop="stop"
      />
      <JobList :jobs="jobs.slice(0, 6)" />
    </section>
  </AppShell>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import QuickActions from '../components/QuickActions.vue'
import StatusBadge from '../components/StatusBadge.vue'
import TaskComposer from '../components/TaskComposer.vue'
import JobList from '../components/JobList.vue'
import DeploymentPanel from '../components/DeploymentPanel.vue'
import { useWorkspaceStore } from '../stores/workspaces'
import { useJobStore } from '../stores/jobs'
import { useUiStore } from '../stores/ui'
import { deployWorkspace, getDeployment, getDeploymentCredentials, redeployWorkspace, stopDeployment } from '../services/codehiveService'

const route = useRoute()
const router = useRouter()
const workspaceStore = useWorkspaceStore()
const jobStore = useJobStore()
const uiStore = useUiStore()
const instruction = ref('')
const deployment = ref(null)
const credentials = ref(null)
const domain = ref('')

const workspace = computed(() => workspaceStore.current)
const jobs = computed(() => jobStore.items)

onMounted(async () => {
  await workspaceStore.fetchOne(route.params.name)
  await jobStore.fetchAll(route.params.name)
  await loadDeployment()
})

async function loadDeployment() {
  const deploymentResponse = await getDeployment(route.params.name)
  deployment.value = deploymentResponse.data.deployment
  domain.value = deployment.value?.domain || ''
  const credentialsResponse = await getDeploymentCredentials(route.params.name)
  credentials.value = credentialsResponse.data.credentials
}

function go(target) {
  router.push(`/projects/${encodeURIComponent(route.params.name)}/${target}`)
}

async function runBuild() {
  const result = await jobStore.runBuild(route.params.name)
  uiStore.showToast(result.result_summary || 'Build completado.', 'success')
  await jobStore.fetchAll(route.params.name)
}

async function runTask() {
  if (!instruction.value.trim()) return
  const result = await jobStore.runTask(route.params.name, instruction.value.trim())
  uiStore.showToast(result.result_summary || 'Tarea completada.', 'success')
  instruction.value = ''
  await jobStore.fetchAll(route.params.name)
}

async function deploy() {
  if (!domain.value.trim()) {
    uiStore.showToast('Indica un dominio para desplegar.', 'error')
    return
  }
  const { data } = await deployWorkspace(route.params.name, domain.value.trim())
  deployment.value = data
  credentials.value = (await getDeploymentCredentials(route.params.name)).data.credentials
  uiStore.showToast(`Despliegue listo en ${data.url}.`, 'success')
}

async function redeploy() {
  const { data } = await redeployWorkspace(route.params.name)
  deployment.value = data
  credentials.value = (await getDeploymentCredentials(route.params.name)).data.credentials
  uiStore.showToast('Redeploy completado.', 'success')
}

async function stop() {
  const { data } = await stopDeployment(route.params.name)
  deployment.value = data.deployment
  uiStore.showToast('Despliegue detenido.', 'info')
}
</script>

<template>
  <div>
    <div class="sidebar-header">
      <p>Proyectos</p>
      <button class="ghost-button" @click="workspaceStore.fetchAll">↻</button>
    </div>

    <div class="project-create">
      <input v-model="name" placeholder="Nuevo proyecto" @keyup.enter="create" />
      <button class="primary-button" @click="create">Crear</button>
    </div>

    <nav class="project-list">
      <button
        v-for="workspace in workspaceStore.items"
        :key="workspace.name"
        class="project-item"
        :class="{ active: workspaceStore.activeName === workspace.name }"
        @click="openWorkspace(workspace.name)"
      >
        <span>{{ workspace.name }}</span>
        <small>{{ workspace.status }}</small>
      </button>
    </nav>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useWorkspaceStore } from '../stores/workspaces'
import { useUiStore } from '../stores/ui'

const name = ref('')
const router = useRouter()
const workspaceStore = useWorkspaceStore()
const uiStore = useUiStore()

async function create() {
  if (!name.value.trim()) return
  const workspaceName = name.value.trim()
  try {
    await workspaceStore.create(workspaceName)
    uiStore.showToast(`He creado y activado ${workspaceName}.`, 'success')
    router.push(`/projects/${encodeURIComponent(workspaceName)}`)
    name.value = ''
  } catch (error) {
    uiStore.showToast(error.response?.data?.message || 'No se ha podido crear el proyecto.', 'error')
  }
}

async function openWorkspace(workspaceName) {
  await workspaceStore.fetchOne(workspaceName)
  router.push(`/projects/${encodeURIComponent(workspaceName)}`)
}
</script>

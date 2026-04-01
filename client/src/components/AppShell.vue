<template>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark">⌘</span>
        <div>
          <strong>CodeHive</strong>
          <p>Panel operativo</p>
        </div>
      </div>
      <ProjectSidebar />
    </aside>

    <div class="main-panel">
      <header class="topbar">
        <div>
          <p class="eyebrow">Proyecto activo</p>
          <strong>{{ workspaceStore.activeName || 'Sin seleccionar' }}</strong>
        </div>
        <div class="topbar-actions">
          <button class="secondary-button" @click="router.push('/')">Proyectos</button>
          <button class="secondary-button" @click="logoutUser">Salir</button>
        </div>
      </header>

      <main class="content">
        <slot />
      </main>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import ProjectSidebar from './ProjectSidebar.vue'
import { useWorkspaceStore } from '../stores/workspaces'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const workspaceStore = useWorkspaceStore()
const authStore = useAuthStore()

async function logoutUser() {
  await authStore.logout()
  router.push('/login')
}
</script>

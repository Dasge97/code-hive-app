<template>
  <main class="login-page">
    <section class="login-card">
      <p class="eyebrow">CodeHive</p>
      <h1>Accede al panel</h1>
      <p class="login-copy">Entra con tu usuario para gestionar proyectos, specs, planificación y builds.</p>
      <form class="login-form" @submit.prevent="submit">
        <input v-model="username" placeholder="Usuario" autocomplete="username" />
        <input v-model="password" type="password" placeholder="Contraseña" autocomplete="current-password" />
        <button class="primary-button" :disabled="authStore.loading">Entrar</button>
      </form>
      <p v-if="authStore.error" class="error-text">{{ authStore.error }}</p>
    </section>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const username = ref('')
const password = ref('')
const router = useRouter()
const authStore = useAuthStore()

async function submit() {
  const ok = await authStore.login({ username: username.value, password: password.value })
  if (ok) {
    router.push('/')
  }
}
</script>

<template>
  <AppShell>
    <section class="plan-grid">
      <PlannerChat
        v-model="message"
        :messages="planStore.messages"
        :can-finish="Boolean(planStore.session?.can_finish || planStore.session?.ready_to_finalize)"
        :hint="planStore.session?.hint || 'Responde de forma breve para cerrar el spec.'"
        :loading="planStore.loading"
        @send="send"
        @finish="finish"
        @cancel="cancel"
        @choice="choose"
      />
      <DraftSpecPanel :content="planStore.draftSpec" />
    </section>
  </AppShell>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import PlannerChat from '../components/PlannerChat.vue'
import DraftSpecPanel from '../components/DraftSpecPanel.vue'
import { usePlanStore } from '../stores/plan'
import { useUiStore } from '../stores/ui'

const route = useRoute()
const router = useRouter()
const planStore = usePlanStore()
const uiStore = useUiStore()
const message = ref('')

onMounted(async () => {
  const active = await planStore.loadActive(route.params.name)
  if (!active) {
    await planStore.ensureStarted(route.params.name)
  }
})

async function send() {
  if (!message.value.trim()) return
  await planStore.sendMessage(route.params.name, message.value.trim())
  message.value = ''
}

async function choose(choice) {
  await planStore.sendMessage(route.params.name, choice)
}

async function finish() {
  const result = await planStore.finish(route.params.name)
  uiStore.showToast(result.reply, 'success')
  router.push(`/projects/${encodeURIComponent(route.params.name)}/spec`)
}

async function cancel() {
  await planStore.cancel(route.params.name)
  uiStore.showToast('Planificación cancelada.', 'info')
  router.push(`/projects/${encodeURIComponent(route.params.name)}`)
}
</script>

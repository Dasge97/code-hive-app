<template>
  <AppShell>
    <section class="jobs-grid">
      <JobList :jobs="jobStore.items" />
      <section class="panel summary-panel">
        <p class="eyebrow">Último resultado</p>
        <h2>{{ route.params.name }}</h2>
        <p class="summary-copy">{{ jobStore.latestResult?.result_summary || 'Todavía no has lanzado ninguna ejecución desde la web.' }}</p>
        <StatusBadge :status="jobStore.latestResult?.status || 'idle'" />
      </section>
    </section>
  </AppShell>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import JobList from '../components/JobList.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { useJobStore } from '../stores/jobs'

const route = useRoute()
const jobStore = useJobStore()

onMounted(async () => {
  await jobStore.fetchAll(route.params.name)
})
</script>

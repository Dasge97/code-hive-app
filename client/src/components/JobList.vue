<template>
  <section class="panel">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Jobs</p>
        <h2>Historial reciente</h2>
      </div>
    </header>
    <div class="job-list">
      <article v-for="job in jobs" :key="job.id" class="job-card">
        <div class="job-card-top">
          <strong>{{ job.type }}</strong>
          <StatusBadge :status="job.status" />
        </div>
        <p class="job-id">{{ job.id }}</p>
        <p class="job-summary">{{ job.result_summary || 'Sin resumen disponible.' }}</p>
      </article>
    </div>
  </section>
</template>

<script setup>
import StatusBadge from './StatusBadge.vue'

defineProps({
  jobs: { type: Array, default: () => [] }
})
</script>

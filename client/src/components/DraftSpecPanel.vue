<template>
  <section class="panel draft-panel">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Borrador</p>
        <h2>Spec en curso</h2>
      </div>
    </header>
    <pre class="draft-content">{{ content || 'Todavía no hay borrador.' }}</pre>
  </section>
</template>

<script setup>
defineProps({
  content: { type: String, default: '' }
})
</script>

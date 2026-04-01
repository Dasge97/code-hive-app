<template>
  <section class="panel">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Tarea rápida</p>
        <h2>Añadir siguiente cambio</h2>
      </div>
    </header>
    <form class="task-form" @submit.prevent="$emit('submit')">
      <textarea :value="modelValue" rows="3" placeholder="Ej.: añade filtro por estado" @input="$emit('update:modelValue', $event.target.value)" />
      <button class="primary-button">Lanzar tarea</button>
    </form>
  </section>
</template>

<script setup>
defineProps({
  modelValue: { type: String, default: '' }
})

defineEmits(['update:modelValue', 'submit'])
</script>

<template>
  <section class="panel planner-chat">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Planificación</p>
        <h2>Conversación con el planner</h2>
      </div>
      <div class="panel-header-actions">
        <button class="secondary-button" @click="$emit('cancel')">Cancelar</button>
        <button class="primary-button" :disabled="!canFinish" @click="$emit('finish')">Cerrar plan</button>
      </div>
    </header>

    <div class="message-list">
      <article v-for="(message, index) in messages" :key="index" class="message" :class="message.role">
        <p class="message-role">{{ message.role === 'assistant' ? 'Planner' : 'Tú' }}</p>
        <p class="message-content">{{ message.content }}</p>
        <div v-if="message.choices?.length" class="choice-list">
          <button
            v-for="choice in message.choices"
            :key="choice.id"
            class="choice-button"
            @click="$emit('choice', choice.id)"
          >
            {{ choice.id }}) {{ choice.label }}
          </button>
        </div>
      </article>
    </div>

    <form class="planner-form" @submit.prevent="$emit('send')">
      <textarea :value="modelValue" rows="3" placeholder="Escribe tu siguiente respuesta..." @input="$emit('update:modelValue', $event.target.value)" />
      <div class="planner-form-footer">
        <p class="helper">{{ hint }}</p>
        <button class="primary-button" :disabled="loading">Enviar</button>
      </div>
    </form>
  </section>
</template>

<script setup>
defineProps({
  messages: { type: Array, default: () => [] },
  modelValue: { type: String, default: '' },
  canFinish: { type: Boolean, default: false },
  hint: { type: String, default: '' },
  loading: { type: Boolean, default: false }
})

defineEmits(['update:modelValue', 'send', 'finish', 'cancel', 'choice'])
</script>

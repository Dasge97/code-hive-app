import { defineStore } from 'pinia'
import * as codehiveService from '../services/codehiveService'

export const usePlanStore = defineStore('plan', {
  state: () => ({
    session: null,
    messages: [],
    loading: false,
    draftSpec: ''
  }),
  getters: {
    choices(state) {
      return state.session?.choices || []
    }
  },
  actions: {
    syncSession(payload) {
      this.session = payload
      this.draftSpec = payload?.draft_spec || payload?.session?.draft_spec || this.draftSpec || ''
    },
    async loadActive(workspaceName) {
      const { data } = await codehiveService.getActivePlan(workspaceName)
      if (data.session) {
        this.syncSession(data.session)
      } else {
        this.session = null
        this.messages = []
        this.draftSpec = ''
      }
      return data.session
    },
    async ensureStarted(workspaceName) {
      const { data } = await codehiveService.startPlan(workspaceName)
      this.syncSession(data)
      if (!this.messages.length) {
        this.messages.push({ role: 'assistant', content: 'Te escucho. Cuentame la idea inicial del proyecto.' })
      }
      return data
    },
    async sendMessage(workspaceName, message) {
      this.loading = true
      this.messages.push({ role: 'user', content: message })
      try {
        const { data } = await codehiveService.sendPlanMessage(workspaceName, message)
        this.syncSession(data)
        this.messages.push({ role: 'assistant', content: data.reply, choices: data.choices || [] })
        return data
      } finally {
        this.loading = false
      }
    },
    async finish(workspaceName) {
      const { data } = await codehiveService.finishPlan(workspaceName)
      this.syncSession(data)
      this.messages.push({ role: 'assistant', content: data.reply })
      return data
    },
    async cancel(workspaceName) {
      const { data } = await codehiveService.cancelPlan(workspaceName)
      this.session = null
      return data
    }
  }
})

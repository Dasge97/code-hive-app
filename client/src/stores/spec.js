import { defineStore } from 'pinia'
import * as codehiveService from '../services/codehiveService'

export const useSpecStore = defineStore('spec', {
  state: () => ({
    content: '',
    loading: false,
    saving: false
  }),
  actions: {
    async fetch(workspaceName) {
      this.loading = true
      try {
        const { data } = await codehiveService.getSpec(workspaceName)
        this.content = data.spec || ''
      } finally {
        this.loading = false
      }
    },
    async save(workspaceName) {
      this.saving = true
      try {
        await codehiveService.updateSpec(workspaceName, this.content)
      } finally {
        this.saving = false
      }
    }
  }
})

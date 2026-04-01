import { defineStore } from 'pinia'
import * as codehiveService from '../services/codehiveService'

export const useWorkspaceStore = defineStore('workspaces', {
  state: () => ({
    items: [],
    activeName: localStorage.getItem('codehive.activeWorkspace') || null,
    current: null,
    loading: false
  }),
  getters: {
    activeWorkspace(state) {
      return state.items.find((item) => item.name === state.activeName) || state.current
    }
  },
  actions: {
    setActive(name) {
      this.activeName = name
      localStorage.setItem('codehive.activeWorkspace', name)
    },
    async fetchAll() {
      this.loading = true
      try {
        const { data } = await codehiveService.listWorkspaces()
        this.items = data.workspaces || []
        if (!this.activeName && this.items[0]) {
          this.setActive(this.items[0].name)
        }
      } finally {
        this.loading = false
      }
    },
    async fetchOne(name) {
      const { data } = await codehiveService.getWorkspace(name)
      this.current = data
      this.setActive(name)
      return data
    },
    async create(name) {
      const { data } = await codehiveService.createWorkspace(name)
      await this.fetchAll()
      await this.fetchOne(name)
      return data
    }
  }
})

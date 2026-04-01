import { defineStore } from 'pinia'
import * as codehiveService from '../services/codehiveService'

export const useJobStore = defineStore('jobs', {
  state: () => ({
    items: [],
    latestResult: null,
    running: false
  }),
  actions: {
    async fetchAll(workspaceName) {
      const { data } = await codehiveService.listJobs(workspaceName)
      this.items = data.jobs || []
    },
    async poll(jobId) {
      this.running = true
      try {
        while (true) {
          const { data } = await codehiveService.getJobResult(jobId)
          this.latestResult = data
          if (data.status === 'completed' || data.status === 'failed') {
            return data
          }
          await new Promise((resolve) => setTimeout(resolve, 4000))
        }
      } finally {
        this.running = false
      }
    },
    async runBuild(workspaceName) {
      const { data } = await codehiveService.startRun(workspaceName)
      return this.poll(data.job_id)
    },
    async runTask(workspaceName, instruction) {
      const { data } = await codehiveService.addTask(workspaceName, instruction, `web-${Date.now()}`)
      return this.poll(data.job_id)
    }
  }
})

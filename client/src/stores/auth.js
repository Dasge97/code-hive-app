import { defineStore } from 'pinia'
import * as authService from '../services/authService'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    authenticated: false,
    checked: false,
    user: null,
    loading: false,
    error: null
  }),
  actions: {
    async checkSession() {
      try {
        const { data } = await authService.me()
        this.authenticated = Boolean(data.authenticated)
        this.user = data.user || null
      } catch (error) {
        this.authenticated = false
        this.user = null
      } finally {
        this.checked = true
      }
    },
    async login(payload) {
      this.loading = true
      this.error = null
      try {
        const { data } = await authService.login(payload)
        this.authenticated = data.authenticated
        this.user = data.user
        this.checked = true
        return true
      } catch (error) {
        this.error = error.response?.data?.message || 'No se ha podido iniciar sesion.'
        return false
      } finally {
        this.loading = false
      }
    },
    async logout() {
      await authService.logout()
      this.authenticated = false
      this.user = null
      this.checked = true
    }
  }
})

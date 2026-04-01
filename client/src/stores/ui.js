import { defineStore } from 'pinia'

export const useUiStore = defineStore('ui', {
  state: () => ({
    toast: null,
    _toastTimer: null
  }),
  actions: {
    showToast(message, tone = 'info') {
      this.toast = { message, tone, id: Date.now() }
      window.clearTimeout(this._toastTimer)
      this._toastTimer = window.setTimeout(() => {
        this.toast = null
      }, 3500)
    }
  }
})

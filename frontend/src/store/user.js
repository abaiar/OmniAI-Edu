import { defineStore } from 'pinia'

export const useUserStore = defineStore('user', {
  state: () => ({ user: null, isAuthenticated: false }),
  actions: {
    login(user) {
      if (this.user && this.user._id !== user._id) this.clearSession()
      this.user = user
      this.isAuthenticated = true
      localStorage.setItem('user', JSON.stringify(user))
      localStorage.setItem('username', user.username)
      localStorage.setItem('user_id', user._id)
    },
    clearSession() {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('agent_chat_history:')) sessionStorage.removeItem(key)
      }
      this.user = null
      this.isAuthenticated = false
      for (const key of ['user', 'isAuthenticated', 'username', 'user_id', 'agent_chat_history']) {
        localStorage.removeItem(key)
      }
    },
    async logout() {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('退出失败，请重试')
      this.clearSession()
    },
    async checkAuth() {
      localStorage.removeItem('agent_chat_history')
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' })
        if (response.ok) {
          this.login((await response.json()).data)
          return
        }
      } catch { /* A session must be confirmed by the account service. */ }
      this.clearSession()
    }
  }
})

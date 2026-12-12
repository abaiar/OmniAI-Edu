import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useUserStore } from './store/user'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)


// 初始化应用时检查用户登录状态
const userStore = useUserStore()
window.addEventListener('storage', (event) => {
  if (event.key === 'user' && event.newValue !== event.oldValue) {
    userStore.checkAuth().then(() => {
      if (!userStore.isAuthenticated) router.replace('/login')
    })
  }
})

const savedTheme = (() => { try { return localStorage.getItem('theme') } catch (e) { return null } })()
if (savedTheme === 'dark') {
  document.documentElement.setAttribute('data-theme', 'Dark')
  document.documentElement.classList.add('Dark')
} else if (savedTheme === 'light') {
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.classList.remove('Dark')
}

userStore.checkAuth().then(() => {
  app.use(router)
  app.mount('#app')
})

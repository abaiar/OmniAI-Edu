<template>
  <div id="app">
    <router-view />
    <FloatingAgent v-if="accountId" :key="accountId" :account-id="accountId" />
  </div>
</template>

<script>
import { useUserStore } from './store/user'
import FloatingAgent from './components/FloatingAgent.vue'

export default {
  name: 'App',
  components: { FloatingAgent },
  computed: { accountId() { return useUserStore().user?._id } },
  mounted() {
    const savedTheme = (() => { try { return localStorage.getItem('theme') } catch (e) { return null } })()
    const html = document.documentElement
    if (savedTheme === 'dark') {
      html.setAttribute('data-theme', 'Dark')
      html.classList.add('Dark')
    } else if (savedTheme === 'light') {
      html.removeAttribute('data-theme')
      html.classList.remove('Dark')
    }
  }
}
</script>

<style>
:root {
  --lesson-background: linear-gradient(#f7f9ffce, #f2f5ffdc), url('../static/img/classroom-formulas.jpg') center / cover fixed;
}
html[data-theme="Dark"] {
  --lesson-background: linear-gradient(#0f1634d9, #111b37e0), url('../static/img/classroom-formulas.jpg') center / cover fixed;
}
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'Noto Sans SC', sans-serif;
}

#app {
  min-height: 100vh;
}
</style>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { experiments } from './experiments'
import './experiment.css'

const props = defineProps({ experiment: { type: String, required: true } })
const labs = {
  registration: defineAsyncComponent(() => import('./RegistrationLab.vue')),
  clustering: defineAsyncComponent(() => import('./ClusteringLab.vue')),
  reconstruction: defineAsyncComponent(() => import('./ReconstructionLab.vue'))
}
const lab = computed(() => experiments[props.experiment])
</script>

<template>
  <main class="experiment-page" :data-lab="experiment">
    <div class="lab-container">
      <nav class="lab-navigation" aria-label="实验导航">
        <RouterLink class="lab-back" to="/practice">← 动手做</RouterLink>
        <div class="lab-tabs">
          <RouterLink
            v-for="(item, id) in experiments" :key="id"
            :to="{ name: 'VisionExperiment', params: { experiment: id } }"
            exact-active-class="current-tab"
          >{{ item.title }}</RouterLink>
        </div>
      </nav>
      <header class="lab-heading">
        <h1>{{ lab.title }}</h1>
        <p>{{ lab.description }}</p>
      </header>
      <component :is="labs[experiment]" :key="experiment" />
      <footer class="lab-sources">
        <p>教学实现 · {{ lab.method }}</p>
        <div>
          <a :href="lab.reference" target="_blank" rel="noopener noreferrer">{{ lab.referenceLabel }} ↗</a>
          <a :href="'https://patents.google.com/patent/' + lab.patent + '/zh'" target="_blank" rel="noopener noreferrer">{{ lab.patent }} ↗</a>
        </div>
      </footer>
    </div>
  </main>
</template>

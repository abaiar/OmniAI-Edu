<script setup>
import { computed, defineAsyncComponent, ref, provide } from 'vue'
import { labs, experimentOrder } from './labData'
import AgentGuide from './AgentGuide.vue'
import './experiment.css'

const props = defineProps({ experiment: { type: String, required: true } })

const labsComponents = {
  registration: defineAsyncComponent(() => import('./RegistrationLab.vue')),
  clustering: defineAsyncComponent(() => import('./ClusteringLab.vue')),
  reconstruction: defineAsyncComponent(() => import('./ReconstructionLab.vue'))
}

const lab = computed(() => labs[props.experiment])
// 实验组件通过 provide 的响应式对象回传当前状态，供智能体指导与结果分析使用
const liveState = ref({})
provide('labState', liveState)

const patentUrl = computed(() => `https://patents.google.com/patent/${lab.value.source.patent}/zh`)

function updateState(next) {
  liveState.value = { ...liveState.value, ...next }
}
provide('updateLabState', updateState)

const tabs = [
  { key: 'lab', label: '交互实验', icon: '▣' },
  { key: 'intro', label: '实验介绍', icon: '◈' },
  { key: 'principle', label: '算法原理', icon: '◇' },
  { key: 'source', label: '成果来源', icon: 'ⓘ' }
]
const activeTab = ref('lab')
</script>

<template>
  <main class="experiment-page" :data-lab="experiment" :style="{ '--lab-accent': lab.accent }">
    <div class="lab-container">
      <nav class="lab-navigation" aria-label="实验导航">
        <RouterLink class="lab-back" to="/practice">← 返回动手做</RouterLink>
        <div class="lab-tabs">
          <RouterLink
            v-for="id in experimentOrder" :key="id"
            :to="{ name: 'VisionExperiment', params: { experiment: id } }"
            :class="{ 'current-lab': id === experiment }"
          >{{ labs[id].title }}</RouterLink>
        </div>
      </nav>

      <header class="lab-hero">
        <div class="hero-main">
          <div class="hero-badges">
            <span class="hero-badge accent">{{ lab.badge }}</span>
            <span class="hero-badge">高校科研成果 · 教学化转化</span>
            <span class="hero-badge patent">{{ lab.source.patent }}</span>
          </div>
          <h1>{{ lab.title }}</h1>
          <p class="hero-subtitle">{{ lab.subtitle }}</p>
        </div>
        <div class="hero-mark" aria-hidden="true">
          <span class="hero-orbit one"></span><span class="hero-orbit two"></span><span class="hero-core"></span>
        </div>
      </header>

      <div class="workbench-tabs" role="tablist" aria-label="实验内容分区">
        <button v-for="tab in tabs" :key="tab.key" role="tab" :aria-selected="activeTab === tab.key"
          :class="{ active: activeTab === tab.key }" @click="activeTab = tab.key">
          <span aria-hidden="true">{{ tab.icon }}</span> {{ tab.label }}
        </button>
      </div>

      <!-- 交互实验区 -->
      <div v-show="activeTab === 'lab'" class="workbench-panel">
        <component :is="labsComponents[experiment]" :key="experiment" />

        <section class="result-analysis" aria-label="实验结果分析">
          <h2 class="section-title">实验结果分析</h2>
          <div class="analysis-grid">
            <div v-for="metric in lab.metrics" :key="metric.key" class="analysis-metric">
              <span class="metric-label">{{ metric.label }}</span>
              <strong class="metric-value">{{ liveState.metrics?.[metric.key] ?? '—' }}<small v-if="liveState.metrics?.[metric.key] != null">{{ metric.unit }}</small></strong>
              <span class="metric-hint">{{ metric.hint }}</span>
            </div>
          </div>
          <p class="analysis-note">{{ liveState.analysis || '调整参数并运行动画，这里会实时给出结果解读。' }}</p>
        </section>

        <AgentGuide :lab="lab" :state="{ ...liveState.params, metrics: liveState.metrics, analysis: liveState.analysis }" />

        <div class="simulation-note" role="note">
          <strong>实现说明</strong>
          <p>{{ lab.simulationNote }}</p>
        </div>
      </div>

      <!-- 实验介绍区 -->
      <div v-show="activeTab === 'intro'" class="workbench-panel prose-panel">
        <h2 class="section-title">实验介绍</h2>
        <p v-for="(para, i) in lab.intro" :key="i" class="prose-p">{{ para }}</p>
        <h2 class="section-title">现实应用场景</h2>
        <div class="application-grid">
          <div v-for="app in lab.applications" :key="app.icon" class="application-card">
            <span class="app-icon" aria-hidden="true">✦</span>
            <strong>{{ app.icon }}</strong>
            <p>{{ app.text }}</p>
          </div>
        </div>
        <div class="learning-goal">
          <strong>学习目标</strong>
          <p>理解{{ lab.title }}的核心思想，能够通过交互参数观察算法行为，并解释关键指标的含义。</p>
        </div>
      </div>

      <!-- 算法原理区 -->
      <div v-show="activeTab === 'principle'" class="workbench-panel prose-panel">
        <h2 class="section-title">算法原理讲解</h2>
        <p class="prose-p lead">{{ lab.principle.summary }}</p>
        <ol class="principle-steps">
          <li v-for="(step, i) in lab.principle.steps" :key="i">
            <span class="step-index">{{ i + 1 }}</span>
            <div><strong>{{ step.title.replace(/^\d+ /, '') }}</strong><p>{{ step.text }}</p></div>
          </li>
        </ol>
        <div class="principle-callout">
          <strong>科研背景</strong>
          <p>{{ lab.simulationNote }}</p>
        </div>
      </div>

      <!-- 成果来源区 -->
      <div v-show="activeTab === 'source'" class="workbench-panel prose-panel">
        <div class="attribution-banner">
          <span aria-hidden="true">ⓘ</span>
          <p>本实验是<strong>高校科研成果的教学化转化</strong>，用于人工智能通识教育演示。相关专利与代码归原权利人与开源作者所有，师小助团队<strong>未宣称拥有下列专利</strong>。</p>
        </div>
        <h2 class="section-title">科研成果与专利来源</h2>
        <div class="source-card">
          <div class="source-row"><span class="source-key">专利号</span><span class="source-val">{{ lab.source.patent }}</span></div>
          <div class="source-row"><span class="source-key">专利名称</span><span class="source-val">{{ lab.source.patentTitle }}</span></div>
          <div class="source-row"><span class="source-key">权利人</span><span class="source-val">{{ lab.source.owner }}</span></div>
          <div class="source-row"><span class="source-key">技术论文 / 源码</span><span class="source-val">{{ lab.source.paper }}</span></div>
          <div class="source-row"><span class="source-key">授权说明</span><span class="source-val">{{ lab.source.license }}</span></div>
          <div class="source-links">
            <a :href="patentUrl" target="_blank" rel="noopener noreferrer">查看专利 {{ lab.source.patent }} ↗</a>
            <a :href="lab.source.paperUrl" target="_blank" rel="noopener noreferrer">查看论文 / 源码 ↗</a>
          </div>
        </div>
        <div class="source-footer">
          <p>实验中的可视化与交互为教学实现，引用专利与开源成果遵循其公开与授权范围。如需商用或二次开发，请联系原权利人。</p>
        </div>
      </div>
    </div>
  </main>
</template>

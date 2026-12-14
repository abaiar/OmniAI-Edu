<script setup>
import { computed, ref } from 'vue'
import { emit as busEmit } from './labBus'

// 嵌入式智能体教学指导：结合实验状态给出即时指导，并可一键把上下文交给全局师小助智能体深聊
const props = defineProps({
  lab: { type: Object, required: true },
  state: { type: Object, default: () => ({}) }
})

const activeKey = ref('')
const chatOpen = ref(false)
const chipOrder = [
  { key: 'principle', label: '讲讲原理', icon: '◈' },
  { key: 'operation', label: '怎么操作', icon: '▸' },
  { key: 'param', label: '参数建议', icon: '⚙' },
  { key: 'result', label: '分析结果', icon: '◇' },
  { key: 'extend', label: '拓展思考', icon: '✦' }
]

const stateSummary = computed(() => {
  const parts = []
  const labelMap = {}
  ;(props.lab.params || []).forEach(p => { labelMap[p.key] = p.label })
  Object.entries(props.state || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || key === 'metrics' || key === 'analysis') return
    const label = labelMap[key] || key
    parts.push(`${label}=${value}`)
  })
  return parts.join('，')
})

const answer = computed(() => {
  const key = activeKey.value
  if (!key) return ''
  if (key === 'result' && props.state?.metrics) {
    const m = props.state.metrics
    const lines = Object.entries(m).map(([k, v]) => {
      const meta = (props.lab.metrics || []).find(x => x.key === k)
      const label = meta?.label || k
      const unit = meta?.unit || ''
      return `- ${label}：${v}${unit}`
    })
    return `**当前实验结果**\n\n${lines.join('\n')}\n\n${props.state.analysis || ''}`
  }
  return props.lab.guide?.[key] || ''
})

function openChip(key) {
  activeKey.value = key
  chatOpen.value = true
}

function askAgent() {
  const question = activeKey.value
    ? `${props.lab.title} · ${props.lab.guide?.[activeKey.value] ? chipOrder.find(c => c.key === activeKey.value).label : '提问'}`
    : `${props.lab.title} 实验答疑`
  const context = `我正在做「师小助 AI 实验室」的${props.lab.title}实验。当前状态：${stateSummary.value || '尚未开始操作'}。请结合该实验原理与我的操作状态，给出原理解释、操作指导、参数建议、结果分析，并提一个拓展思考问题。`
  busEmit('agent:ask', { question, context })
}
</script>

<template>
  <section class="agent-guide" :aria-label="`${lab.title} 智能体教学指导`">
    <div class="guide-head">
      <div class="guide-avatar" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6">
          <path d="M12 2a4 4 0 0 1 4 4v1a1 1 0 0 0 1 1h1a2 2 0 0 1 2 2v1H4v-1a2 2 0 0 1 2-2h1a1 1 0 0 0 1-1V6a4 4 0 0 1 4-4z"/>
          <path d="M5 11h14v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-8z"/>
        </svg>
      </div>
      <div>
        <strong>师小助 · 实验导师</strong>
        <span>根据你的操作状态实时指导</span>
      </div>
      <span class="guide-live">在线</span>
    </div>

    <div class="guide-chips" role="group" aria-label="教学指导主题">
      <button v-for="chip in chipOrder" :key="chip.key" :class="{ active: activeKey === chip.key }" @click="openChip(chip.key)">
        <span aria-hidden="true">{{ chip.icon }}</span> {{ chip.label }}
      </button>
    </div>

    <transition name="guide-fade">
      <div v-if="chatOpen && answer" class="guide-answer">
        <p v-html="formatAnswer(answer)"></p>
        <button class="guide-deep" @click="askAgent">
          交给师小助深入讲解 <span aria-hidden="true">↗</span>
        </button>
      </div>
    </transition>

    <p v-if="stateSummary" class="guide-state">已感知状态：{{ stateSummary }}</p>
  </section>
</template>

<script>
function formatAnswer(text) {
  if (!text) return ''
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>')
    .replace(/\n/g, '<br>')
}
export default { methods: { formatAnswer } }
</script>

<style scoped>
.agent-guide {
  border: 1px solid var(--lab-line); border-radius: 14px; padding: 15px 17px;
  background: linear-gradient(140deg, var(--lab-accent-soft), var(--lab-surface) 62%);
}
.guide-head { display: flex; align-items: center; gap: 10px; }
.guide-avatar {
  width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center;
  background: var(--lab-accent); color: #fff; flex: none;
}
.guide-head > div:nth-child(2) { display: grid; gap: 2px; min-width: 0; }
.guide-head strong { font-size: .92rem; }
.guide-head span { font-size: .74rem; color: var(--lab-muted); }
.guide-live {
  margin-left: auto; font-size: .7rem; color: #0a9d6e !important; font-weight: 700;
  display: inline-flex; align-items: center; gap: 4px;
}
.guide-live::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #16b87f; }
.guide-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 13px 0 0; }
.guide-chips button {
  border: 1px solid var(--lab-line); background: var(--lab-surface); color: var(--lab-muted);
  border-radius: 999px; padding: 5px 11px; font: inherit; font-size: .78rem; cursor: pointer;
  transition: border-color .18s, color .18s, background .18s;
}
.guide-chips button:hover, .guide-chips button.active {
  border-color: var(--lab-accent); color: var(--lab-accent); background: var(--lab-accent-soft);
}
.guide-answer {
  margin-top: 12px; padding: 12px 14px; border-radius: 10px; background: var(--lab-surface);
  border-left: 3px solid var(--lab-accent); font-size: .86rem; line-height: 1.7; color: var(--lab-ink);
}
.guide-answer p { margin: 0; }
.guide-answer :deep(ul) { margin: 4px 0; padding-left: 18px; }
.guide-deep {
  margin-top: 10px; border: none; background: none; padding: 0; color: var(--lab-accent);
  font: inherit; font-size: .8rem; font-weight: 700; cursor: pointer;
}
.guide-deep:hover { text-decoration: underline; }
.guide-state { margin: 11px 0 0; font-size: .72rem; color: var(--lab-muted); opacity: .85; }
.guide-fade-enter-active, .guide-fade-leave-active { transition: opacity .2s, transform .2s; }
.guide-fade-enter-from, .guide-fade-leave-to { opacity: 0; transform: translateY(-4px); }
</style>

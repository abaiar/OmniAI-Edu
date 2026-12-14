<script setup>
// 统一动画控制条：开始/暂停/继续、重置、单步、倍速、进度拖动
const props = defineProps({
  progress: { type: Number, required: true },
  playing: { type: Boolean, required: true },
  speed: { type: Number, required: true },
  stageLabel: { type: String, default: '' },
  stages: { type: Array, default: () => [] }
})
const emit = defineEmits(['toggle', 'reset', 'step', 'seek', 'speed'])

const fmt = value => `${Math.round(value * 100)}%`
</script>

<template>
  <div class="anim-bar" role="group" aria-label="动画控制">
    <div class="anim-buttons">
      <button class="anim-btn primary" :aria-label="playing ? '暂停' : (progress >= 1 ? '重新开始' : '播放')" @click="emit('toggle')">
        <svg v-if="!playing" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>
        <span>{{ playing ? '暂停' : (progress >= 1 ? '重播' : (progress > 0 ? '继续' : '开始')) }}</span>
      </button>
      <button class="anim-btn" aria-label="单步执行" @click="emit('step')" title="单步执行">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 5v14l9-7zM17 5h2v14h-2z"/></svg>
        <span>单步</span>
      </button>
      <button class="anim-btn" aria-label="重置动画" @click="emit('reset')" title="重置">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
        <span>重置</span>
      </button>
    </div>

    <div class="anim-progress">
      <div class="anim-meta">
        <span class="anim-stage">{{ stageLabel || '动画进度' }}</span>
        <span class="anim-percent">{{ fmt(progress) }}</span>
      </div>
      <input
        type="range" min="0" max="1" step="0.001" :value="progress"
        aria-label="动画进度" @input="emit('seek', $event.target.value)"
      >
      <div v-if="stages.length" class="anim-stages">
        <span v-for="(label, i) in stages" :key="i" :class="{ reached: progress >= i / Math.max(1, stages.length - 1) }">{{ label }}</span>
      </div>
    </div>

    <label class="anim-speed">
      <span>速度</span>
      <select :value="speed" aria-label="播放速度" @change="emit('speed', $event.target.value)">
        <option :value="0.5">0.5×</option>
        <option :value="1">1×</option>
        <option :value="2">2×</option>
        <option :value="4">4×</option>
      </select>
    </label>
  </div>
</template>

<style scoped>
.anim-bar {
  display: flex; align-items: center; flex-wrap: wrap; gap: 14px 22px;
  padding: 13px 16px; border: 1px solid var(--lab-line); border-radius: 13px;
  background: var(--lab-surface); box-shadow: 0 4px 16px #24347c0a;
}
.anim-buttons { display: flex; gap: 7px; }
.anim-btn {
  display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 5px 12px;
  border: 1px solid var(--lab-line); border-radius: 9px; background: var(--lab-surface);
  color: var(--lab-ink); font: inherit; font-size: .84rem; font-weight: 600; cursor: pointer;
  transition: border-color .18s, background .18s, transform .12s;
}
.anim-btn:hover { border-color: var(--lab-accent); transform: translateY(-1px); }
.anim-btn.primary { background: var(--lab-accent); border-color: var(--lab-accent); color: #fff; }
.anim-btn.primary svg { flex: none; }
.anim-progress { flex: 1 1 260px; min-width: 200px; }
.anim-meta { display: flex; justify-content: space-between; font-size: .8rem; margin-bottom: 5px; }
.anim-stage { color: var(--lab-accent); font-weight: 700; }
.anim-percent { color: var(--lab-muted); font-variant-numeric: tabular-nums; }
.anim-progress input[type='range'] { width: 100%; margin: 0; accent-color: var(--lab-accent); }
.anim-stages { display: flex; justify-content: space-between; margin-top: 5px; font-size: .68rem; color: var(--lab-muted); }
.anim-stages span { transition: color .2s; }
.anim-stages span.reached { color: var(--lab-accent); font-weight: 700; }
.anim-speed { display: inline-flex; align-items: center; gap: 7px; font-size: .82rem; color: var(--lab-muted); }
.anim-speed select {
  border: 1px solid var(--lab-line); border-radius: 8px; padding: 6px 8px;
  background: var(--lab-surface); color: var(--lab-ink); font: inherit; font-size: .82rem;
}
@media (max-width: 560px) { .anim-bar { gap: 12px; } .anim-progress { flex-basis: 100%; } }
</style>

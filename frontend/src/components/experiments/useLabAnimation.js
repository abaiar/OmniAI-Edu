import { ref, watch, onUnmounted } from 'vue'

// 统一的实验动画时间轴：支持开始/暂停/继续/重置/单步/速度/进度控制。
// 每个实验把动画进度 progress(0~1) 映射到自己的可视化状态。
export function useLabAnimation({ steps = 60, initialProgress = 0, onTick } = {}) {
  const progress = ref(initialProgress)
  const playing = ref(false)
  const speed = ref(1)          // 播放倍速
  const totalSteps = Math.max(1, steps)
  let raf = 0
  let last = 0

  const clamp = value => Math.max(0, Math.min(1, value))

  function tick(now) {
    if (!playing.value) return
    if (!last) last = now
    const delta = Math.min(64, now - last)      // 限幅，避免切换标签后跳变
    last = now
    const next = progress.value + (delta / 1000) * 0.22 * speed.value
    progress.value = next >= 1 ? 1 : clamp(next)
    if (typeof onTick === 'function') onTick(progress.value)
    if (progress.value >= 1) {
      playing.value = false
      raf = 0
      return
    }
    raf = requestAnimationFrame(tick)
  }

  function play() {
    if (playing.value || progress.value >= 1) return
    playing.value = true
    last = 0
    raf = requestAnimationFrame(tick)
  }

  function pause() {
    playing.value = false
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    last = 0
  }

  function toggle() {
    playing.value ? pause() : play()
  }

  function reset() {
    pause()
    progress.value = initialProgress
    if (typeof onTick === 'function') onTick(progress.value)
  }

  function step(delta = 1 / totalSteps) {
    pause()
    progress.value = clamp(progress.value + delta)
    if (typeof onTick === 'function') onTick(progress.value)
  }

  function seek(value) {
    pause()
    progress.value = clamp(Number(value) || 0)
    if (typeof onTick === 'function') onTick(progress.value)
  }

  function setSpeed(value) {
    speed.value = Math.max(0.25, Math.min(4, Number(value) || 1))
  }

  watch(progress, value => {
    if (typeof onTick === 'function') onTick(value)
  })

  onUnmounted(() => { if (raf) cancelAnimationFrame(raf) })

  return { progress, playing, speed, totalSteps, play, pause, toggle, reset, step, seek, setSpeed }
}

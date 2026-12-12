<script setup>
import { computed, onMounted, ref, watchPostEffect } from 'vue'
import streetScene from '../../../static/img/background(1).jpg'
import { estimateTransform, transformPoint, warpImage } from './registration'

const WIDTH = 560
const HEIGHT = 336
const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1]
const boundary = [[0, 0], [1, 0], [1, 1], [0, 1]]
const references = [[.1, .16], [.89, .16], [.88, .86], [.11, .84]]
const shifts = [[.18, .08], [-.14, .2], [-.05, -.07], [.05, -.14]]
const colors = ['#82ead8', '#ffc769', '#e1a4ff', '#a5cbff']
const steps = [
  { id: 'raw', label: '未配准' },
  { id: 'affine', label: '三点仿射' },
  { id: 'projective', label: '四点单应性' }
]

const strength = ref(68)
const stage = ref('raw')
const overlay = ref(35)
const referenceCanvas = ref()
const displacedCanvas = ref()
const alignedCanvas = ref()
const ready = ref(false)
const loadFailed = ref(false)
let original
let displaced
let aligned
let previousStrength

const warp = computed(() => {
  const corners = boundary.map(([x, y], index) => [
    x + shifts[index][0] * strength.value / 100,
    y + shifts[index][1] * strength.value / 100
  ])
  const forward = estimateTransform(boundary, corners)
  return {
    inverse: estimateTransform(corners, boundary),
    points: references.map(point => transformPoint(forward, point))
  }
})

const registration = computed(() => {
  if (stage.value === 'raw') return identity
  return estimateTransform(references, warp.value.points, stage.value === 'affine')
})

const error = computed(() => {
  const squared = references.reduce((sum, point, index) => {
    const [x, y] = transformPoint(registration.value, point)
    const [u, v] = warp.value.points[index]
    return sum + ((x - u) * (WIDTH - 1)) ** 2 + ((y - v) * (HEIGHT - 1)) ** 2
  }, 0)
  return Math.sqrt(squared / references.length).toFixed(1)
})

const observation = computed(() => {
  if (strength.value === 0) return '当前没有透视形变。调大透视幅度，再切换配准方法比较。'
  if (stage.value === 'raw') return '叠加图中出现重影。切换到三点仿射，观察第四个标记附近有没有对齐。'
  if (stage.value === 'affine') return '三个控制点对齐了，第四个仍可能偏离。建筑边缘的透视变化需要额外约束。'
  return '四组对应点确定了透视变换。试着调大透视幅度，再比较三点仿射和四点单应性。'
})

function drawMarkers(ctx, points) {
  ctx.font = 'bold 12px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  points.forEach(([x, y], index) => {
    ctx.beginPath()
    ctx.arc(x * WIDTH, y * HEIGHT, 10, 0, 2 * Math.PI)
    ctx.fillStyle = colors[index]
    ctx.fill()
    ctx.fillStyle = '#111e36'
    ctx.fillText(String(index + 1), x * WIDTH, y * HEIGHT + 1)
  })
}

onMounted(() => {
  const photo = new Image()
  photo.onload = () => {
    const ctx = referenceCanvas.value?.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.drawImage(photo, 0, 0, WIDTH, HEIGHT)
    original = ctx.getImageData(0, 0, WIDTH, HEIGHT)
    displaced = ctx.createImageData(WIDTH, HEIGHT)
    aligned = ctx.createImageData(WIDTH, HEIGHT)
    drawMarkers(ctx, references)
    ready.value = true
  }
  photo.onerror = () => { loadFailed.value = true }
  photo.src = streetScene
})

watchPostEffect(() => {
  if (!ready.value) return
  if (previousStrength !== strength.value) {
    warpImage(original, displaced, warp.value.inverse)
    const ctx = displacedCanvas.value.getContext('2d')
    ctx.putImageData(displaced, 0, 0)
    drawMarkers(ctx, warp.value.points)
    previousStrength = strength.value
  }
  warpImage(displaced, aligned, registration.value)
  const mix = overlay.value / 100
  for (let index = 0; index < aligned.data.length; index += 4) {
    for (let channel = 0; channel < 3; channel++) {
      const offset = index + channel
      aligned.data[offset] = aligned.data[offset] * (1 - mix) + original.data[offset] * mix
    }
  }
  const ctx = alignedCanvas.value.getContext('2d')
  ctx.putImageData(aligned, 0, 0)
  drawMarkers(ctx, references)
})
</script>

<template>
  <div class="lab-controls">
    <div class="lab-control">
      <label for="lab-perspective">透视幅度 <output>{{ strength }}%</output></label>
      <input id="lab-perspective" v-model.number="strength" type="range" min="0" max="100">
    </div>
    <div>
      <div class="control-label">配准方法</div>
      <div class="lab-options" role="group" aria-label="配准方法">
        <button v-for="step in steps" :key="step.id" :aria-pressed="stage === step.id" @click="stage = step.id">
          {{ step.label }}
        </button>
      </div>
    </div>
    <div class="lab-control">
      <label for="lab-blend">参考图叠加 <output>{{ overlay }}%</output></label>
      <input id="lab-blend" v-model.number="overlay" type="range" min="0" max="100">
    </div>
  </div>
  <div v-if="loadFailed" class="lab-loading" role="alert">示例图加载失败，请刷新页面。</div>
  <p v-else-if="!ready" class="lab-loading" role="status">正在加载示例图</p>
  <div v-show="!loadFailed" class="lab-visuals">
    <figure class="lab-screen">
      <figcaption>参考图 <span>四个控制点</span></figcaption>
      <canvas ref="referenceCanvas" :width="WIDTH" :height="HEIGHT" role="img" aria-label="带四个控制点的参考图"></canvas>
    </figure>
    <figure class="lab-screen">
      <figcaption>待配准图 <span>模拟视角变化</span></figcaption>
      <canvas ref="displacedCanvas" :width="WIDTH" :height="HEIGHT" role="img" aria-label="透视变换后待对齐的图像"></canvas>
    </figure>
    <figure class="lab-screen">
      <figcaption>对照结果 <span>{{ steps.find(step => step.id === stage).label }}</span></figcaption>
      <canvas ref="alignedCanvas" :width="WIDTH" :height="HEIGHT" role="img" aria-label="当前配准结果与参考图叠加"></canvas>
    </figure>
  </div>
  <div v-if="ready" class="lab-summary">
    <div class="lab-metric"><span>控制点均方根误差</span><strong>{{ error }} px</strong></div>
    <p>{{ observation }}</p>
  </div>
</template>

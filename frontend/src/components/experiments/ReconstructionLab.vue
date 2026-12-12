<script setup>
import { computed, onMounted, ref, shallowRef, watchPostEffect } from 'vue'
import { captureAngles, captureFrame, frameHeight, frameWidth, makeCamera, mergeFrame, project } from './reconstruction'

const frameCount = ref(1)
const splatLayers = [[1, .20], [.63, .45], [.32, .7]]
const angle = ref(28)
const elevation = ref(22)
const display = ref('points')
const colorView = ref()
const depthView = ref()
const sceneView = ref()
const frames = shallowRef([])
const models = shallowRef([])
const complete = computed(() => frames.value.length === captureAngles.length)
const points = computed(() => models.value[frameCount.value - 1] ?? [])
const format = new Intl.NumberFormat('zh-CN')
let drag

onMounted(() => {
  const captures = captureAngles.map(captureFrame)
  let merged = new Map()
  models.value = captures.map(frame => {
    merged = mergeFrame(merged, frame)
    return [...merged.values()]
  })
  frames.value = captures
})

function drawFrame(canvas, frame, showDepth) {
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#111e36'
  ctx.fillRect(0, 0, frameWidth, frameHeight)
  for (const { u, v, depth, color } of frame.pixels) {
    let rgb = color
    if (showDepth) {
      const ratio = Math.max(0, Math.min(1, (depth - 3.55) / 3))
      rgb = [Math.round(255 - 167 * ratio), Math.round(193 - 58 * ratio), Math.round(89 + 158 * ratio)]
    }
    ctx.fillStyle = `rgb(${rgb.join(',')})`
    ctx.fillRect(u, v, 1, 1)
  }
}

function drawScene(canvas, points, viewer, mode) {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const focal = height * 1.26
  const toScreen = point => project(viewer, point, width, height, focal)
  ctx.fillStyle = '#111e36'
  ctx.fillRect(0, 0, width, height)
  ctx.strokeStyle = '#314460'
  ctx.lineWidth = 1
  for (let i = -4; i <= 4; i++) {
    const grid = i * .55
    const [x0, y0] = toScreen([grid, -.18, -2.2])
    const [x1, y1] = toScreen([grid, -.18, 2.2])
    const [x2, y2] = toScreen([-2.2, -.18, grid])
    const [x3, y3] = toScreen([2.2, -.18, grid])
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.moveTo(x2, y2)
    ctx.lineTo(x3, y3)
    ctx.stroke()
  }
  // Draw back to front so progressively added surface samples occlude correctly.
  const projected = points.map(point => ({ point, screen: toScreen(point.position) }))
  projected.sort((a, b) => b.screen[2] - a.screen[2])
  for (const { point, screen: [x, y, depth] } of projected) {
    ctx.fillStyle = point.color
    if (mode === 'points') {
      const radius = Math.max(1.2, 9 / depth)
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, 2 * Math.PI)
      ctx.fill()
      continue
    }
    const tangent = [...point.position]
    tangent[(point.face + 1) % 3] += .055
    const [nextX, nextY] = toScreen(tangent)
    const orientation = Math.atan2(nextY - y, nextX - x)
    const major = 17 / depth
    const facing = Math.abs(viewer.forward[point.face])
    const minor = major * (.32 + .68 * facing)
    for (const [scale, alpha] of splatLayers) {
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.ellipse(x, y, major * scale, minor * scale, orientation, 0, 2 * Math.PI)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
}

watchPostEffect(() => {
  const frame = frames.value[frameCount.value - 1]
  if (!frame) return
  drawFrame(colorView.value, frame, false)
  drawFrame(depthView.value, frame, true)
})

watchPostEffect(() => {
  if (!complete.value) return
  drawScene(sceneView.value, points.value, makeCamera(angle.value, elevation.value, 5.6), display.value)
})

function beginDrag(event) {
  if (drag || event.button !== 0) return
  drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY }
  event.currentTarget.setPointerCapture(event.pointerId)
}

function updateDrag(event) {
  if (drag?.pointer !== event.pointerId) return
  const rotation = Math.round(angle.value - (event.clientX - drag.x) * .55)
  angle.value = ((rotation % 360) + 360) % 360
  elevation.value = Math.round(Math.max(7, Math.min(70, elevation.value + (event.clientY - drag.y) * .35)))
  drag.x = event.clientX
  drag.y = event.clientY
}

function endDrag(event) {
  if (drag?.pointer === event.pointerId) drag = undefined
}

function resetView() {
  angle.value = 28
  elevation.value = 22
}
</script>

<template>
  <div class="lab-controls">
    <div class="lab-control">
      <label for="capture-count">合并帧数 <output>{{ frameCount }} / {{ captureAngles.length }}</output></label>
      <input id="capture-count" v-model.number="frameCount" type="range" min="1" :max="captureAngles.length">
    </div>
    <div class="lab-control">
      <label for="camera-angle">观察角度 <output>{{ angle }}°</output></label>
      <input id="camera-angle" v-model.number="angle" type="range" min="0" max="359">
    </div>
    <div>
      <div class="control-label">重建显示</div>
      <div class="lab-options" role="group" aria-label="重建显示">
        <button :aria-pressed="display === 'points'" @click="display = 'points'">点云</button>
        <button :aria-pressed="display === 'splats'" @click="display = 'splats'">高斯椭圆</button>
      </div>
    </div>
    <button class="lab-reset" @click="resetView">重置视角</button>
  </div>
  <p v-if="!complete" class="lab-loading" role="status">正在生成模拟 RGB-D 帧</p>
  <div class="reconstruction-visuals">
    <div class="input-frames">
      <figure class="lab-screen">
        <figcaption>彩色图 <span>第 {{ frameCount }} 帧</span></figcaption>
        <canvas ref="colorView" :width="frameWidth" :height="frameHeight" role="img" aria-label="当前帧的模拟彩色图"></canvas>
      </figure>
      <figure class="lab-screen">
        <figcaption>深度图 <span>暖色较近 · 冷色较远</span></figcaption>
        <canvas ref="depthView" :width="frameWidth" :height="frameHeight" role="img" aria-label="当前帧的模拟深度图"></canvas>
      </figure>
    </div>
    <figure class="lab-screen reconstruction-view">
      <figcaption>三维重建 <span>拖动旋转场景</span></figcaption>
      <canvas ref="sceneView" width="860" height="540" role="img" aria-label="合并当前帧后的积木三维场景"
        @pointerdown="beginDrag" @pointermove="updateDrag" @pointerup="endDrag"
        @pointercancel="endDrag" @lostpointercapture="endDrag"></canvas>
    </figure>
  </div>
  <div class="lab-summary">
    <div class="lab-metric"><span>已合并帧数</span><strong>{{ frameCount }} 帧</strong></div>
    <div class="lab-metric"><span>合并后的点数</span><strong>{{ format.format(points.length) }}</strong></div>
    <p>先转到场景背面，再增加帧数，观察遮挡面如何补齐。相机位姿来自预设路径，深度像素用反投影还原成三维点。</p>
  </div>
</template>

<style scoped>
.reconstruction-visuals { display: grid; grid-template-columns: minmax(180px, .33fr) minmax(0, 1fr); gap: 12px; align-items: start; }
.input-frames { display: grid; gap: 12px; }
.input-frames canvas { max-height: 225px; object-fit: contain; }
.reconstruction-view canvas { cursor: grab; touch-action: none; }
.reconstruction-view canvas:active { cursor: grabbing; }
@media (max-width: 660px) {
  .reconstruction-visuals { grid-template-columns: 1fr; }
  .input-frames { grid-template-columns: 1fr 1fr; gap: 8px; }
}
</style>

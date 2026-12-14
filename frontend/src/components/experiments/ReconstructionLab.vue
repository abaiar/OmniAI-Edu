<script setup>
import { computed, inject, ref, shallowRef, watch, watchPostEffect } from 'vue'
import { useLabAnimation } from './useLabAnimation'
import AnimationControls from './AnimationControls.vue'
import { captureAngles, captureFrame, coverageOf, coveragePercent, frameHeight, frameWidth, makeCamera, mergeFrame, project, SCENES } from './reconstruction'

const updateLabState = inject('updateLabState', () => {})

const sceneKey = ref('classroom')
const angle = ref(28)
const elevation = ref(22)
const zoom = ref(5.6)
const display = ref('points')
const showMode = ref('reconstruction')

const colorView = ref()
const depthView = ref()
const sceneView = ref()
const frames = shallowRef([])
const models = shallowRef([])
const pointer = ref(0)
const format = new Intl.NumberFormat('zh-CN')
let drag

const currentFrameCount = computed(() => Math.max(1, Math.round(pointer.value * (captureAngles.length - 1)) + 1))
const complete = computed(() => frames.value.length === captureAngles.length)
const points = computed(() => models.value[currentFrameCount.value - 1] ?? new Map())
const fullBins = computed(() => complete.value ? coverageOf(models.value[models.value.length - 1], sceneKey.value) : 0)
const coverage = computed(() => complete.value ? coveragePercent(coverageOf(points.value, sceneKey.value), fullBins.value) : 0)

const anim = useLabAnimation({ steps: 120 })
const progress = anim.progress
watch(progress, value => { pointer.value = value })

function rebuild() {
  const captures = captureAngles.map(a => captureFrame(a, sceneKey.value))
  let merged = new Map()
  models.value = captures.map(frame => {
    merged = mergeFrame(merged, frame)
    return new Map(merged)
  })
  frames.value = captures
}
rebuild()

watch(sceneKey, () => { anim.reset(); rebuild() })

function drawFrame(canvas, frame, showDepth) {
  if (!canvas || !frame) return
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#111e36'
  ctx.fillRect(0, 0, frameWidth, frameHeight)
  for (const { u, v, depth, color } of frame.pixels) {
    let rgb = color
    if (showDepth) {
      const ratio = Math.max(0, Math.min(1, (depth - 3.4) / 4.2))
      rgb = [Math.round(255 - 167 * ratio), Math.round(193 - 58 * ratio), Math.round(89 + 158 * ratio)]
    }
    ctx.fillStyle = `rgb(${rgb.join(',')})`
    ctx.fillRect(u, v, 1, 1)
  }
}

function drawScene(canvas, map, viewer, mode) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const focal = height * 1.24
  const toScreen = point => project(viewer, point, width, height, focal)
  ctx.fillStyle = '#111e36'
  ctx.fillRect(0, 0, width, height)
  // 地面网格
  ctx.strokeStyle = '#314460'
  ctx.lineWidth = 1
  for (let i = -4; i <= 4; i++) {
    const grid = i * .55
    const [x0, y0] = toScreen([grid, -.12, -2.4])
    const [x1, y1] = toScreen([grid, -.12, 2.4])
    const [x2, y2] = toScreen([-2.4, -.12, grid])
    const [x3, y3] = toScreen([2.4, -.12, grid])
    ctx.beginPath()
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1)
    ctx.moveTo(x2, y2); ctx.lineTo(x3, y3)
    ctx.stroke()
  }
  const list = [...map.values()].map(point => ({ point, screen: toScreen(point.position) }))
  list.sort((a, b) => b.screen[2] - a.screen[2])
  for (const { point, screen: [x, y, depth] } of list) {
    if (depth <= 0.05) continue
    ctx.fillStyle = point.color
    if (mode === 'points') {
      ctx.beginPath()
      ctx.arc(x, y, Math.max(1.2, 9 / depth), 0, 2 * Math.PI)
      ctx.fill()
    } else {
      const tangent = [...point.position]
      tangent[(point.face + 1) % 3] += .05
      const [nextX, nextY] = toScreen(tangent)
      const orientation = Math.atan2(nextY - y, nextX - x)
      const major = 17 / depth
      const facing = Math.abs(viewer.forward[point.face])
      const minor = major * (.32 + .68 * facing)
      for (const [scale, alpha] of [[1, .2], [.63, .45], [.32, .7]]) {
        ctx.globalAlpha = alpha
        ctx.beginPath()
        ctx.ellipse(x, y, major * scale, minor * scale, orientation, 0, 2 * Math.PI)
        ctx.fill()
      }
    }
  }
  ctx.globalAlpha = 1
}

function drawCameraPath(canvas, viewer) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const focal = height * 1.24
  const scene = SCENES[sceneKey.value]
  ctx.strokeStyle = '#ffd166'
  ctx.lineWidth = 1.5
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  captureAngles.forEach((a, index) => {
    const cam = makeCamera(a, 20, scene.radius, scene.target)
    const [x, y] = project(cam, cam.position, width, height, focal)
    const viewerProj = project(viewer, cam.position, width, height, focal)
    const px = Number.isFinite(viewerProj[0]) ? viewerProj[0] : x
    const py = Number.isFinite(viewerProj[1]) ? viewerProj[1] : y
    index === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
  })
  ctx.stroke()
  ctx.setLineDash([])
  const cam = makeCamera(captureAngles[currentFrameCount.value - 1], 20, scene.radius, scene.target)
  const [cx, cy] = project(viewer, cam.position, width, height, focal)
  if (Number.isFinite(cx) && Number.isFinite(cy)) {
    ctx.beginPath()
    ctx.arc(cx, cy, 6, 0, 2 * Math.PI)
    ctx.fillStyle = '#ffd166'
    ctx.fill()
    ctx.strokeStyle = '#111e36'
    ctx.lineWidth = 2
    ctx.stroke()
  }
}

watchPostEffect(() => {
  const frame = frames.value[currentFrameCount.value - 1]
  if (!frame) return
  drawFrame(colorView.value, frame, false)
  drawFrame(depthView.value, frame, true)
})

watchPostEffect(() => {
  if (!complete.value) return
  const viewer = makeCamera(angle.value, elevation.value, zoom.value, SCENES[sceneKey.value].target)
  if (showMode.value === 'reconstruction') {
    drawScene(sceneView.value, points.value, viewer, display.value)
    drawCameraPath(sceneView.value, viewer)
  } else if (showMode.value === 'points') {
    drawScene(sceneView.value, points.value, viewer, 'points')
  } else {
    drawFrame(sceneView.value, frames.value[currentFrameCount.value - 1], false)
  }
  updateLabState({
    params: { scene: SCENES[sceneKey.value].label, frame: `${currentFrameCount.value} / ${captureAngles.length}`, angle: `${angle.value}°`, elevation: `${elevation.value}°` },
    metrics: { frames: currentFrameCount.value, points: format.format(points.value.size), coverage: coverage.value },
    analysis: currentFrameCount.value < 3
      ? '只有少数视角的图像，点云稀疏且场景背面缺失——单一视角无法看到被遮挡的表面。'
      : '随着相机沿轨迹运动，更多视角的深度图被反投影并融合，点云逐渐增多、遮挡面被补齐，覆盖度上升。'
  })
})

function beginDrag(event) {
  if (drag || event.button !== 0) return
  drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY }
  event.currentTarget.setPointerCapture(event.pointerId)
}
function updateDrag(event) {
  if (drag?.pointer !== event.pointerId) return
  angle.value = ((Math.round(angle.value - (event.clientX - drag.x) * .55) % 360) + 360) % 360
  elevation.value = Math.round(Math.max(5, Math.min(72, elevation.value + (event.clientY - drag.y) * .35)))
  drag.x = event.clientX
  drag.y = event.clientY
}
function endDrag(event) {
  if (drag?.pointer === event.pointerId) drag = undefined
}
function resetView() {
  angle.value = 28
  elevation.value = 22
  zoom.value = 5.6
}
</script>

<template>
  <div class="reconstruction-lab">
    <div class="lab-controls">
      <div>
        <div class="control-label">预设真实场景</div>
        <div class="lab-options" role="group" aria-label="选择场景">
          <button v-for="(item, key) in SCENES" :key="key" :aria-pressed="sceneKey === key" @click="sceneKey = key">{{ item.label }}</button>
        </div>
      </div>
      <div>
        <div class="control-label">展示模式</div>
        <div class="lab-options" role="group" aria-label="展示模式">
          <button :aria-pressed="showMode === 'image'" @click="showMode = 'image'">原始图像</button>
          <button :aria-pressed="showMode === 'points'" @click="showMode = 'points'">点云</button>
          <button :aria-pressed="showMode === 'reconstruction'" @click="showMode = 'reconstruction'">三维场景</button>
        </div>
      </div>
      <div>
        <div class="control-label">场景渲染</div>
        <div class="lab-options" role="group" aria-label="场景渲染方式">
          <button :aria-pressed="display === 'points'" @click="display = 'points'">离散点</button>
          <button :aria-pressed="display === 'splats'" @click="display = 'splats'">2D 高斯</button>
        </div>
      </div>
      <button class="lab-reset" @click="resetView">重置视角</button>
    </div>

    <AnimationControls
      :progress="anim.progress.value" :playing="anim.playing.value" :speed="anim.speed.value"
      :stage-label="`相机轨迹 · 第 ${currentFrameCount} / ${captureAngles.length} 帧`"
      :stages="['起始帧', '运动中', '完成建图']"
      @toggle="anim.toggle" @reset="anim.reset" @step="anim.step(1 / (captureAngles.length - 1))" @seek="anim.seek" @speed="anim.setSpeed"
    />

    <p v-if="!complete" class="lab-loading" role="status">正在生成模拟 RGB-D 帧…</p>
    <div class="reconstruction-visuals">
      <div class="input-frames">
        <figure class="lab-screen">
          <figcaption>彩色图 RGB <span>第 {{ currentFrameCount }} 帧</span></figcaption>
          <canvas ref="colorView" :width="frameWidth" :height="frameHeight" role="img" aria-label="当前帧的模拟彩色图"></canvas>
        </figure>
        <figure class="lab-screen">
          <figcaption>深度图 <span>暖色较近 · 冷色较远</span></figcaption>
          <canvas ref="depthView" :width="frameWidth" :height="frameHeight" role="img" aria-label="当前帧的模拟深度图"></canvas>
        </figure>
      </div>
      <figure class="lab-screen reconstruction-view">
        <figcaption>
          {{ showMode === 'image' ? '当前关键帧' : '三维重建场景' }}
          <span>拖动旋转 · 黄色轨迹为相机路径</span>
        </figcaption>
        <canvas ref="sceneView" width="860" height="540" role="img" aria-label="逐帧融合后的三维场景，可拖动旋转"
          @pointerdown="beginDrag" @pointermove="updateDrag" @pointerup="endDrag"
          @pointercancel="endDrag" @lostpointercapture="endDrag"></canvas>
      </figure>
    </div>

    <div class="lab-controls view-controls">
      <div class="lab-control">
        <label for="rec-angle">观察角度 <output>{{ angle }}°</output></label>
        <input id="rec-angle" v-model.number="angle" type="range" min="0" max="359">
      </div>
      <div class="lab-control">
        <label for="rec-elev">俯仰角 <output>{{ elevation }}°</output></label>
        <input id="rec-elev" v-model.number="elevation" type="range" min="5" max="72">
      </div>
      <div class="lab-control">
        <label for="rec-zoom">观察距离 <output>{{ zoom.toFixed(1) }}</output></label>
        <input id="rec-zoom" v-model.number="zoom" type="range" min="3.5" max="9">
      </div>
    </div>

    <div class="lab-summary">
      <div class="lab-metric"><span>已合并帧数</span><strong>{{ currentFrameCount }} 帧</strong></div>
      <div class="lab-metric"><span>三维点数</span><strong>{{ format.format(points.size) }}</strong></div>
      <div class="lab-metric"><span>场景覆盖度</span><strong>{{ coverage }}%</strong></div>
      <p>每一帧的 RGB 图像提供颜色，深度图提供"每个像素离相机多远"；用相机内参把像素反投影成三维点，再把多帧点云融合起来，就完成了从二维图像到三维空间的转换。</p>
    </div>
  </div>
</template>

<style scoped>
.reconstruction-visuals { display: grid; grid-template-columns: minmax(190px, .34fr) minmax(0, 1fr); gap: 12px; align-items: start; margin-top: 2px; }
.input-frames { display: grid; gap: 12px; }
.input-frames canvas { max-height: 232px; object-fit: contain; }
.reconstruction-view canvas { cursor: grab; touch-action: none; width: 100%; height: auto; }
.reconstruction-view canvas:active { cursor: grabbing; }
.view-controls { margin-top: 12px; }
@media (max-width: 700px) {
  .reconstruction-visuals { grid-template-columns: 1fr; }
  .input-frames { grid-template-columns: 1fr 1fr; gap: 8px; }
}
</style>

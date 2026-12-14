<script setup>
import { computed, inject, onMounted, ref, shallowRef, watch } from 'vue'
import { useLabAnimation } from './useLabAnimation'
import AnimationControls from './AnimationControls.vue'
import streetScene from '../../../static/img/background(1).jpg'
import classroomScene from '../../../static/img/classroom-formulas.jpg'
import campusScene from '../../../static/img/background.jpg'
import {
  blendMatrices, cornersFromParams, estimateTransform, harrisCorners, identityMatrix,
  invertMatrix, meanCornerError, overlapSimilarity, transformPoint, warpImage
} from './registration'

const WIDTH = 560
const HEIGHT = 336
const boundary = [[0, 0], [1, 0], [1, 1], [0, 1]]
const matchColors = ['#82ead8', '#ffc769', '#e1a4ff', '#a5cbff', '#8ce99a', '#ffa8a8']

const updateLabState = inject('updateLabState', () => {})

const presets = [
  { id: 'street', label: '街景', src: streetScene },
  { id: 'classroom', label: '教室', src: classroomScene },
  { id: 'campus', label: '校园', src: campusScene }
]
const presetId = ref('street')
const customName = ref('')

const rotation = ref(14)
const translateX = ref(9)
const translateY = ref(-5)
const scale = ref(108)
const perspectiveX = ref(12)
const perspectiveY = ref(6)

const blend = ref(30)
const compareMode = ref('overlay')   // overlay | slider | result
const sliderPos = ref(50)
const showMatches = ref(true)
const featureCount = ref(0)

const referenceCanvas = ref()
const displacedCanvas = ref()
const alignedCanvas = ref()

const original = shallowRef(null)
const corners = shallowRef([])
const displacedData = shallowRef(null)
const ready = ref(false)
const loadFailed = ref(false)
let dragging = false

// 真实空间变换：由用户参数得到角点，再用 DLT 求单应性矩阵
const transform = computed(() => {
  const params = {
    rotation: rotation.value, translateX: translateX.value, translateY: translateY.value,
    scale: scale.value, perspectiveX: perspectiveX.value, perspectiveY: perspectiveY.value
  }
  const moved = cornersFromParams(params)
  return {
    forward: estimateTransform(boundary, moved),
    inverse: estimateTransform(moved, boundary),
    moved
  }
})

// 三个配准阶段：粗（仅平移）→ 中（仿射）→ 细（完整单应性），对应专利 32→64→128 由粗到细思想
const stages = computed(() => {
  const moved = transform.value.moved
  const center = point => [point[0] - 0.5, point[1] - 0.5]
  const translation = estimateTransform(boundary, moved.map(p => [0.5 + (p[0] - moved[0][0]), 0.5 + (p[1] - moved[0][1])]))
  const affine = estimateTransform(boundary.slice(0, 3), moved.slice(0, 3), true)
  const full = transform.value.forward
  return [translation, affine, full]
})

const anim = useLabAnimation({
  steps: 90,
  onTick: () => renderAligned()
})
const animProgress = anim.progress

const stageLabel = computed(() => {
  const p = animProgress.value
  if (p < 0.02) return '未配准'
  if (p < 0.34) return '阶段① 粗估计 · 平移'
  if (p < 0.68) return '阶段② 中尺度 · 仿射'
  if (p < 1) return '阶段③ 精细化 · 单应性'
  return '配准完成'
})

// 当前阶段矩阵：在相邻阶段之间平滑插值
const currentMatrix = computed(() => {
  const p = animProgress.value
  const list = stages.value
  if (p <= 0) return identityMatrix()
  if (p >= 1) return list[2]
  if (p < 0.34) return blendMatrices(identityMatrix(), list[0], p / 0.34)
  if (p < 0.68) return blendMatrices(list[0], list[1], (p - 0.34) / 0.34)
  return blendMatrices(list[1], list[2], (p - 0.68) / 0.32)
})

function loadImage(src, name) {
  loadFailed.value = false
  ready.value = false
  const photo = new Image()
  photo.onload = () => {
    const ctx = referenceCanvas.value?.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    ctx.drawImage(photo, 0, 0, WIDTH, HEIGHT)
    const image = ctx.getImageData(0, 0, WIDTH, HEIGHT)
    original.value = image
    corners.value = harrisCorners(image, 22)
    featureCount.value = corners.value.length
    displacedData.value = ctx.createImageData(WIDTH, HEIGHT)
    customName.value = name || ''
    ready.value = true
    renderAll()
  }
  photo.onerror = () => { loadFailed.value = true }
  photo.src = src
}

function onUpload(event) {
  const file = event.target.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    presetId.value = 'custom'
    loadImage(reader.result, file.name)
  }
  reader.readAsDataURL(file)
}

function selectPreset(id) {
  presetId.value = id
  const preset = presets.find(p => p.id === id)
  if (preset) loadImage(preset.src, '')
}

function drawPoints(ctx, points, color, labels = false) {
  points.forEach(([x, y], index) => {
    ctx.beginPath()
    ctx.arc(x * WIDTH, y * HEIGHT, 8, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = 1.4
    ctx.strokeStyle = '#0d1730'
    ctx.stroke()
    if (labels && index < 9) {
      ctx.fillStyle = '#0d1730'
      ctx.font = 'bold 10px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(index + 1), x * WIDTH, y * HEIGHT + 0.5)
    }
  })
}

function renderDisplaced() {
  if (!ready.value || !original.value) return
  const ctx = displacedCanvas.value?.getContext('2d')
  if (!ctx) return
  warpImage(original.value, displacedData.value, transform.value.inverse)
  ctx.putImageData(displacedData.value, 0, 0)
  if (showMatches.value) {
    const movedPoints = corners.value.map(p => transformPoint(transform.value.forward, p))
    corners.value.forEach((refPoint, index) => {
      const moved = movedPoints[index]
      ctx.beginPath()
      ctx.moveTo(refPoint[0] * WIDTH, refPoint[1] * HEIGHT)
      ctx.lineTo(moved[0] * WIDTH, moved[1] * HEIGHT)
      ctx.strokeStyle = matchColors[index % matchColors.length]
      ctx.globalAlpha = 0.75
      ctx.lineWidth = 1.3
      ctx.stroke()
      ctx.globalAlpha = 1
    })
    drawPoints(ctx, movedPoints, '#ffffff')
  }
}

function renderReference() {
  if (!ready.value || !original.value) return
  const ctx = referenceCanvas.value?.getContext('2d')
  if (!ctx) return
  ctx.putImageData(original.value, 0, 0)
  if (showMatches.value) drawPoints(ctx, corners.value, '#c8f7ee', true)
}

// 待配准图中的特征点位置
const movedFeatures = computed(() => corners.value.map(p => transformPoint(transform.value.forward, p)))
// 配准后特征点应回到参考图位置：用当前矩阵的逆把待配准图坐标映射回参考图坐标
const alignedFeatures = computed(() => {
  const inverse = invertMatrix(currentMatrix.value)
  return movedFeatures.value.map(p => transformPoint(inverse, p))
})

function syncState() {
  if (!ready.value) return
  const err = meanCornerError(alignedFeatures.value, corners.value, WIDTH, HEIGHT)
  const similarity = overlapSimilarity(original.value, displacedData.value, currentMatrix.value)
  updateLabState({
    params: { rotation: `${rotation.value}°`, translateX: `${translateX.value}%`, translateY: `${translateY.value}%`, scale: `${scale.value}%`, perspectiveX: `${perspectiveX.value}%`, stage: stageLabel.value },
    metrics: { cornerError: err.toFixed(1), overlap: similarity.toFixed(1), matches: corners.value.length },
    analysis: animProgress.value < 0.34
      ? '当前只修正了整体平移，图像仍有明显重影。继续播放观察仿射与单应性阶段如何逐步消除偏差。'
      : animProgress.value < 0.68
        ? '仿射阶段已对齐旋转和缩放，但透视造成的近大远小还未消除，画面边角仍有错位。'
        : '完整单应性矩阵同时处理旋转、平移、缩放和透视，匹配连线明显缩短，重叠相似度提升。'
  })
}

function renderAligned() {
  if (!ready.value || !original.value || !displacedData.value) return
  const ctx = alignedCanvas.value?.getContext('2d')
  if (!ctx) return
  const buffer = ctx.createImageData(WIDTH, HEIGHT)
  warpImage(displacedData.value, buffer, currentMatrix.value)
  const mix = blend.value / 100
  if (compareMode.value === 'overlay') {
    for (let i = 0; i < buffer.data.length; i += 4) {
      for (let ch = 0; ch < 3; ch++) {
        buffer.data[i + ch] = buffer.data[i + ch] * (1 - mix) + original.value.data[i + ch] * mix
      }
    }
  } else if (compareMode.value === 'slider') {
    const cut = Math.round(sliderPos.value / 100 * WIDTH)
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        if (x >= cut) continue
        const i = 4 * (y * WIDTH + x)
        for (let ch = 0; ch < 3; ch++) buffer.data[i + ch] = original.value.data[i + ch]
      }
    }
  }
  ctx.putImageData(buffer, 0, 0)
  if (compareMode.value === 'slider') {
    const cut = sliderPos.value / 100 * WIDTH
    ctx.beginPath()
    ctx.moveTo(cut, 0)
    ctx.lineTo(cut, HEIGHT)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2
    ctx.stroke()
  }
  if (showMatches.value) {
    movedFeatures.value.forEach((point, index) => {
      ctx.beginPath()
      ctx.moveTo(point[0] * WIDTH, point[1] * HEIGHT)
      ctx.lineTo(alignedFeatures.value[index][0] * WIDTH, alignedFeatures.value[index][1] * HEIGHT)
      ctx.strokeStyle = matchColors[index % matchColors.length]
      ctx.globalAlpha = 0.85
      ctx.lineWidth = 1.4
      ctx.stroke()
    })
    ctx.globalAlpha = 1
    drawPoints(ctx, alignedFeatures.value, '#ffe9a8')
  }
  syncState()
}

function renderAll() {
  renderReference()
  renderDisplaced()
  renderAligned()
}

onMounted(() => loadImage(streetScene, ''))
watch([rotation, translateX, translateY, scale, perspectiveX, perspectiveY, showMatches], () => {
  if (!ready.value) return
  renderDisplaced()
  renderAligned()
})
watch([blend, compareMode, sliderPos], () => renderAligned())

function onSliderMove(event) {
  const rect = event.currentTarget.getBoundingClientRect()
  sliderPos.value = Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100))
}
</script>

<template>
  <div class="registration-lab">
    <div class="lab-controls">
      <div>
        <div class="control-label">示例图像</div>
        <div class="lab-options" role="group" aria-label="选择示例图像">
          <button v-for="p in presets" :key="p.id" :aria-pressed="presetId === p.id" @click="selectPreset(p.id)">{{ p.label }}</button>
          <label class="lab-reset upload-btn">上传图片<input type="file" accept="image/*" @change="onUpload"></label>
        </div>
        <small v-if="customName" class="file-name">{{ customName }}</small>
      </div>
      <div class="lab-control">
        <label for="reg-rotation">旋转角度 <output>{{ rotation }}°</output></label>
        <input id="reg-rotation" v-model.number="rotation" type="range" min="-40" max="40">
      </div>
      <div class="lab-control">
        <label for="reg-scale">缩放比例 <output>{{ scale }}%</output></label>
        <input id="reg-scale" v-model.number="scale" type="range" min="80" max="125">
      </div>
      <div class="lab-control">
        <label for="reg-tx">水平平移 <output>{{ translateX }}%</output></label>
        <input id="reg-tx" v-model.number="translateX" type="range" min="-20" max="20">
      </div>
      <div class="lab-control">
        <label for="reg-ty">垂直平移 <output>{{ translateY }}%</output></label>
        <input id="reg-ty" v-model.number="translateY" type="range" min="-20" max="20">
      </div>
      <div class="lab-control">
        <label for="reg-px">水平透视 <output>{{ perspectiveX }}%</output></label>
        <input id="reg-px" v-model.number="perspectiveX" type="range" min="-25" max="25">
      </div>
      <div class="lab-control">
        <label for="reg-py">垂直透视 <output>{{ perspectiveY }}%</output></label>
        <input id="reg-py" v-model.number="perspectiveY" type="range" min="-25" max="25">
      </div>
      <button class="lab-reset" :aria-pressed="showMatches" @click="showMatches = !showMatches">
        {{ showMatches ? '隐藏特征点' : '显示特征点' }}
      </button>
    </div>

    <AnimationControls
      :progress="anim.progress.value" :playing="anim.playing.value" :speed="anim.speed.value"
      :stage-label="stageLabel" :stages="['未配准', '粗估计', '仿射', '单应性']"
      @toggle="anim.toggle" @reset="anim.reset" @step="anim.step(1 / 90)" @seek="anim.seek" @speed="anim.setSpeed"
    />

    <div v-if="loadFailed" class="lab-loading" role="alert">示例图加载失败，请刷新页面或上传本地图片。</div>
    <p v-else-if="!ready" class="lab-loading" role="status">正在检测图像特征点…</p>

    <div v-show="!loadFailed && ready" class="lab-visuals">
      <figure class="lab-screen">
        <figcaption>参考图 <span>Harris 角点 {{ featureCount }} 个</span></figcaption>
        <canvas ref="referenceCanvas" :width="WIDTH" :height="HEIGHT" role="img" aria-label="参考图像与检测到的特征点"></canvas>
      </figure>
      <figure class="lab-screen">
        <figcaption>待配准图 <span>施加空间变换</span></figcaption>
        <canvas ref="displacedCanvas" :width="WIDTH" :height="HEIGHT" role="img" aria-label="经过旋转平移缩放透视变换的图像及匹配连线"></canvas>
      </figure>
      <figure class="lab-screen">
        <figcaption>配准结果 <span>{{ stageLabel }}</span></figcaption>
        <canvas ref="alignedCanvas" :width="WIDTH" :height="HEIGHT" role="img" aria-label="由粗到细配准后的对齐结果"
          @pointerdown="event => { if (compareMode === 'slider') { dragging = true; onSliderMove(event) } }"
          @pointermove="event => { if (dragging && compareMode === 'slider') onSliderMove(event) }"
          @pointerup="dragging = false" @pointerleave="dragging = false"></canvas>
      </figure>
    </div>

    <div v-if="ready" class="lab-controls view-controls">
      <div>
        <div class="control-label">结果对比方式</div>
        <div class="lab-options" role="group" aria-label="对比方式">
          <button :aria-pressed="compareMode === 'overlay'" @click="compareMode = 'overlay'">透明度叠加</button>
          <button :aria-pressed="compareMode === 'slider'" @click="compareMode = 'slider'">滑块对比</button>
          <button :aria-pressed="compareMode === 'result'" @click="compareMode = 'result'">仅看配准结果</button>
        </div>
      </div>
      <div v-if="compareMode === 'overlay'" class="lab-control">
        <label for="reg-blend">参考图透明度 <output>{{ blend }}%</output></label>
        <input id="reg-blend" v-model.number="blend" type="range" min="0" max="100">
      </div>
      <div v-if="compareMode === 'slider'" class="lab-control">
        <label for="reg-slider">分割线位置 <output>{{ sliderPos }}%</output></label>
        <input id="reg-slider" v-model.number="sliderPos" type="range" min="0" max="100">
      </div>
      <span class="hint-text">提示：滑块对比模式下可直接在结果画布上拖动分割线</span>
    </div>

    <div v-if="ready" class="lab-summary">
      <div class="lab-metric"><span>角点平均误差</span><strong>{{ meanCornerError(alignedFeatures, corners, WIDTH, HEIGHT).toFixed(1) }} px</strong></div>
      <div class="lab-metric"><span>重叠相似度</span><strong>{{ overlapSimilarity(original, displacedData, currentMatrix).toFixed(1) }}%</strong></div>
      <div class="lab-metric"><span>有效匹配点</span><strong>{{ featureCount }} 对</strong></div>
      <p>转动上方参数改变图像错位程度，再播放动画观察三个阶段如何逐步把匹配点拉近、把重影消除。</p>
    </div>
  </div>
</template>

<style scoped>
.registration-lab .view-controls { margin-top: 12px; }
.file-name { display: block; margin-top: 5px; font-size: .72rem; color: var(--lab-muted); max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hint-text { font-size: .76rem; color: var(--lab-muted); }
.registration-lab .lab-screen canvas { touch-action: none; }
@media (max-width: 750px) { .registration-lab .view-controls { padding: 13px; } }
</style>

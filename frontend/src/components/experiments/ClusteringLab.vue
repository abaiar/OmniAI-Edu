<script setup>
import { computed, inject, ref, watch } from 'vue'
import { useLabAnimation } from './useLabAnimation'
import AnimationControls from './AnimationControls.vue'
import { clusterSamples, DATASETS, generateSamples } from './clustering'

const updateLabState = inject('updateLabState', () => {})

const colors = ['#6fe5d0', '#ffcb72', '#b6a2ff', '#ff9db5']
const width = 520
const height = 345
const range = 3.4

const dataset = ref('blobs')
const missingRate = ref(35)
const clusterCount = ref(3)
const method = ref('filled')
const seed = ref(25)
const showBefore = ref(false)

const firstView = ref()
const secondView = ref()
const resultView = ref()

const samples = computed(() => generateSamples(seed.value, clusterCount.value, dataset.value))

// 动画分三阶段：0-插补，1-对齐，2-聚类收敛
const anim = useLabAnimation({ steps: 100 })
const progress = anim.progress

const stage = computed(() => {
  const p = progress.value
  if (p < 0.001) return 3
  if (p < 0.34) return 0
  if (p < 0.68) return 1
  return 2
})

const stageLabel = computed(() => {
  const p = progress.value
  if (p < 0.001) return '初始状态'
  if (p < 0.34) return '阶段① 动态插补'
  if (p < 0.68) return '阶段② 特征对齐'
  if (p < 1) return '阶段③ 融合聚类'
  return '聚类完成'
})

const model = computed(() => clusterSamples(samples.value, missingRate.value, method.value, clusterCount.value, stage.value))

const methodOptions = [
  { id: 'single', label: '仅视图 A' },
  { id: 'available', label: '丢弃缺失' },
  { id: 'filled', label: '动态插补' }
]

function mapX(value) { return 30 + (value + range) * (width - 60) / (2 * range) }
function mapY(value) { return height - 24 - (value + range) * (height - 44) / (2 * range) }

function drawGrid(ctx) {
  ctx.fillStyle = '#111e36'
  ctx.fillRect(0, 0, width, height)
  for (let level = -3; level <= 3; level++) {
    ctx.beginPath()
    ctx.strokeStyle = level === 0 ? '#435777' : '#263750'
    ctx.moveTo(mapX(level), 20)
    ctx.lineTo(mapX(level), height - 24)
    ctx.moveTo(30, mapY(level))
    ctx.lineTo(width - 30, mapY(level))
    ctx.stroke()
  }
}

function drawShape(ctx, x, y, radius, group, filled) {
  ctx.beginPath()
  if (group === 0) ctx.arc(x, y, radius, 0, 2 * Math.PI)
  else if (group === 1) ctx.rect(x - radius, y - radius, radius * 2, radius * 2)
  else if (group === 2) {
    ctx.moveTo(x, y - radius - 1)
    ctx.lineTo(x + radius + 1, y + radius)
    ctx.lineTo(x - radius - 1, y + radius)
    ctx.closePath()
  } else {
    for (let i = 0; i < 5; i++) {
      const angle = -Math.PI / 2 + i * 2 * Math.PI / 5
      const px = x + Math.cos(angle) * (radius + 1)
      const py = y + Math.sin(angle) * (radius + 1)
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
    }
    ctx.closePath()
  }
  ctx.fillStyle = colors[group % colors.length]
  ctx.strokeStyle = colors[group % colors.length]
  ctx.lineWidth = 1.6
  filled ? ctx.fill() : ctx.stroke()
}

function drawPlot(canvas, points, opts = {}) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  drawGrid(ctx)
  for (const sample of points) {
    const [x, y] = sample.point
    const sx = mapX(x)
    const sy = mapY(y)
    const isFilled = sample.filled
    drawShape(ctx, sx, sy, isFilled ? 4.8 : 3.7, sample.group, !isFilled && !opts.outline)
    if (isFilled) {
      ctx.beginPath()
      ctx.arc(sx, sy, 6.5, 0, 2 * Math.PI)
      ctx.strokeStyle = '#ffffff88'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }
}

function render() {
  if (!firstView.value) return
  const p = progress.value
  const showResult = showBefore.value ? 3 : stage.value
  const beforeModel = clusterSamples(samples.value, missingRate.value, method.value, clusterCount.value, 3)
  const activeModel = showBefore.value ? beforeModel : model.value

  drawPlot(firstView.value, samples.value.map(sample => ({ point: sample.a, group: sample.group })))
  drawPlot(secondView.value, samples.value.map(sample => ({
    point: sample.b,
    group: sample.group,
    filled: p >= 0.34 && method.value === 'filled' && activeModel.hidden.has(sample.id)
  })), { outline: false })

  // 聚类散点：用插值在初始分布与聚类结果之间平滑过渡
  const startPoints = samples.value.map(sample => ({ point: sample.a, group: sample.group }))
  const resultPoints = activeModel.result
  const t = p < 0.68 ? 0 : Math.min(1, (p - 0.68) / 0.32)
  const animated = resultPoints.map((point, index) => ({
    point: [
      startPoints[index].point[0] * (1 - t) + point.point[0] * t,
      startPoints[index].point[1] * (1 - t) + point.point[1] * t
    ],
    group: t > 0.5 ? point.group : startPoints[index].group,
    filled: point.filled
  }))
  drawPlot(resultView.value, animated)

  updateLabState({
    params: { missingRate: `${missingRate.value}%`, clusters: clusterCount.value, dataset: DATASETS[dataset.value].label, method: methodOptions.find(m => m.id === method.value)?.label },
    metrics: { accuracy: activeModel.accuracy, nmi: activeModel.nmi, silhouette: activeModel.silhouette },
    analysis: p < 0.34
      ? '视图 B 出现大量缺失（空心圆为被遮住样本），此时融合信息不完整，准确率偏低。'
      : p < 0.68
        ? '动态插补正在用相似样本补全缺失视图，补全样本用空心圈标出——它们的信息来自邻居而非原始观测。'
        : '多视图特征对齐并融合后，散点从混杂逐渐聚成几团，ACC 与 NMI 同步提升。切换到"仅视图 A"可对比缺失带来的影响。'
  })
}

watch([samples, missingRate, method, clusterCount, progress, showBefore], render)
useLabAnimation // keep reference for tree-shaking clarity
</script>

<template>
  <div class="clustering-lab">
    <div class="lab-controls">
      <div>
        <div class="control-label">预设数据集</div>
        <div class="lab-options" role="group" aria-label="选择数据集">
          <button v-for="(item, id) in DATASETS" :key="id" :aria-pressed="dataset === id" @click="dataset = id">{{ item.label }}</button>
        </div>
      </div>
      <div class="lab-control">
        <label for="cl-missing">缺失比例 <output>{{ missingRate }}%</output></label>
        <input id="cl-missing" v-model.number="missingRate" type="range" min="0" max="85">
      </div>
      <div class="lab-control">
        <label for="cl-k">聚类数量 K <output>{{ clusterCount }} 类</output></label>
        <input id="cl-k" v-model.number="clusterCount" type="range" min="2" max="4">
      </div>
      <div>
        <div class="control-label">补全方式</div>
        <div class="lab-options" role="group" aria-label="补全方式">
          <button v-for="opt in methodOptions" :key="opt.id" :aria-pressed="method === opt.id" @click="method = opt.id">{{ opt.label }}</button>
        </div>
      </div>
      <button class="lab-reset" @click="seed++">换一组样本</button>
      <button class="lab-reset" :aria-pressed="showBefore" @click="showBefore = !showBefore">
        {{ showBefore ? '返回当前结果' : '查看初始聚类' }}
      </button>
    </div>

    <AnimationControls
      :progress="anim.progress.value" :playing="anim.playing.value" :speed="anim.speed.value"
      :stage-label="stageLabel" :stages="['插补', '对齐', '聚类']"
      @toggle="anim.toggle" @reset="anim.reset" @step="anim.step(0.05)" @seek="anim.seek" @speed="anim.setSpeed"
    />

    <div class="lab-visuals">
      <figure class="lab-screen">
        <figcaption>视图 A <span>{{ samples.length }} 个样本 · 完整</span></figcaption>
        <canvas ref="firstView" :width="width" :height="height" role="img" aria-label="视图 A 的完整样本分布"></canvas>
      </figure>
      <figure class="lab-screen">
        <figcaption>视图 B <span>{{ model.visible.length }} 个可见</span></figcaption>
        <canvas ref="secondView" :width="width" :height="height" role="img" aria-label="视图 B 缺失与补全情况"></canvas>
      </figure>
      <figure class="lab-screen">
        <figcaption>{{ showBefore ? '初始聚类' : '聚类结果' }} <span>{{ stageLabel }}</span></figcaption>
        <canvas ref="resultView" :width="width" :height="height" role="img" aria-label="样本聚类动态变化过程"></canvas>
      </figure>
    </div>

    <div class="lab-summary">
      <div class="lab-metric"><span>聚类准确率 ACC</span><strong>{{ model.accuracy }}%</strong></div>
      <div class="lab-metric"><span>归一化互信息 NMI</span><strong>{{ model.nmi }}</strong></div>
      <div class="lab-metric"><span>轮廓系数</span><strong>{{ model.silhouette }}</strong></div>
      <div class="lab-metric"><span>缺失样本</span><strong>{{ model.hidden.size }} / {{ samples.length }}</strong></div>
      <p>颜色与形状代表真实类别（仅用于检验）；空心圈表示缺失后被补全的样本。固定缺失率，切换补全方式观察指标变化。</p>
    </div>
  </div>
</template>

<style scoped>
.clustering-lab .lab-visuals { margin-top: 2px; }
</style>

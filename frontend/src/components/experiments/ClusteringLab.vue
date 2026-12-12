<script setup>
import { computed, ref, watchPostEffect } from 'vue'
import { clusterSamples, generateSamples } from './clustering'

const methods = [
  { id: 'single', label: '仅视图 A' },
  { id: 'available', label: '融合可见视图' },
  { id: 'filled', label: '补全后融合' }
]
const colors = ['#6fe5d0', '#ffcb72', '#b6a2ff']
const width = 520
const height = 345
const range = 3.15

const missingRate = ref(30)
const method = ref('available')
const seed = ref(25)
const firstView = ref()
const secondView = ref()
const resultView = ref()
const samples = computed(() => generateSamples(seed.value))
const model = computed(() => clusterSamples(samples.value, missingRate.value, method.value))

function drawPlot(canvas, points) {
  const ctx = canvas.getContext('2d')
  const left = 30
  const right = width - 30
  const top = 20
  const bottom = height - 24
  const mapX = value => left + (value + range) * (right - left) / (2 * range)
  const mapY = value => bottom - (value + range) * (bottom - top) / (2 * range)
  ctx.fillStyle = '#111e36'
  ctx.fillRect(0, 0, width, height)
  for (let level = -3; level <= 3; level++) {
    ctx.beginPath()
    ctx.strokeStyle = level === 0 ? '#435777' : '#263750'
    ctx.moveTo(mapX(level), top)
    ctx.lineTo(mapX(level), bottom)
    ctx.moveTo(left, mapY(level))
    ctx.lineTo(right, mapY(level))
    ctx.stroke()
  }
  for (const { point, group, filled } of points) {
    const x = mapX(point[0])
    const y = mapY(point[1])
    const radius = filled ? 4.8 : 3.7
    ctx.beginPath()
    if (group === 0) ctx.arc(x, y, radius, 0, 2 * Math.PI)
    if (group === 1) ctx.rect(x - radius, y - radius, 2 * radius, 2 * radius)
    if (group === 2) {
      ctx.moveTo(x, y - radius - 1)
      ctx.lineTo(x + radius + 1, y + radius)
      ctx.lineTo(x - radius - 1, y + radius)
      ctx.closePath()
    }
    ctx.fillStyle = colors[group]
    ctx.strokeStyle = colors[group]
    ctx.lineWidth = 1.7
    if (filled) ctx.stroke()
    else ctx.fill()
  }
  ctx.lineWidth = 1
}

watchPostEffect(() => {
  drawPlot(firstView.value, samples.value.map(sample => ({ point: sample.a, group: sample.group })))
  drawPlot(secondView.value, model.value.visible.map(sample => ({ point: sample.b, group: sample.group })))
  drawPlot(resultView.value, model.value.result)
})
</script>

<template>
  <div class="lab-controls">
    <div class="lab-control">
      <label for="missing-views">视图 B 缺失比例 <output>{{ missingRate }}%</output></label>
      <input id="missing-views" v-model.number="missingRate" type="range" min="0" max="85">
    </div>
    <div>
      <div class="control-label">参与聚类的特征</div>
      <div class="lab-options" role="group" aria-label="参与聚类的特征">
        <button v-for="option in methods" :key="option.id" :aria-pressed="method === option.id" @click="method = option.id">
          {{ option.label }}
        </button>
      </div>
    </div>
    <button class="lab-reset" @click="seed++">换一组样本</button>
  </div>
  <div class="lab-visuals">
    <figure class="lab-screen">
      <figcaption>视图 A <span>{{ samples.length }} 个样本 · 真值分组</span></figcaption>
      <canvas ref="firstView" :width="width" :height="height" role="img" aria-label="视图 A 的完整样本分布"></canvas>
    </figure>
    <figure class="lab-screen">
      <figcaption>视图 B <span>{{ model.visible.length }} 个可见 · 真值分组</span></figcaption>
      <canvas ref="secondView" :width="width" :height="height" role="img" aria-label="视图 B 未被遮去的样本分布"></canvas>
    </figure>
    <figure class="lab-screen">
      <figcaption>聚类结果 <span>{{ method === 'filled' ? '空心标记表示已补全' : '特征均值投影' }}</span></figcaption>
      <canvas ref="resultView" :width="width" :height="height" role="img" aria-label="样本在当前方法下的聚类结果"></canvas>
    </figure>
  </div>
  <div class="lab-summary">
    <div class="lab-metric"><span>与已知类别一致</span><strong>{{ model.accuracy }}%</strong></div>
    <div class="lab-metric"><span>缺失样本</span><strong>{{ model.hidden.size }} / {{ samples.length }}</strong></div>
    <p>固定缺失比例，比较三种结果。颜色与形状代表类别，已知类别仅用于检验聚类结果。</p>
  </div>
</template>

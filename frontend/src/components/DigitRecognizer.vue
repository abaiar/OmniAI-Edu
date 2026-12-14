<template>
  <div class="experiment-page digit-lab" :class="{ 'dark-mode': isDark }">
    <div class="lab-container">
      <div class="lab-navigation">
        <button class="lab-back" @click="goBack">← 返回实验目录</button>
        <div class="hero-badges">
          <span class="hero-badge accent">看效果 · 经典实验</span>
          <span class="hero-badge">CNN / MNIST</span>
          <span class="hero-badge patent">{{ isRealModel ? '真实模型推理' : '演示接口' }}</span>
        </div>
      </div>

      <section class="lab-hero">
        <div class="hero-copy">
          <div class="hero-kicker">AI 视觉入门 · 卷积神经网络</div>
          <h1>手写数字识别</h1>
          <p class="hero-subtitle">在画板上写一个 0–9 的数字，观察真实 CNN 如何把笔迹变成概率分布。</p>
        </div>
        <div class="hero-mark" aria-hidden="true">
          <span class="hero-orbit one"></span>
          <span class="hero-orbit two"></span>
          <div class="hero-core">{{ result ? result.digit : '8' }}</div>
        </div>
      </section>

      <div class="workbench-tabs">
        <button v-for="tab in tabs" :key="tab.key" :class="{ active: activeTab === tab.key }" @click="activeTab = tab.key">
          {{ tab.label }}
        </button>
      </div>

      <section v-if="activeTab === 'lab'" class="workbench-panel">
        <div class="lab-summary">
          <div class="summary-item"><span>运行状态</span><strong :class="isRealModel ? 'ok' : 'demo'">{{ isRealModel ? '真实模型已就绪' : '本地演示接口' }}</strong></div>
          <div class="summary-item"><span>推理设备</span><strong>{{ deviceLabel }}</strong></div>
          <div class="summary-item"><span>模型准确率</span><strong>{{ accuracyLabel }}</strong></div>
          <div class="summary-item"><span>推理框架</span><strong>{{ pytorchVersion ? 'PyTorch ' + pytorchVersion : '—' }}</strong></div>
        </div>

        <div class="digit-grid">
          <div class="lab-panel draw-panel">
            <div class="panel-head">
              <div><h2>手写输入</h2><p>白笔画 · 黑底画布</p></div>
              <span class="panel-tag">280 × 280</span>
            </div>

            <div class="canvas-shell" :class="{ busy: isRecognizing }">
              <canvas
                ref="drawCanvas"
                @mousedown="startDrawing"
                @mousemove="draw"
                @mouseup="stopDrawing"
                @mouseleave="stopDrawing"
                @touchstart.prevent="startDrawingTouch"
                @touchmove.prevent="drawTouch"
                @touchend="stopDrawing"
              ></canvas>
              <div class="canvas-hint" v-if="!hasDrawn">
                <span class="hint-icon">✎</span>
                在此处书写一个数字
              </div>
              <div class="scan-line" v-if="isRecognizing"></div>
            </div>

            <div class="canvas-actions">
              <button class="action-btn ghost" @click="clearCanvas">清空画板</button>
              <button class="action-btn primary" @click="recognize" :disabled="!hasDrawn || isRecognizing">
                {{ isRecognizing ? '识别中…' : '识别数字 →' }}
              </button>
            </div>

            <div class="pen-row">
              <label>笔画粗细</label>
              <input type="range" min="8" max="30" v-model="penSize" />
              <output>{{ penSize }}px</output>
            </div>

            <div class="samples">
              <span class="samples-label">示例笔迹</span>
              <button v-for="n in 10" :key="n" :title="'写入数字 ' + (n - 1)" @click="drawSample(n - 1)">{{ n - 1 }}</button>
            </div>
          </div>

          <div class="lab-panel result-column">
            <div class="result-hero">
              <div class="result-number-box">
                <span class="result-caption">识别结果</span>
                <strong>{{ result ? result.digit : '—' }}</strong>
                <span class="result-sub" v-if="result">{{ result.inference_time_ms }} ms</span>
              </div>
              <div class="confidence-ring">
                <svg viewBox="0 0 100 100">
                  <circle class="ring-bg" cx="50" cy="50" r="42"></circle>
                  <circle class="ring-value" cx="50" cy="50" r="42"
                          :stroke-dasharray="ringLength" :stroke-dashoffset="confidenceOffset"></circle>
                </svg>
                <div class="ring-label"><strong>{{ result ? result.confidence.toFixed(1) : '0.0' }}%</strong><span>置信度</span></div>
              </div>
            </div>

            <div class="panel-head small">
              <div><h3>数字概率分布</h3><p>Softmax 输出</p></div>
              <span class="panel-tag">0 — 9</span>
            </div>
            <div class="probabilities" v-if="probabilities.length">
              <div class="prob-row" v-for="(prob, idx) in probabilities" :key="idx" :class="{ active: idx === result?.digit }">
                <span class="prob-digit">{{ idx }}</span>
                <div class="prob-track"><div class="prob-fill" :style="{ width: prob + '%' }"></div></div>
                <span class="prob-pct">{{ prob.toFixed(1) }}%</span>
              </div>
            </div>
            <div class="prob-placeholder" v-else>识别后显示 10 个类别的概率</div>

            <div class="preview-box" v-if="hasDrawn">
              <div class="panel-head small">
                <div><h3>28 × 28 输入预览</h3><p>模型实际看到的图像</p></div>
              </div>
              <canvas ref="previewCanvas" width="140" height="140" class="preview-canvas"></canvas>
            </div>

            <button class="explain-btn" @click="openExplanation" :disabled="!result || !isRealModel">
              逐层解剖识别过程 ↗
            </button>
            <p class="demo-tip" v-if="!isRealModel">当前是演示接口；启动真实识别服务后可查看卷积特征图与预处理流水线。</p>
          </div>
        </div>
      </section>

      <section v-else-if="activeTab === 'principle'" class="workbench-panel">
        <div class="principle-grid">
          <div class="lab-panel principle-card" v-for="(step, index) in principleSteps" :key="step.title">
            <div class="step-index">0{{ index + 1 }}</div>
            <h3>{{ step.title }}</h3>
            <p>{{ step.desc }}</p>
            <code>{{ step.detail }}</code>
          </div>
        </div>
        <div class="lab-panel network-card">
          <h2>CNN 网络结构</h2>
          <div class="network-flow">
            <template v-for="(node, index) in networkNodes" :key="node">
              <span>{{ node }}</span><i v-if="index < networkNodes.length - 1">→</i>
            </template>
          </div>
          <p>三层卷积逐步提取边缘、笔画与局部结构，池化压缩空间尺寸，最后两层全连接输出 10 个数字类别的得分。</p>
        </div>
      </section>

      <section v-else class="workbench-panel">
        <div class="lab-panel source-card">
          <h2>模型与来源</h2>
          <div class="source-row"><span>训练数据集</span><strong>MNIST · Yann LeCun 等</strong></div>
          <div class="source-row"><span>模型文件</span><strong>mnist_model.pth（工程内置）</strong></div>
          <div class="source-row"><span>网络结构</span><strong>3 卷积 + 2 全连接 · 32/64/128 通道</strong></div>
          <div class="source-row"><span>推理框架</span><strong>{{ pytorchVersion ? 'PyTorch ' + pytorchVersion : '本地 CPU 推理' }}</strong></div>
          <div class="source-row"><span>识别过程</span><strong>预处理 → 卷积特征 → 展平 → 分类</strong></div>
          <p class="source-note">本实验使用工程内置训练权重进行真实推理。一键运行会优先启动本地识别服务；若环境缺少 PyTorch，则自动降级为演示接口并在页面顶部标明。</p>
        </div>
      </section>
    </div>

    <RecognitionExplanation :visible="showExplanation" :imageData="lastImageData" @close="closeExplanation" />
  </div>
</template>

<script>
import axios from 'axios'
import RecognitionExplanation from './RecognitionExplanation.vue'

export default {
  name: 'DigitRecognizer',
  components: { RecognitionExplanation },
  data() {
    return {
      tabs: [
        { key: 'lab', label: '交互实验' },
        { key: 'principle', label: '算法原理' },
        { key: 'source', label: '模型与来源' }
      ],
      activeTab: 'lab',
      isDrawing: false,
      hasDrawn: false,
      isRecognizing: false,
      penSize: 16,
      result: null,
      probabilities: [],
      serviceStatus: {},
      modelInfo: {},
      gpuInfo: {},
      pytorchVersion: '',
      ctx: null,
      showExplanation: false,
      lastImageData: '',
      isDark: false,
      principleSteps: [
        { title: '图像采集', desc: '把白底黑字的手写画布转换成标准图像。', detail: 'canvas → PNG / 280×280' },
        { title: '预处理', desc: '灰度化、反向、裁剪空白、等比缩放并居中到 28×28。', detail: '28×28 · 归一化 [0,1]' },
        { title: '卷积特征提取', desc: '三层卷积核逐级识别边缘、笔画和局部结构。', detail: '32→64→128 channels' },
        { title: '分类输出', desc: '展平后经全连接层与 Softmax 得到 10 个数字的概率。', detail: '128 → 10 logits' }
      ],
      networkNodes: ['输入 1×28×28', 'Conv 32', 'Pool 14×14', 'Conv 64', 'Pool 7×7', 'Conv 128', 'Pool 3×3', 'FC 256', 'FC 128', 'Softmax 10']
    }
  },
  computed: {
    backTo() {
      return this.$route.query.from === 'practice' ? '/practice' : '/demo'
    },
    ringLength() {
      return 2 * Math.PI * 42
    },
    confidenceOffset() {
      const confidence = this.result ? Math.max(0, Math.min(100, this.result.confidence)) : 0
      return this.ringLength * (1 - confidence / 100)
    },
    isRealModel() {
      return this.serviceStatus.model_loaded === true
    },
    deviceLabel() {
      if (this.gpuInfo && this.gpuInfo.device_name) return this.gpuInfo.device_name
      if (this.serviceStatus.device && this.isRealModel) return this.serviceStatus.device
      return this.isRealModel ? '本地 CPU' : '演示接口'
    },
    accuracyLabel() {
      const accuracy = this.modelInfo && this.modelInfo.accuracy
      return accuracy !== undefined && accuracy !== null ? accuracy + '%' : '—'
    }
  },
  mounted() {
    this.initCanvas()
    this.checkServiceStatus()
    this._darkObserver = new MutationObserver(() => this.checkDarkMode())
    this._darkObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
    this.checkDarkMode()
  },
  beforeUnmount() {
    if (this._darkObserver) this._darkObserver.disconnect()
  },
  methods: {
    goBack() {
      this.$router.push(this.backTo)
    },
    checkDarkMode() {
      this.isDark = document.documentElement.classList.contains('Dark') || document.documentElement.getAttribute('data-theme') === 'Dark'
    },
    async checkServiceStatus() {
      try {
        const res = await axios.get('/api/digit/status', { timeout: 5000 })
        this.serviceStatus = res.data || {}
        this.modelInfo = res.data.model_info || {}
        this.gpuInfo = res.data.gpu_info || {}
        this.pytorchVersion = res.data.pytorch_version || ''
      } catch (e) {
        this.serviceStatus = { model_loaded: false }
      }
    },
    initCanvas() {
      const canvas = this.$refs.drawCanvas
      const size = 280
      canvas.width = size
      canvas.height = size
      this.ctx = canvas.getContext('2d')
      this.ctx.fillStyle = '#000'
      this.ctx.fillRect(0, 0, size, size)
      this.ctx.strokeStyle = '#fff'
      this.ctx.lineWidth = this.penSize
      this.ctx.lineCap = 'round'
      this.ctx.lineJoin = 'round'
    },
    getPos(event) {
      const canvas = this.$refs.drawCanvas
      const rect = canvas.getBoundingClientRect()
      return {
        x: (event.clientX - rect.left) * (canvas.width / rect.width),
        y: (event.clientY - rect.top) * (canvas.height / rect.height)
      }
    },
    startDrawing(event) {
      this.isDrawing = true
      const pos = this.getPos(event)
      this.ctx.beginPath()
      this.ctx.moveTo(pos.x, pos.y)
      this.ctx.lineWidth = this.penSize
    },
    draw(event) {
      if (!this.isDrawing) return
      const pos = this.getPos(event)
      this.ctx.lineTo(pos.x, pos.y)
      this.ctx.stroke()
      this.hasDrawn = true
    },
    stopDrawing() {
      this.isDrawing = false
    },
    startDrawingTouch(event) {
      this.startDrawing(event.touches[0])
    },
    drawTouch(event) {
      this.draw(event.touches[0])
    },
    drawSample(digit) {
      const ctx = this.ctx
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, 280, 280)
      ctx.fillStyle = '#fff'
      ctx.strokeStyle = '#fff'
      if (digit === 1) {
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.lineWidth = 18
        ctx.beginPath()
        ctx.moveTo(140, 58)
        ctx.lineTo(140, 222)
        ctx.stroke()
        ctx.lineWidth = 15
        ctx.beginPath()
        ctx.moveTo(112, 86)
        ctx.lineTo(140, 58)
        ctx.stroke()
      } else {
        ctx.font = 'italic bold 205px "Segoe Print", "Comic Sans MS", cursive'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(digit), 140, 148)
      }
      this.hasDrawn = true
      this.result = null
      this.probabilities = []
      this.updatePreview()
    },
    clearCanvas() {
      this.ctx.fillStyle = '#000'
      this.ctx.fillRect(0, 0, 280, 280)
      this.ctx.strokeStyle = '#fff'
      this.hasDrawn = false
      this.result = null
      this.probabilities = []
      this.showExplanation = false
      this.lastImageData = ''
      const previewCanvas = this.$refs.previewCanvas
      if (previewCanvas) previewCanvas.getContext('2d').clearRect(0, 0, 140, 140)
    },
    updatePreview() {
      const previewCanvas = this.$refs.previewCanvas
      if (!previewCanvas) return
      const tempCanvas = document.createElement('canvas')
      tempCanvas.width = 28
      tempCanvas.height = 28
      const tempCtx = tempCanvas.getContext('2d')
      tempCtx.drawImage(this.$refs.drawCanvas, 0, 0, 28, 28)
      const imageData = tempCtx.getImageData(0, 0, 28, 28)
      const pCtx = previewCanvas.getContext('2d')
      pCtx.clearRect(0, 0, 140, 140)
      for (let y = 0; y < 28; y++) {
        for (let x = 0; x < 28; x++) {
          const brightness = imageData.data[(y * 28 + x) * 4]
          pCtx.fillStyle = `rgb(${brightness},${brightness},${brightness})`
          pCtx.fillRect(x * 5, y * 5, 5, 5)
        }
      }
    },
    openExplanation() {
      if (!this.isRealModel || !this.result) return
      this.showExplanation = true
    },
    closeExplanation() {
      this.showExplanation = false
    },
    async recognize() {
      if (!this.hasDrawn || this.isRecognizing) return
      this.isRecognizing = true
      this.updatePreview()
      this.lastImageData = this.$refs.drawCanvas.toDataURL('image/png')
      try {
        const res = await axios.post('/api/digit/recognize', { image: this.lastImageData }, { timeout: 20000 })
        const data = res.data
        this.result = {
          digit: data.digit,
          confidence: data.confidence,
          inference_time_ms: data.inference_time_ms
        }
        this.probabilities = data.probabilities || []
        if (data.model_info) this.modelInfo = data.model_info
        if (data.gpu_info) this.gpuInfo = { ...this.gpuInfo, ...data.gpu_info }
      } catch (error) {
        const message = error.response?.data?.error || error.message
        window.alert('识别失败：' + message)
      } finally {
        this.isRecognizing = false
      }
    }
  },
  watch: {
    penSize(value) {
      if (this.ctx) this.ctx.lineWidth = value
    }
  }
}
</script>

<style scoped>
@import './experiments/experiment.css';

.digit-lab .hero-kicker { color: var(--lab-accent); font-size: .75rem; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; margin-bottom: 10px; }
.digit-lab .hero-copy h1 { margin: 0; }
.digit-lab .lab-back { background: none; border: none; cursor: pointer; padding: 0; }
.digit-lab .hero-core { font-size: 1.1rem; font-weight: 800; color: #fff; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; }

.digit-lab .summary-item { display: flex; flex-direction: column; gap: 4px; min-width: 120px; }
.digit-lab .summary-item span { font-size: .74rem; color: var(--lab-muted); }
.digit-lab .summary-item strong { font-size: .92rem; color: var(--lab-ink); }
.digit-lab .summary-item strong.ok { color: #2fa36b; }
.digit-lab .summary-item strong.demo { color: #e08b2c; }

.digit-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr); gap: 16px; align-items: start; }
.lab-panel { padding: 20px; border: 1px solid var(--lab-line); border-radius: 16px; background: var(--lab-surface); box-shadow: 0 12px 32px #1c284008; }
.panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
.panel-head h2 { margin: 0; font-size: 1.05rem; }
.panel-head p { margin: 4px 0 0; color: var(--lab-muted); font-size: .78rem; }
.panel-head.small { margin: 20px 0 10px; }
.panel-head.small h3 { margin: 0; font-size: .92rem; }
.panel-head.small p { font-size: .72rem; }
.panel-tag { font-size: .7rem; font-weight: 700; color: var(--lab-muted); background: var(--lab-accent-soft); padding: 4px 9px; border-radius: 999px; }

.canvas-shell { position: relative; overflow: hidden; border-radius: 14px; background: #000; border: 1px solid #26324b; }
.canvas-shell canvas { display: block; width: 100%; aspect-ratio: 1; cursor: crosshair; }
.canvas-hint { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 8px; color: #8fa3c7; font-size: .88rem; pointer-events: none; }
.hint-icon { font-size: 2rem; opacity: .8; }
.scan-line { position: absolute; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, #8b7cff, transparent); box-shadow: 0 0 18px #8b7cff; animation: scan 1.15s ease-in-out infinite; }
@keyframes scan { 0% { top: 0; } 50% { top: 100%; } 100% { top: 0; } }

.canvas-actions { display: flex; gap: 10px; margin-top: 14px; }
.action-btn { flex: 1; min-height: 42px; border-radius: 10px; font-weight: 700; cursor: pointer; transition: transform .15s, box-shadow .15s; }
.action-btn:active { transform: translateY(1px); }
.action-btn.ghost { border: 1px solid var(--lab-line); background: transparent; color: var(--lab-muted); }
.action-btn.primary { border: none; background: var(--lab-accent); color: #fff; box-shadow: 0 8px 20px #5c4acb35; }
.action-btn:disabled { opacity: .5; cursor: not-allowed; box-shadow: none; }
.pen-row { display: flex; align-items: center; gap: 12px; margin-top: 14px; font-size: .82rem; color: var(--lab-muted); }
.pen-row input { flex: 1; accent-color: var(--lab-accent); }
.pen-row output { min-width: 44px; font-weight: 700; color: var(--lab-accent); }
.samples { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 14px; }
.samples-label { font-size: .76rem; color: var(--lab-muted); margin-right: 4px; }
.samples button { width: 28px; height: 28px; border-radius: 8px; border: 1px solid var(--lab-line); background: var(--lab-bg); color: var(--lab-ink); font-weight: 700; cursor: pointer; }
.samples button:hover { border-color: var(--lab-accent); color: var(--lab-accent); }

.result-hero { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 8px 4px 18px; border-bottom: 1px solid var(--lab-line); }
.result-number-box { display: flex; flex-direction: column; }
.result-caption { font-size: .74rem; color: var(--lab-muted); }
.result-number-box strong { font-size: 4.6rem; line-height: 1; color: var(--lab-accent); font-variant-numeric: tabular-nums; }
.result-sub { font-size: .72rem; color: var(--lab-muted); margin-top: 6px; }
.confidence-ring { position: relative; width: 96px; height: 96px; flex: none; }
.confidence-ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.ring-bg { fill: none; stroke: var(--lab-line); stroke-width: 7; }
.ring-value { fill: none; stroke: var(--lab-accent); stroke-width: 7; stroke-linecap: round; transition: stroke-dashoffset .6s ease; }
.ring-label { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; }
.ring-label strong { font-size: 1rem; color: var(--lab-ink); }
.ring-label span { font-size: .66rem; color: var(--lab-muted); }

.prob-row { display: grid; grid-template-columns: 18px 1fr 52px; align-items: center; gap: 10px; margin: 6px 0; font-size: .78rem; }
.prob-digit { font-weight: 800; color: var(--lab-muted); }
.prob-row.active .prob-digit { color: var(--lab-accent); }
.prob-track { height: 7px; border-radius: 999px; background: var(--lab-line); overflow: hidden; }
.prob-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #8b7cff, #5c4acb); transition: width .5s ease; }
.prob-row.active .prob-fill { background: linear-gradient(90deg, #43e97b, #2fa36b); }
.prob-pct { text-align: right; color: var(--lab-muted); font-variant-numeric: tabular-nums; }
.prob-placeholder { color: var(--lab-muted); font-size: .8rem; padding: 12px 0; }
.preview-box { margin-top: 6px; }
.preview-canvas { width: 112px; height: 112px; image-rendering: pixelated; border: 1px solid var(--lab-line); border-radius: 10px; background: #000; }
.explain-btn { width: 100%; min-height: 44px; margin-top: 18px; border-radius: 10px; border: 1px solid var(--lab-accent); background: var(--lab-accent-soft); color: var(--lab-accent); font-weight: 800; cursor: pointer; }
.explain-btn:disabled { opacity: .45; cursor: not-allowed; }
.demo-tip { margin: 10px 0 0; font-size: .72rem; color: #e08b2c; }

.principle-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
.principle-card { position: relative; }
.step-index { font-size: .72rem; font-weight: 800; color: var(--lab-accent); letter-spacing: .1em; }
.principle-card h3 { margin: 8px 0; font-size: 1rem; }
.principle-card p { margin: 0 0 12px; font-size: .84rem; color: var(--lab-muted); }
.principle-card code { font-size: .72rem; color: var(--lab-accent); background: var(--lab-accent-soft); padding: 3px 7px; border-radius: 6px; }
.network-card { margin-top: 14px; }
.network-card h2, .source-card h2 { margin: 0 0 14px; font-size: 1.05rem; }
.network-flow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.network-flow span { padding: 7px 11px; border-radius: 8px; background: var(--lab-accent-soft); color: var(--lab-accent); font-size: .78rem; font-weight: 700; }
.network-flow i { color: var(--lab-muted); font-style: normal; }
.network-card p { color: var(--lab-muted); font-size: .84rem; line-height: 1.7; }
.source-row { display: flex; justify-content: space-between; gap: 12px; padding: 11px 0; border-bottom: 1px solid var(--lab-line); font-size: .86rem; }
.source-row span { color: var(--lab-muted); }
.source-note { margin-top: 14px; font-size: .78rem; color: var(--lab-muted); line-height: 1.7; }

@media (max-width: 900px) {
  .digit-grid { grid-template-columns: 1fr; }
  .result-number-box strong { font-size: 3.6rem; }
}
</style>

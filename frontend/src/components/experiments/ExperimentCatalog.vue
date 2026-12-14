<script setup>
import { labs, experimentOrder } from './labData'
import streetScene from '../../../static/img/background(1).jpg'

const cards = [
  {
    id: 'digit',
    title: '手写数字识别',
    description: '在画板上写数字，实时查看卷积神经网络的识别过程。',
    tag: '深度学习',
    accent: '#7a5cff',
    to: { name: 'DigitRecognizer', query: { from: 'practice' } }
  },
  ...experimentOrder.map(id => {
    const lab = labs[id]
    return {
      id,
      title: lab.title,
      description: lab.subtitle,
      tag: lab.badge,
      accent: lab.accent,
      patent: lab.source.patent,
      to: { name: 'VisionExperiment', params: { experiment: id } }
    }
  })
]
</script>

<template>
  <section class="lab-catalog" aria-labelledby="lab-catalog-title">
    <div class="catalog-head">
      <div>
        <span class="catalog-kicker">AI LAB · 交互式实验</span>
        <h2 id="lab-catalog-title">动手做 · AI 实验室</h2>
        <p>四个可操作的人工智能实验，观察算法如何一步步工作。</p>
      </div>
      <span class="catalog-count">{{ cards.length }} 个实验</span>
    </div>
    <div class="catalog-grid">
      <RouterLink v-for="card in cards" :key="card.id" :to="card.to" class="catalog-card" :style="{ '--card-accent': card.accent }">
        <div class="card-visual" :class="card.id" aria-hidden="true">
          <span v-if="card.id === 'digit'" class="sample-digit">7</span>
          <template v-else-if="card.id === 'registration'">
            <img :src="streetScene" alt="" class="photo-reference">
            <img :src="streetScene" alt="" class="photo-offset">
            <span class="match-line one"></span><span class="match-line two"></span>
          </template>
          <template v-else-if="card.id === 'clustering'">
            <span class="sample-cluster first"></span>
            <span class="sample-cluster second"></span>
            <span class="sample-cluster third"></span>
            <span class="cluster-axis"></span>
          </template>
          <template v-else>
            <span class="sample-cube tall"></span>
            <span class="sample-cube short"></span>
            <span class="sample-cube small"></span>
            <span class="camera-path"></span>
          </template>
          <span class="visual-grid"></span>
        </div>
        <div class="catalog-body">
          <div class="card-tags"><span class="card-tag">{{ card.tag }}</span><span v-if="card.patent" class="card-patent">科研转化</span></div>
          <h3>{{ card.title }}</h3>
          <p>{{ card.description }}</p>
          <span class="catalog-action">进入实验 <span aria-hidden="true">→</span></span>
        </div>
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.lab-catalog { margin: 0 auto 2.5rem; max-width: 1220px; color: #20243a; }
.catalog-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 1.1rem; }
.catalog-kicker { display: inline-block; font-size: .7rem; letter-spacing: .14em; font-weight: 800; color: #7867da; margin-bottom: 4px; }
.catalog-head h2 { font-size: 1.55rem; letter-spacing: -.02em; margin: 0 0 4px; }
.catalog-head p { margin: 0; color: #5c6884; font-size: .88rem; }
.catalog-count { font-size: .78rem; color: #6b7490; background: #eef0fa; border-radius: 999px; padding: 5px 13px; white-space: nowrap; }
.catalog-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; }
.catalog-card {
  display: flex; flex-direction: column; overflow: hidden; border: 1px solid #dee2f1;
  border-radius: 16px; background: #fff; color: inherit; text-decoration: none;
  box-shadow: 0 6px 21px #24347c0f; transition: border-color .22s, transform .22s, box-shadow .22s;
}
.catalog-card:hover { transform: translateY(-4px); border-color: var(--card-accent); box-shadow: 0 14px 34px #24347c1a; }
.catalog-card:focus-visible { outline: 3px solid var(--card-accent); outline-offset: 3px; }
.catalog-body { padding: 1rem 1.05rem 1.1rem; flex: 1; display: flex; flex-direction: column; }
.card-tags { display: flex; gap: 6px; margin-bottom: 8px; }
.card-tag, .card-patent { font-size: .66rem; font-weight: 700; padding: 3px 9px; border-radius: 999px; }
.card-tag { color: #5444bd; background: #efeaff; }
.card-patent { color: #0a8f78; background: #dcf5ef; }
.catalog-body h3 { font-size: 1.1rem; margin: 0 0 .42rem; letter-spacing: -.01em; }
.catalog-body p { font-size: .84rem; color: #52607c; line-height: 1.6; margin: 0 0 .9rem; }
.catalog-action { margin-top: auto; color: var(--card-accent); font-weight: 700; font-size: .85rem; }
.card-visual {
  position: relative; overflow: hidden; height: 124px; isolation: isolate; display: grid; place-items: center;
  background: radial-gradient(circle at 30% 20%, color-mix(in srgb, var(--card-accent) 30%, transparent), transparent 62%), #111c34;
}
.visual-grid { position: absolute; inset: 0; background-image: linear-gradient(#a1bbfa14 1px, transparent 1px), linear-gradient(90deg, #a1bbfa14 1px, transparent 1px); background-size: 17px 17px; }
.sample-digit { position: relative; color: #c8b8ff; font: italic 600 68px 'Segoe UI', sans-serif; transform: rotate(-10deg); text-shadow: 0 0 24px #a778ffbd; }
.card-visual img { position: absolute; width: 45%; height: 66%; object-fit: cover; border: 2px solid #86e5db; border-radius: 4px; z-index: 1; }
.photo-reference { left: 16%; transform: rotate(-8deg); }
.photo-offset { right: 16%; transform: rotate(11deg); opacity: .9; border-color: #ffcf78 !important; }
.match-line { position: absolute; height: 1px; background: #fff9; z-index: 2; transform-origin: left center; }
.match-line.one { width: 28%; left: 34%; top: 30%; transform: rotate(24deg); }
.match-line.two { width: 24%; left: 40%; top: 66%; transform: rotate(-20deg); }
.sample-cluster { position: absolute; width: 7px; height: 7px; border-radius: 50%; background: currentColor; z-index: 1; box-shadow: -14px -12px, 10px -17px, 22px -4px, -14px 8px, 7px 12px, 20px 14px; }
.first { color: #6ce4cf; left: 27%; top: 37%; }
.second { color: #ffd273; left: 66%; top: 38%; }
.third { color: #b9a9ff; left: 46%; top: 73%; }
.cluster-axis { position: absolute; left: 15%; right: 15%; bottom: 20%; height: 1px; background: #ffffff22; }
.sample-cube { position: absolute; bottom: 26%; display: block; width: 32px; height: 42px; background: radial-gradient(circle, currentColor 1px, #1f2c46 1.8px); background-size: 5px 5px; border: 1px solid currentColor; transform: skewY(12deg); z-index: 1; }
.sample-cube::before, .sample-cube::after { content: ''; position: absolute; background: inherit; border: inherit; }
.sample-cube::before { width: 13px; height: 100%; left: 100%; top: -1px; transform-origin: left; transform: skewY(-38deg); }
.sample-cube::after { width: 100%; height: 8px; left: -1px; bottom: 100%; transform-origin: bottom; transform: skewX(-58deg); }
.tall { height: 57px; left: 41%; color: #82e6d1; }
.short { left: 62%; bottom: 22%; color: #ad9bf9; }
.small { width: 26px; height: 25px; left: 22%; bottom: 22%; color: #f4cb7a; }
.camera-path { position: absolute; inset: 18% 14%; border: 1px dashed #9cc8ff55; border-radius: 50%; transform: rotate(-18deg); }
html[data-theme='Dark'] .lab-catalog { color: #eef1fb; }
html[data-theme='Dark'] .catalog-head p { color: #a9b6d2; }
html[data-theme='Dark'] .catalog-count { background: #232c46; color: #a9b6d2; }
html[data-theme='Dark'] .catalog-card { background: #1b2339; border-color: #39415d; }
html[data-theme='Dark'] .catalog-body p { color: #b9c4dc; }
html[data-theme='Dark'] .card-tag { color: #c5b6ff; background: #2e2750; }
@media (max-width: 1040px) { .catalog-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 460px) { .catalog-grid { grid-template-columns: 1fr; } .catalog-head h2 { font-size: 1.35rem; } }
</style>

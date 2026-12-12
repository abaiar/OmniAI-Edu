<script setup>
import { experiments } from './experiments'
import streetScene from '../../../static/img/background(1).jpg'

const cards = [
  {
    id: 'digit', title: '手写数字识别', description: '在画板上写数字，查看模型给出的分类概率。',
    to: { name: 'DigitRecognizer', query: { from: 'practice' } }
  },
  ...Object.entries(experiments).map(([id, lab]) => ({
    id, title: lab.title, description: lab.description, to: { name: 'VisionExperiment', params: { experiment: id } }
  }))
]
</script>

<template>
  <section class="lab-catalog" aria-labelledby="lab-catalog-title">
    <h2 id="lab-catalog-title">可视化实验</h2>
    <div class="catalog-grid">
      <RouterLink v-for="card in cards" :key="card.id" :to="card.to" class="catalog-card">
        <div class="card-visual" :class="card.id" aria-hidden="true">
          <span v-if="card.id === 'digit'" class="sample-digit">7</span>
          <template v-else-if="card.id === 'registration'">
            <img :src="streetScene" alt="" class="photo-reference">
            <img :src="streetScene" alt="" class="photo-offset">
          </template>
          <template v-else-if="card.id === 'clustering'">
            <span class="sample-cluster first"></span>
            <span class="sample-cluster second"></span>
            <span class="sample-cluster third"></span>
          </template>
          <template v-else>
            <span class="sample-cube tall"></span>
            <span class="sample-cube short"></span>
            <span class="sample-cube small"></span>
          </template>
        </div>
        <div class="catalog-body">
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
.lab-catalog h2 { margin-bottom: 1rem; font-size: 1.3rem; }
.catalog-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; }
.catalog-card {
  display: flex; flex-direction: column; overflow: hidden; border: 1px solid #dee2f1;
  border-radius: 16px; background: #fff; color: inherit; text-decoration: none;
  box-shadow: 0 6px 21px #24347c0f; transition: border-color .2s, transform .2s;
}
.catalog-card:hover { transform: translateY(-3px); border-color: #7867da; }
.catalog-card:focus-visible { outline: 3px solid #8674fc; outline-offset: 3px; }
.catalog-body { padding: 1rem; flex: 1; display: flex; flex-direction: column; }
.catalog-body h3 { font-size: 1.08rem; margin: 0 0 .42rem; }
.catalog-body p { font-size: .85rem; color: #52607c; line-height: 1.6; margin: 0 0 .8rem; }
.catalog-action { margin-top: auto; color: #5444bd; font-weight: 650; font-size: .86rem; }
.card-visual {
  position: relative; overflow: hidden; height: 115px; isolation: isolate; display: grid; place-items: center;
  background-color: #111c34;
  background-image: linear-gradient(#a1bbfa1b 1px, transparent 1px), linear-gradient(90deg, #a1bbfa1b 1px, transparent 1px);
  background-size: 17px 17px;
}
.sample-digit {
  color: #c8b8ff; font: italic 600 68px 'Segoe UI', sans-serif;
  transform: rotate(-10deg); text-shadow: 0 0 24px #a778ffbd;
}
.card-visual img {
  position: absolute; width: 45%; height: 65%; object-fit: cover;
  border: 2px solid #86e5db; border-radius: 4px;
}
.photo-reference { left: 18%; transform: rotate(-8deg); }
.photo-offset { right: 18%; transform: rotate(11deg); opacity: .9; }
.sample-cluster {
  position: absolute; width: 7px; height: 7px; border-radius: 50%; background: currentColor;
  box-shadow: -14px -12px, 10px -17px, 22px -4px, -14px 8px, 7px 12px, 20px 14px;
}
.first { color: #6ce4cf; left: 27%; top: 37%; }
.second { color: #ffd273; left: 66%; top: 38%; }
.third { color: #b9a9ff; left: 46%; top: 73%; }
.sample-cube {
  position: absolute; bottom: 26%; display: block; width: 32px; height: 42px;
  background: radial-gradient(circle, currentColor 1px, #1f2c46 1.8px);
  background-size: 5px 5px; border: 1px solid currentColor; transform: skewY(12deg);
}
.sample-cube::before, .sample-cube::after { content: ''; position: absolute; background: inherit; border: inherit; }
.sample-cube::before { width: 13px; height: 100%; left: 100%; top: -1px; transform-origin: left; transform: skewY(-38deg); }
.sample-cube::after { width: 100%; height: 8px; left: -1px; bottom: 100%; transform-origin: bottom; transform: skewX(-58deg); }
.tall { height: 57px; left: 41%; color: #82e6d1; }
.short { left: 60%; bottom: 22%; color: #ad9bf9; }
.small { width: 26px; height: 25px; left: 24%; bottom: 22%; color: #f4cb7a; }
html[data-theme='Dark'] .lab-catalog { color: #eef1fb; }
html[data-theme='Dark'] .catalog-card { background: #1b2339; border-color: #39415d; }
html[data-theme='Dark'] .catalog-body p { color: #b9c4dc; }
html[data-theme='Dark'] .catalog-action { color: #bcafff; }
@media (max-width: 955px) { .catalog-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 460px) { .catalog-grid { grid-template-columns: 1fr; } }
</style>

// 不完全多视图聚类教学实现：
// K-Means、近邻插补、ACC/NMI/轮廓系数均为浏览器内真实计算；
// 样本为可复现的模拟多视图数据，三阶段过程为教学化动画。

export const DATASETS = {
  blobs: { label: '三团数据', clusters: 3 },
  four: { label: '四类数据', clusters: 4 },
  rings: { label: '环形数据', clusters: 3 }
}

const bigMeans = [[-1.8, -.4], [.7, .65], [.75, -.55], [-.6, 1.35]]

function mulberry32(seed) {
  let state = seed >>> 0
  return function () {
    state |= 0
    state = state + 0x6D2B79F5 | 0
    let t = Math.imul(state ^ state >>> 15, 1 | state)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

// 生成两个相关但坐标不同的视图，聚类数可选
export function generateSamples(seed, clusterCount = 3, dataset = 'blobs') {
  const random = mulberry32(seed)
  const noise = () => (random() + random() + random() - 1.5) * 1.1
  const count = 132
  return Array.from({ length: count }, (_, id) => {
    const group = id % clusterCount
    let centerA
    let centerB
    if (dataset === 'rings') {
      const angle = group / clusterCount * 2 * Math.PI
      centerA = [1.55 * Math.cos(angle), 1.55 * Math.sin(angle)]
      centerB = [1.45 * Math.cos(angle + 0.5), 1.45 * Math.sin(angle + 0.5)]
    } else {
      const base = bigMeans[group % bigMeans.length]
      centerA = [base[0], base[1]]
      centerB = [-base[1] * .9 + .3, base[0] * .9 - .2]
    }
    return {
      id,
      group,
      a: [centerA[0] + noise(), centerA[1] + noise()],
      b: [centerB[0] + noise(), centerB[1] + noise()],
      rank: random()
    }
  })
}

function squaredDistance(vector, center) {
  let sum = 0
  let observed = 0
  vector.forEach((value, dim) => {
    if (value == null || center[dim] == null) return
    sum += (value - center[dim]) ** 2
    observed++
  })
  return sum / Math.max(1, observed)
}

function fitKMeans(vectors, initialCenters, k) {
  const dim = vectors[0].length
  let centers = initialCenters.map(c => [...c])
  let assignments = new Array(vectors.length).fill(-1)
  for (let iteration = 0; iteration < 40; iteration++) {
    const next = vectors.map(vector => {
      const distances = centers.map(center => squaredDistance(vector, center))
      return distances.indexOf(Math.min(...distances))
    })
    if (next.every((group, index) => assignments[index] === group)) break
    assignments = next
    centers = centers.map((center, cluster) => {
      const members = vectors.filter((vector, index) => assignments[index] === cluster)
      return Array.from({ length: dim }, (_, d) => {
        const values = members.map(point => point[d]).filter(value => value != null)
        return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : center[d]
      })
    })
  }
  const inertia = vectors.reduce((sum, vector, i) => sum + squaredDistance(vector, centers[assignments[i]]), 0)
  return { assignments, centers, inertia }
}

function kMeans(vectors, k) {
  let best = { inertia: Infinity }
  for (let attempt = 0; attempt < 12; attempt++) {
    const centers = []
    const used = new Set()
    while (centers.length < k) {
      const index = (attempt * 17 + centers.length * 41) % vectors.length
      if (used.has(index)) { used.add((index + 1) % vectors.length); continue }
      used.add(index)
      centers.push([...vectors[index]])
    }
    const fit = fitKMeans(vectors, centers, k)
    if (fit.inertia < best.inertia) best = fit
  }
  return best
}

// 最佳标签匹配准确率：聚类标签无语义顺序，需在所有排列中取最高一致率
function bestMatchAccuracy(labels, truth, k) {
  const orders = []
  const build = (current, rest) => {
    if (!rest.length) { orders.push(current); return }
    rest.forEach(value => build([...current, value], rest.filter(x => x !== value)))
  }
  build([], Array.from({ length: k }, (_, i) => i))
  let best = 0
  let bestOrder = orders[0]
  for (const order of orders) {
    const score = labels.reduce((sum, label, i) => sum + (truth[i] === order[label] ? 1 : 0), 0) / labels.length
    if (score > best) { best = score; bestOrder = order }
  }
  return { accuracy: best, order: bestOrder }
}

function normalizedMutualInformation(labels, truth) {
  const n = labels.length
  const countA = new Map()
  const countB = new Map()
  const joint = new Map()
  labels.forEach((a, i) => {
    const b = truth[i]
    countA.set(a, (countA.get(a) || 0) + 1)
    countB.set(b, (countB.get(b) || 0) + 1)
    const key = `${a}-${b}`
    joint.set(key, (joint.get(key) || 0) + 1)
  })
  let mi = 0
  for (const [key, count] of joint) {
    const [a, b] = key.split('-').map(Number)
    const pab = count / n
    const pa = countA.get(a) / n
    const pb = countB.get(b) / n
    mi += pab * Math.log2(pab / (pa * pb))
  }
  const entropy = map => [...map.values()].reduce((sum, count) => {
    const p = count / n
    return sum - p * Math.log2(p)
  }, 0)
  const ha = entropy(countA)
  const hb = entropy(countB)
  const denom = (ha + hb) / 2
  return denom > 0 ? mi / denom : 0
}

function silhouetteScore(vectors, labels) {
  const n = vectors.length
  const groups = {}
  labels.forEach((label, i) => { (groups[label] ||= []).push(i) })
  const size = Object.keys(groups).length
  if (size < 2) return 0
  const distance = (i, j) => {
    let sum = 0
    let count = 0
    for (let d = 0; d < vectors[i].length; d++) {
      const x = vectors[i][d]
      const y = vectors[j][d]
      if (x == null || y == null) continue
      sum += (x - y) ** 2
      count++
    }
    return Math.sqrt(sum / Math.max(1, count))
  }
  let total = 0
  for (let i = 0; i < n; i++) {
    const own = groups[labels[i]].filter(j => j !== i)
    const a = own.length ? own.reduce((sum, j) => sum + distance(i, j), 0) / own.length : 0
    let b = Infinity
    for (const [label, members] of Object.entries(groups)) {
      if (Number(label) === labels[i]) continue
      const avg = members.reduce((sum, j) => sum + distance(i, j), 0) / members.length
      b = Math.min(b, avg)
    }
    total += b > a ? (b - a) / Math.max(a, b) : a > b ? (a - b) / Math.max(a, b) : 0
  }
  return total / n
}

// 计算完整聚类结果与各阶段数据快照
export function clusterSamples(samples, missingRate, method, clusterCount, stage = 3) {
  const k = Math.max(2, Math.min(clusterCount, 4))
  const hidden = new Set(
    [...samples].sort((a, b) => a.rank - b.rank)
      .slice(0, Math.round(samples.length * missingRate / 100))
      .map(sample => sample.id)
  )
  const visible = samples.filter(sample => !hidden.has(sample.id))

  // 阶段 1：原始可见视图（缺失直接留空）
  const rawVectors = samples.map(sample => {
    if (method === 'single') return sample.a
    return hidden.has(sample.id) ? [...sample.a, null, null] : [...sample.a, ...sample.b]
  })

  // 阶段 2：近邻插补 / 动态结构学习近似（用可见样本在视图 A 的邻域补全视图 B）
  const filledVectors = samples.map(sample => {
    if (method === 'single') return sample.a
    if (!hidden.has(sample.id)) return [...sample.a, ...sample.b]
    if (method === 'available') return [...sample.a, null, null]
    const neighbors = visible
      .map(point => ({ point, distance: squaredDistance(sample.a, point.a) }))
      .sort((x, y) => x.distance - y.distance).slice(0, 6)
    const total = neighbors.reduce((sum, { distance }) => sum + 1 / (.12 + distance), 0)
    const fill = [0, 1].map(dim => neighbors.reduce(
      (sum, { point, distance }) => sum + point.b[dim] / (.12 + distance), 0
    ) / total)
    return [...sample.a, ...fill]
  })

  // 阶段 3：特征对齐近似——把视图 B 旋转到与视图 A 一致的坐标系后融合
  const angle = -0.55
  const alignedVectors = filledVectors.map((vector, index) => {
    if (vector[2] == null) return vector
    const [x, y] = [vector[2], vector[3]]
    const ax = x * Math.cos(angle) - y * Math.sin(angle) + .25
    const ay = x * Math.sin(angle) + y * Math.cos(angle) + .25
    return [vector[0], vector[1], ax, ay]
  })

  const stageVectors = stage === 0 ? rawVectors : stage === 1 ? filledVectors : alignedVectors
  const fit = kMeans(stageVectors, k)
  const matched = bestMatchAccuracy(fit.assignments, samples.map(s => s.group), k)
  const accuracy = matched.accuracy
  const nmi = normalizedMutualInformation(fit.assignments, samples.map(s => s.group))
  const silhouette = silhouetteScore(stageVectors, fit.assignments)

  const result = samples.map((sample, index) => {
    const vector = stageVectors[index]
    const [x, y] = [vector[0], vector[1]]
    const px = vector[2] == null ? x : (x + vector[2]) / 2
    const py = vector[3] == null ? y : (y + vector[3]) / 2
    return {
      point: [px, py],
      group: matched.order[fit.assignments[index]],
      filled: hidden.has(sample.id) && method !== 'available' && method !== 'single',
      hidden: hidden.has(sample.id),
      id: sample.id
    }
  })

  return {
    hidden,
    visible,
    result,
    accuracy: (accuracy * 100).toFixed(1),
    nmi: nmi.toFixed(2),
    silhouette: silhouette.toFixed(2),
    filledVectors,
    alignedVectors,
    rawVectors,
    stage
  }
}

const meansA = [[-1.7, -.35], [.55, .5], [.65, -.4]]
const meansB = [[-.6, .92], [1.38, .45], [-.1, -1.12]]
const permutations = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]

export function generateSamples(seed) {
  let state = seed
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  function noise() {
    return (random() + random() + random() - 1.5) * 1.15
  }
  return Array.from({ length: 126 }, (_, id) => {
    const group = id % 3
    return {
      id,
      group,
      a: [meansA[group][0] + noise(), meansA[group][1] + noise()],
      b: [meansB[group][0] + noise(), meansB[group][1] + noise()],
      rank: random()
    }
  })
}

function squaredDistance(point, center) {
  let sum = 0
  let observed = 0
  point.forEach((value, dim) => {
    if (value === null || center[dim] === null) return
    sum += (value - center[dim]) ** 2
    observed++
  })
  return sum / Math.max(1, observed)
}

function fitClusters(vectors, initialCenters) {
  const dim = vectors[0].length
  let centers = initialCenters
  let assignments = []
  for (let iteration = 0; iteration < 24; iteration++) {
    const next = vectors.map(vector => {
      const distances = centers.map(center => squaredDistance(vector, center))
      return distances.indexOf(Math.min(...distances))
    })
    if (next.every((group, index) => assignments[index] === group)) break
    assignments = next
    centers = centers.map((center, cluster) => {
      const members = vectors.filter((vector, index) => assignments[index] === cluster)
      return Array.from({ length: dim }, (_, dimension) => {
        const values = members.map(point => point[dimension]).filter(value => value !== null)
        return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : center[dimension]
      })
    })
  }
  const cost = vectors.reduce((sum, vector, index) => sum + squaredDistance(vector, centers[assignments[index]]), 0)
  return { assignments, cost }
}

function kMeans(vectors) {
  let best = { cost: Infinity }
  // Compare deterministic restarts using within-cluster distance, without access to class labels.
  for (let attempt = 0; attempt < 15; attempt++) {
    const centers = [vectors[(attempt * 37) % vectors.length]]
    while (centers.length < 3) {
      const distance = vector => Math.min(...centers.map(center => squaredDistance(vector, center)))
      const ordered = vectors.map(vector => ({ vector, distance: distance(vector) })).sort((a, b) => b.distance - a.distance)
      centers.push(ordered[(attempt * (centers.length + 3)) % 24].vector)
    }
    const fit = fitClusters(vectors, centers)
    if (fit.cost < best.cost) best = fit
  }
  return best.assignments
}

export function clusterSamples(samples, missingRate, method) {
  const hidden = new Set([...samples].sort((a, b) => a.rank - b.rank)
    .slice(0, Math.round(samples.length * missingRate / 100)).map(sample => sample.id))
  const visible = samples.filter(sample => !hidden.has(sample.id))
  const vectors = samples.map(sample => {
    if (method === 'single') return sample.a
    if (!hidden.has(sample.id)) return [...sample.a, ...sample.b]
    if (method === 'available') return [...sample.a, null, null]
    const neighbors = visible
      .map(point => ({ point, distance: squaredDistance(sample.a, point.a) }))
      .sort((a, b) => a.distance - b.distance).slice(0, 4)
    const total = neighbors.reduce((sum, { distance }) => sum + 1 / (.08 + distance), 0)
    const filled = [0, 1].map(dim => neighbors.reduce(
      (sum, { point, distance }) => sum + point.b[dim] / (.08 + distance), 0
    ) / total)
    return [...sample.a, ...filled]
  })
  const assignments = kMeans(vectors)
  const options = permutations.map(order => ({
    order,
    score: samples.filter((sample, index) => sample.group === order[assignments[index]]).length
  }))
  const best = options.reduce((left, right) => left.score >= right.score ? left : right)
  const result = samples.map((sample, index) => {
    const [x, y, otherX, otherY] = vectors[index]
    return {
      point: otherX == null ? [x, y] : [(x + otherX) / 2, (y + otherY) / 2],
      group: best.order[assignments[index]],
      filled: hidden.has(sample.id) && method === 'filled'
    }
  })
  return { hidden, visible, result, accuracy: (100 * best.score / samples.length).toFixed(1) }
}

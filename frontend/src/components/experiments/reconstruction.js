// 三维场景重建教学实现：
// 场景为程序化生成的教学几何（非真实采集数据集）；
// 针孔相机投影、深度反投影、点云融合为真实公式计算；
// 相机轨迹为预设路径，2D 高斯溅射以椭圆动画示意。

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const normalize = v => {
  const len = Math.hypot(...v) || 1
  return v.map(value => value / len)
}

const palette = {
  floor: [.38, .49, .68],
  wall: [.55, .62, .76],
  desk: [.92, .63, .32],
  board: [.32, .82, .7],
  cabinet: [.63, .52, .94],
  window: [.42, .68, .98],
  tree: [.36, .8, .55],
  building: [.72, .72, .82]
}

// 三个教学场景：教室、实验室、校园建筑
export const SCENES = {
  classroom: {
    label: '教室',
    target: [0, .75, 0],
    radius: 6.2,
    boxes: [
      { min: [-2.1, -.15, -1.8], max: [2.1, 0, 1.8], color: palette.floor },
      { min: [-2.1, 0, -1.8], max: [-2.05, 2.1, 1.8], color: palette.wall },
      { min: [-2.1, 0, -1.8], max: [2.1, 2.1, -1.75], color: palette.wall },
      { min: [-1.6, 1.2, -1.72], max: [1.6, 1.95, -1.68], color: palette.board },
      { min: [-1.5, 0, -.3], max: [-.75, .78, .35], color: palette.desk },
      { min: [.1, 0, -.3], max: [.85, .78, .35], color: palette.desk },
      { min: [-1.5, 0, .95], max: [-.75, .78, 1.6], color: palette.desk },
      { min: [1.25, 0, -.4], max: [1.85, 1.5, .3], color: palette.cabinet }
    ]
  },
  laboratory: {
    label: '实验室',
    target: [0, .8, 0],
    radius: 6.4,
    boxes: [
      { min: [-2.2, -.15, -1.9], max: [2.2, 0, 1.9], color: palette.floor },
      { min: [-2.2, 0, -1.9], max: [2.2, 2.2, -1.85], color: palette.wall },
      { min: [-1.9, 0, -1.2], max: [-.5, 1.0, -.3], color: palette.cabinet },
      { min: [.5, 0, -1.2], max: [1.9, .95, -.3], color: palette.cabinet },
      { min: [-1.8, .95, -1.18], max: [-.6, 1.75, -1.12], color: palette.window },
      { min: [-1.3, 0, .45], max: [1.3, .82, 1.25], color: palette.desk },
      { min: [-.7, .82, .6], max: [.15, 1.35, 1.0], color: palette.board },
      { min: [.4, .82, .6], max: [1.1, 1.2, 1.0], color: palette.desk }
    ]
  },
  campus: {
    label: '校园建筑',
    target: [0, 1.05, 0],
    radius: 8.2,
    boxes: [
      { min: [-3, -.15, -2.6], max: [3, 0, 2.6], color: palette.floor },
      { min: [-1.8, 0, -.9], max: [1.8, 2.6, .9], color: palette.building },
      { min: [-2.1, 0, -.9], max: [-1.8, .5, .9], color: palette.building },
      { min: [-.75, 0, -1.12], max: [.75, 1.4, -1.08], color: palette.window },
      { min: [-.6, 0, -1.08], max: [.6, 1.3, .1], color: palette.window },
      { min: [-2.6, 0, 1.3], max: [-1.9, 1.5, 2.0], color: palette.tree },
      { min: [2.0, 0, 1.2], max: [2.8, 1.7, 2.1], color: palette.tree },
      { min: [2.2, 0, -2.0], max: [2.7, 1.1, -1.5], color: palette.cabinet }
    ]
  }
}

export const captureAngles = [-18, 32, 84, 138, 192, 246, 300, 344]
export const frameWidth = 208
export const frameHeight = 140
const captureFocal = 182

export function makeCamera(angle, elevation, radius = 5.8, target = [0, .7, 0]) {
  const radians = angle * Math.PI / 180
  const inclination = elevation * Math.PI / 180
  const position = [
    target[0] + radius * Math.cos(inclination) * Math.sin(radians),
    target[1] + radius * Math.sin(inclination),
    target[2] + radius * Math.cos(inclination) * Math.cos(radians)
  ]
  const forward = normalize(subtract(target, position))
  const right = normalize(cross(forward, [0, 1, 0]))
  const up = cross(right, forward)
  return { position, right, up, forward }
}

export function project(camera, point, width, height, focal) {
  const offset = subtract(point, camera.position)
  const depth = dot(offset, camera.forward)
  if (depth <= 0.05) return [width / 2, height / 2, 0.05]
  return [width / 2 + focal * dot(offset, camera.right) / depth, height / 2 - focal * dot(offset, camera.up) / depth, depth]
}

function ray(camera, u, v) {
  const x = (u + .5 - frameWidth / 2) / captureFocal
  const y = (frameHeight / 2 - v - .5) / captureFocal
  return camera.forward.map((value, dim) => value + x * camera.right[dim] + y * camera.up[dim])
}

function intersectBox(origin, direction, box) {
  let near = 0
  let far = Infinity
  let face = 0
  for (let dim = 0; dim < 3; dim++) {
    if (Math.abs(direction[dim]) < 1e-8) {
      if (origin[dim] < box.min[dim] || origin[dim] > box.max[dim]) return null
      continue
    }
    const a = (box.min[dim] - origin[dim]) / direction[dim]
    const b = (box.max[dim] - origin[dim]) / direction[dim]
    const start = Math.min(a, b)
    if (start > near) { near = start; face = dim }
    far = Math.min(far, Math.max(a, b))
    if (far < near) return null
  }
  return { depth: near, face, sign: Math.sign(-direction[face]) }
}

export function captureFrame(angle, sceneKey) {
  const scene = SCENES[sceneKey] || SCENES.classroom
  const camera = makeCamera(angle, 20, scene.radius, scene.target)
  const pixels = []
  for (let v = 0; v < frameHeight; v++) {
    for (let u = 0; u < frameWidth; u++) {
      const direction = ray(camera, u, v)
      let closest
      for (const box of scene.boxes) {
        const hit = intersectBox(camera.position, direction, box)
        if (hit && (!closest || hit.depth < closest.depth)) closest = { ...hit, color: box.color }
      }
      if (!closest) continue
      const { depth, face, sign, color } = closest
      const shade = face === 1 ? 1 : .74 + face * .066 + sign * .035
      pixels.push({ u, v, depth, face, color: color.map(value => Math.round(value * shade * 255)) })
    }
  }
  return { camera, pixels }
}

export function mergeFrame(points, { camera, pixels }) {
  const merged = new Map(points)
  for (const { u, v, depth, color, face } of pixels) {
    const direction = ray(camera, u, v)
    const position = camera.position.map((value, dim) => value + depth * direction[dim])
    const key = position.map(value => Math.round(value / .05)).join(',')
    if (!merged.has(key)) merged.set(key, { position, color: `rgb(${color.join(',')})`, face })
  }
  return merged
}

// 估计场景覆盖度：当前点云覆盖的空间网格占完整重建覆盖网格的比例
export function coverageOf(points, sceneKey) {
  const scene = SCENES[sceneKey] || SCENES.classroom
  const xs = scene.boxes.flatMap(b => [b.min[0], b.max[0]])
  const zs = scene.boxes.flatMap(b => [b.min[2], b.max[2]])
  const spanX = Math.max(...xs) - Math.min(...xs) || 1
  const spanZ = Math.max(...zs) - Math.min(...zs) || 1
  const bins = new Set()
  for (const { position } of points.values()) {
    const bx = Math.floor((position[0] - Math.min(...xs)) / spanX * 10)
    const bz = Math.floor((position[2] - Math.min(...zs)) / spanZ * 10)
    bins.add(`${bx},${bz}`)
  }
  return bins.size
}

export function coveragePercent(currentBins, fullBins) {
  if (!fullBins) return 0
  return Math.min(100, Math.round(currentBins / fullBins * 100))
}

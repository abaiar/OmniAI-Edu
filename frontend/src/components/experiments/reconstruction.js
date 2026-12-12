const boxes = [
  { min: [-1.7, -.16, -1.28], max: [1.7, 0, 1.28], color: [.38, .49, .68] },
  { min: [-1.15, 0, -.43], max: [-.4, .82, .48], color: [.99, .64, .29] },
  { min: [-.38, 0, -.67], max: [.49, 1.56, .23], color: [.36, .86, .74] },
  { min: [.58, 0, -.54], max: [1.24, 1.03, .36], color: [.67, .54, .98] },
  { min: [-.13, 0, .46], max: [.55, .49, .99], color: [.38, .64, .98] },
  { min: [-.19, 1.56, -.42], max: [.33, 1.73, .0], color: [.72, .97, .88] }
]

export const captureAngles = [-12, 43, 99, 154, 210, 266, 316]
export const frameWidth = 192
export const frameHeight = 132
const captureFocal = 175

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const normalize = vector => {
  const length = Math.hypot(...vector)
  return vector.map(value => value / length)
}

export function makeCamera(angle, elevation, radius = 5.1) {
  const radians = angle * Math.PI / 180
  const inclination = elevation * Math.PI / 180
  const target = [0, .6, 0]
  const position = [
    radius * Math.cos(inclination) * Math.sin(radians),
    target[1] + radius * Math.sin(inclination),
    radius * Math.cos(inclination) * Math.cos(radians)
  ]
  const forward = normalize(subtract(target, position))
  const right = normalize(cross(forward, [0, 1, 0]))
  const up = cross(right, forward)
  return { position, right, up, forward }
}

export function project(camera, point, width, height, focal) {
  const offset = subtract(point, camera.position)
  const depth = dot(offset, camera.forward)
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
    if (start > near) {
      near = start
      face = dim
    }
    far = Math.min(far, Math.max(a, b))
    if (far < near) return null
  }
  return { depth: near, face, sign: Math.sign(-direction[face]) }
}

// An RGB-D frame stores only the visible surface color and depth for each pixel.
export function captureFrame(angle) {
  const camera = makeCamera(angle, 20)
  const pixels = []
  for (let v = 0; v < frameHeight; v++) {
    for (let u = 0; u < frameWidth; u++) {
      const direction = ray(camera, u, v)
      let closest
      for (const box of boxes) {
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
    // Back-project the pixel at its measured depth using the known camera pose.
    const position = camera.position.map((value, dim) => value + depth * direction[dim])
    const key = position.map(value => Math.round(value / .045)).join(',')
    if (!merged.has(key)) merged.set(key, { position, color: `rgb(${color.join(',')})`, face })
  }
  return merged
}

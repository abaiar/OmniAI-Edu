// 图像配准算法：单应性估计(DLT)、Harris 角点检测、多阶段由粗到细求解、图像重采样。
// 说明：角点检测、DLT 矩阵求解、图像重采样、误差与相似度计算均为真实算法；
//      对应点由"用户施加的模拟变换"生成，属于教学模拟，非真实图像对标注。

export function estimateTransform(source, target, affine = false) {
  const dimensions = affine ? 6 : 8
  const equations = source.slice(0, dimensions / 2).flatMap(([x, y], index) => {
    const [u, v] = target[index]
    const rowX = [x, y, 1, 0, 0, 0]
    const rowY = [0, 0, 0, x, y, 1]
    if (!affine) {
      rowX.push(-u * x, -u * y)
      rowY.push(-v * x, -v * y)
    }
    return [[...rowX, u], [...rowY, v]]
  })

  for (let column = 0; column < dimensions; column++) {
    let pivot = column
    for (let row = column + 1; row < dimensions; row++) {
      if (Math.abs(equations[row][column]) > Math.abs(equations[pivot][column])) pivot = row
    }
    const current = equations[pivot]
    equations[pivot] = equations[column]
    equations[column] = current
    const scale = current[column]
    if (Math.abs(scale) < 1e-12) continue
    for (let i = column; i <= dimensions; i++) current[i] /= scale
    for (let row = 0; row < dimensions; row++) {
      if (row === column) continue
      const factor = equations[row][column]
      for (let i = column; i <= dimensions; i++) equations[row][i] -= factor * current[i]
    }
  }
  const result = equations.map(row => row[dimensions])
  return affine ? [...result, 0, 0, 1] : [...result, 1]
}

export function identityMatrix() {
  return [1, 0, 0, 0, 1, 0, 0, 0, 1]
}

// 求 3×3 单应性矩阵的逆，用于把待配准图坐标映射回参考图坐标
export function invertMatrix(matrix) {
  const [a, b, c, d, e, f, g, h, i] = matrix
  const A = e * i - f * h
  const B = -(d * i - f * g)
  const C = d * h - e * g
  const D = -(b * i - c * h)
  const E = a * i - c * g
  const F = -(a * h - b * g)
  const G = b * f - c * e
  const H = -(a * f - c * d)
  const I = a * e - b * d
  const det = a * A + b * B + c * C || 1
  // 伴随矩阵是余子式矩阵的转置
  return [A / det, D / det, G / det, B / det, E / det, H / det, C / det, F / det, I / det]
}

export function transformPoint(matrix, [x, y]) {
  const divisor = matrix[6] * x + matrix[7] * y + matrix[8]
  return [
    (matrix[0] * x + matrix[1] * y + matrix[2]) / divisor,
    (matrix[3] * x + matrix[4] * y + matrix[5]) / divisor
  ]
}

// 由用户参数生成四个角点（归一化坐标），描述"待配准图"相对参考图的空间变化
export function cornersFromParams({ rotation = 0, translateX = 0, translateY = 0, scale = 100, perspectiveX = 0, perspectiveY = 0 }) {
  const s = scale / 100
  const angle = rotation * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const tx = translateX / 100
  const ty = translateY / 100
  const px = perspectiveX / 100
  const py = perspectiveY / 100
  return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => {
    let nx = 0.5 + (x - 0.5) * s
    let ny = 0.5 + (y - 0.5) * s
    const rx = 0.5 + (nx - 0.5) * cos - (ny - 0.5) * sin
    const ry = 0.5 + (nx - 0.5) * sin + (ny - 0.5) * cos
    nx = rx + tx
    ny = ry + ty
    // 透视项：越靠近图像边缘偏移越大，模拟斜视造成的近大远小
    nx += px * (y - 0.5)
    ny += py * (x - 0.5)
    return [nx, ny]
  })
}

// 矩阵线性插值（教学模拟：展示由粗到细逐步修正的过程）
export function blendMatrices(a, b, t) {
  return a.map((value, index) => value + (b[index] - value) * t)
}

export function warpImage(source, output, matrix) {
  const { width, height, data } = source
  const maxX = width - 1
  const maxY = height - 1
  const [a, b, c, d, e, f, g, h, i] = matrix
  for (let row = 0; row < height; row++) {
    const y = row / maxY
    for (let column = 0; column < width; column++) {
      const x = column / maxX
      const divisor = g * x + h * y + i
      let u = (a * x + b * y + c) / divisor
      let v = (d * x + e * y + f) / divisor
      const index = 4 * (row * width + column)
      if (u < -1e-7 || u > 1 + 1e-7 || v < -1e-7 || v > 1 + 1e-7) {
        const shade = (Math.floor(row / 16) + Math.floor(column / 16)) % 2
        output.data[index] = 17 + 6 * shade
        output.data[index + 1] = 27 + 7 * shade
        output.data[index + 2] = 44 + 9 * shade
        output.data[index + 3] = 255
        continue
      }
      u = Math.max(0, Math.min(maxX, u * maxX))
      v = Math.max(0, Math.min(maxY, v * maxY))
      const left = Math.floor(u)
      const top = Math.floor(v)
      const right = Math.min(left + 1, maxX)
      const bottom = Math.min(top + 1, maxY)
      const dx = u - left
      const dy = v - top
      for (let channel = 0; channel < 3; channel++) {
        const upper = data[4 * (top * width + left) + channel] * (1 - dx) + data[4 * (top * width + right) + channel] * dx
        const lower = data[4 * (bottom * width + left) + channel] * (1 - dx) + data[4 * (bottom * width + right) + channel] * dx
        output.data[index + channel] = upper * (1 - dy) + lower * dy
      }
      output.data[index + 3] = 255
    }
  }
}

// Harris 角点检测（真实算法）：返回归一化坐标数组
export function harrisCorners(imageData, maxCount = 24) {
  const { width, height, data } = imageData
  const gray = new Float32Array(width * height)
  for (let i = 0; i < gray.length; i++) {
    const o = i * 4
    gray[i] = (data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114) / 255
  }
  const gx = new Float32Array(gray.length)
  const gy = new Float32Array(gray.length)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x
      gx[idx] = gray[idx - width + 1] - gray[idx - width - 1]
        + 2 * (gray[idx + 1] - gray[idx - 1])
        + gray[idx + width + 1] - gray[idx + width - 1]
      gy[idx] = gray[idx + width - 1] - gray[idx - width - 1]
        + 2 * (gray[idx + width] - gray[idx - width])
        + gray[idx + width + 1] - gray[idx - width + 1]
    }
  }
  const responses = new Float32Array(gray.length)
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      let ix2 = 0, iy2 = 0, ixy = 0
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const idx = (y + dy) * width + (x + dx)
          ix2 += gx[idx] * gx[idx]
          iy2 += gy[idx] * gy[idx]
          ixy += gx[idx] * gy[idx]
        }
      }
      const det = ix2 * iy2 - ixy * ixy
      const trace = ix2 + iy2
      responses[y * width + x] = det - 0.06 * trace * trace
    }
  }
  let maxResponse = 0
  for (let i = 0; i < responses.length; i++) maxResponse = Math.max(maxResponse, responses[i])
  const threshold = Math.max(1e-6, maxResponse * 0.04)
  const candidates = []
  for (let y = 4; y < height - 4; y++) {
    for (let x = 4; x < width - 4; x++) {
      const idx = y * width + x
      const r = responses[idx]
      if (r < threshold) continue
      let isMax = true
      for (let dy = -2; dy <= 2 && isMax; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx === 0 && dy === 0) continue
          if (responses[(y + dy) * width + (x + dx)] > r) { isMax = false; break }
        }
      }
      if (isMax) candidates.push({ x: x / (width - 1), y: y / (height - 1), score: r })
    }
  }
  candidates.sort((a, b) => b.score - a.score)
  const picked = []
  const minDist = 0.075
  for (const point of candidates) {
    if (picked.length >= maxCount) break
    if (point.x < 0.06 || point.x > 0.94 || point.y < 0.08 || point.y > 0.92) continue
    if (picked.some(p => Math.hypot(p.x - point.x, p.y - point.y) < minDist)) continue
    picked.push([point.x, point.y])
  }
  return picked
}

// 计算两幅图像在重叠区域内的像素相似度（真实计算）
export function overlapSimilarity(source, warped, matrix) {
  const { width, height, data } = source
  let total = 0
  let count = 0
  for (let y = 6; y < height - 6; y += 4) {
    for (let x = 6; x < width - 6; x += 4) {
      const nx = x / (width - 1)
      const ny = y / (height - 1)
      const [u, v] = transformPoint(matrix, [nx, ny])
      if (u < 0 || u > 1 || v < 0 || v > 1) continue
      const sx = Math.min(width - 1, Math.round(u * (width - 1)))
      const sy = Math.min(height - 1, Math.round(v * (height - 1)))
      const idxA = 4 * (y * width + x)
      const idxB = 4 * (sy * width + sx)
      const diff = Math.abs(data[idxA] - warped.data[idxB])
        + Math.abs(data[idxA + 1] - warped.data[idxB + 1])
        + Math.abs(data[idxA + 2] - warped.data[idxB + 2])
      total += diff / 3
      count++
    }
  }
  return count ? Math.max(0, 100 * (1 - total / count / 255)) : 0
}

export function meanCornerError(pointsA, pointsB, width, height) {
  if (!pointsA.length) return 0
  const total = pointsA.reduce((sum, point, index) => {
    const [x, y] = point
    const [u, v] = pointsB[index]
    return sum + Math.hypot((x - u) * (width - 1), (y - v) * (height - 1))
  }, 0)
  return total / pointsA.length
}

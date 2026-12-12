// All point coordinates are normalized to the image width and height.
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

export function transformPoint(matrix, [x, y]) {
  const divisor = matrix[6] * x + matrix[7] * y + matrix[8]
  return [
    (matrix[0] * x + matrix[1] * y + matrix[2]) / divisor,
    (matrix[3] * x + matrix[4] * y + matrix[5]) / divisor
  ]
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

// Deteksi kotak putih atau area transparan (lubang bingkai PNG) dari titik klik.
export function detectLightOrTransparentBox(
  imageData,
  clickX,
  clickY,
) {
  const { data, width, height } = imageData
  const sx = Math.floor(clickX)
  const sy = Math.floor(clickY)

  if (sx < 0 || sy < 0 || sx >= width || sy >= height) {
    return { ok: false, reason: 'out-of-bounds' }
  }

  const startIdx = (sy * width + sx) * 4
  const r0 = data[startIdx]
  const g0 = data[startIdx + 1]
  const b0 = data[startIdx + 2]
  const a0 = data[startIdx + 3]

  const isTransparentMode = a0 < 40
  const isWhiteMode =
    !isTransparentMode && r0 >= 220 && g0 >= 220 && b0 >= 220

  if (!isTransparentMode && !isWhiteMode) {
    return { ok: false, reason: 'not-light' }
  }

  const matches = (offset) => {
    const a = data[offset + 3]
    if (isTransparentMode) {
      return a < 40
    }
    if (a < 40) return false
    const r = data[offset]
    const g = data[offset + 1]
    const b = data[offset + 2]
    return (
      r >= 215 &&
      g >= 215 &&
      b >= 215 &&
      Math.abs(r - r0) <= 35 &&
      Math.abs(g - g0) <= 35 &&
      Math.abs(b - b0) <= 35
    )
  }

  const total = width * height
  const visited = new Uint8Array(total)
  const queue = new Int32Array(total)
  let head = 0
  let tail = 0

  const startPos = sy * width + sx
  visited[startPos] = 1
  queue[tail++] = startPos

  let minX = sx
  let maxX = sx
  let minY = sy
  let maxY = sy

  while (head < tail) {
    const pos = queue[head++]
    const x = pos % width
    const y = (pos - x) / width

    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y

    if (x > 0) {
      const n = pos - 1
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1
        queue[tail++] = n
      }
    }
    if (x + 1 < width) {
      const n = pos + 1
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1
        queue[tail++] = n
      }
    }
    if (y > 0) {
      const n = pos - width
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1
        queue[tail++] = n
      }
    }
    if (y + 1 < height) {
      const n = pos + width
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1
        queue[tail++] = n
      }
    }
  }

  const boxW = maxX - minX + 1
  const boxH = maxY - minY + 1

  if (boxW < 8 || boxH < 8) {
    return { ok: false, reason: 'too-small' }
  }
  if (boxW >= width * 0.9 && boxH >= height * 0.9) {
    return { ok: false, reason: 'too-large' }
  }

  return {
    ok: true,
    x: minX,
    y: minY,
    width: boxW,
    height: boxH,
    mode: isTransparentMode ? 'transparent' : 'white',
  }
}

// Hitung posisi duplikat dengan ukuran persis sama (prioritas tepat di bawah slot asal).
export function computeDuplicateSlotRect(
  source,
  nativeWidth,
  nativeHeight,
) {
  const width = Math.max(30, Math.round(source.width))
  const height = Math.max(30, Math.round(source.height))
  const gap = Math.max(12, Math.round(height * 0.08))

  const belowY = Math.round(source.y + height + gap)
  if (belowY + height <= nativeHeight) {
    return {
      x: Math.max(
        0,
        Math.min(Math.round(source.x), Math.max(0, nativeWidth - width)),
      ),
      y: belowY,
      width,
      height,
    }
  }

  const rightX = Math.round(source.x + width + gap)
  if (rightX + width <= nativeWidth) {
    return {
      x: rightX,
      y: Math.max(
        0,
        Math.min(Math.round(source.y), Math.max(0, nativeHeight - height)),
      ),
      width,
      height,
    }
  }

  const step = Math.max(16, Math.round(Math.min(width, height) * 0.15))
  return {
    x: Math.max(
      0,
      Math.min(Math.round(source.x + step), Math.max(0, nativeWidth - width)),
    ),
    y: Math.max(
      0,
      Math.min(Math.round(source.y + step), Math.max(0, nativeHeight - height)),
    ),
    width,
    height,
  }
}

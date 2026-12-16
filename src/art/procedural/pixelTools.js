// Pincéis de pixel art. O canvas suaviza bordas de arcos e linhas por conta
// própria, então desenhamos tudo com retângulos alinhados na grade.

export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export function rect(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}

export function dot(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

// Elipse preenchida linha por linha, sem suavização.
export function ellipse(ctx, centerX, centerY, radiusX, radiusY, color) {
  ctx.fillStyle = color;
  for (let y = Math.floor(centerY - radiusY); y <= Math.ceil(centerY + radiusY); y++) {
    const normalizedY = (y + 0.5 - centerY) / radiusY;
    if (Math.abs(normalizedY) >= 1) continue;
    const half = radiusX * Math.sqrt(1 - normalizedY * normalizedY);
    const left = Math.round(centerX - half);
    const right = Math.round(centerX + half);
    ctx.fillRect(left, y, right - left, 1);
  }
}

// Linha com espessura, carimbando quadrados pelo caminho.
export function line(ctx, x0, y0, x1, y1, thickness, color) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  const size = Math.max(1, Math.round(thickness));
  ctx.fillStyle = color;
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = y0 + ((y1 - y0) * i) / steps;
    ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }
}

// Espalha pontinhos de textura.
export function speckle(ctx, random, width, height, colors, count) {
  for (let i = 0; i < count; i++) {
    dot(ctx, random.int(0, width - 1), random.int(0, height - 1), random.pick(colors));
  }
}

// Contorno automático: todo pixel vazio vizinho de um pixel cheio vira contorno.
export function outline(canvas, color) {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d');
  const { data } = ctx.getImageData(0, 0, width, height);
  const isFilled = (x, y) =>
    x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 0;

  ctx.fillStyle = color;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isFilled(x, y)) continue;
      if (isFilled(x - 1, y) || isFilled(x + 1, y) || isFilled(x, y - 1) || isFilled(x, y + 1)) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

// Chama de fogo. O quadro desloca as ondas, e 4 quadros fecham um ciclo.
export function flame(ctx, centerX, baseY, width, height, frame, colors) {
  const layers = [
    { color: colors[0], size: 1 },
    { color: colors[1], size: 0.68 },
    { color: colors[2], size: 0.36 },
  ];
  const phase = (frame * Math.PI) / 2;

  for (const layer of layers) {
    const layerHeight = Math.max(1, Math.round(height * layer.size));
    for (let i = 0; i < layerHeight; i++) {
      const t = i / layerHeight; // 0 na base, 1 na ponta
      const wobble = 1 + 0.22 * Math.sin(phase + i * 0.9);
      const half = (width / 2) * layer.size * Math.pow(1 - t, 0.75) * wobble;
      const sway = Math.sin(phase + t * 4) * t * 2;
      rect(ctx, centerX + sway - half, baseY - i, Math.max(1, half * 2), 1, layer.color);
    }
  }
}

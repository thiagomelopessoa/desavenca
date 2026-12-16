// Transforma os pixels de uma imagem qualquer em pixel art pequena.
// Tudo aqui trabalha com arrays RGBA, o formato do getImageData.

const ALPHA_VISIBLE = 16;

// Menor retângulo com algo visível. Cortar a margem vazia faz o personagem
// ocupar a grade toda. Devolve null se a imagem for toda transparente.
export function findVisibleBounds({ data, width, height }) {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < ALPHA_VISIBLE) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

// Tamanho final que cabe em "size" sem distorcer. Imagens menores que a grade
// só aumentam por números inteiros, para não deformar pixel art pronta.
export function fitInside({ width, height }, size) {
  const scale = Math.min(size / width, size / height);
  const finalScale = scale >= 1 ? Math.floor(scale) : scale;
  return {
    width: Math.max(1, Math.round(width * finalScale)),
    height: Math.max(1, Math.round(height * finalScale)),
  };
}

// Reduz fazendo a média de cada bloco. Devolve [r, g, b] ou null por pixel.
export function downscale({ data, width }, bounds, target) {
  const result = [];
  for (let y = 0; y < target.height; y++) {
    const top = bounds.y + Math.floor((y * bounds.height) / target.height);
    const bottom = bounds.y + Math.ceil(((y + 1) * bounds.height) / target.height);
    for (let x = 0; x < target.width; x++) {
      const left = bounds.x + Math.floor((x * bounds.width) / target.width);
      const right = bounds.x + Math.ceil(((x + 1) * bounds.width) / target.width);

      const sum = [0, 0, 0];
      let alphaSum = 0;
      for (let sourceY = top; sourceY < bottom; sourceY++) {
        for (let sourceX = left; sourceX < right; sourceX++) {
          const index = (sourceY * width + sourceX) * 4;
          const alpha = data[index + 3];
          // Peso pela transparência: pixel invisível não escurece a borda.
          for (let channel = 0; channel < 3; channel++) sum[channel] += data[index + channel] * alpha;
          alphaSum += alpha;
        }
      }
      const averageAlpha = alphaSum / ((bottom - top) * (right - left));
      result.push(averageAlpha < 128 ? null : sum.map((value) => Math.round(value / alphaSum)));
    }
  }
  return result;
}

// Canal (0 = r, 1 = g, 2 = b) em que as cores do grupo mais variam.
function findWidestChannel(colors, indexes) {
  let widest = { channel: 0, range: -1 };
  for (let channel = 0; channel < 3; channel++) {
    const values = indexes.map((index) => colors[index][channel]);
    const range = Math.max(...values) - Math.min(...values);
    if (range > widest.range) widest = { channel, range };
  }
  return widest;
}

// Quantização por corte na mediana (median cut): começa com um grupo com todas
// as cores e divide sempre o grupo mais variado ao meio, até ter maxColors
// grupos. Cada pixel recebe a cor média do grupo dele.
export function quantize(colors, maxColors) {
  const visible = colors.flatMap((color, index) => (color ? [index] : []));
  const uniqueCount = new Set(visible.map((index) => colors[index].join())).size;
  if (uniqueCount <= maxColors) return colors; // já tem poucas cores: não mexe

  const groups = [visible];
  while (groups.length < maxColors) {
    const measured = groups.map((indexes) => ({ indexes, ...findWidestChannel(colors, indexes) }));
    const chosen = measured.reduce((best, group) => (group.range > best.range ? group : best));
    if (chosen.range === 0) break;

    const sorted = chosen.indexes.toSorted((a, b) => colors[a][chosen.channel] - colors[b][chosen.channel]);
    const middle = Math.floor(sorted.length / 2);
    groups.splice(groups.indexOf(chosen.indexes), 1, sorted.slice(0, middle), sorted.slice(middle));
  }

  const result = [...colors];
  for (const indexes of groups) {
    const average = [0, 1, 2].map((channel) =>
      Math.round(indexes.reduce((sum, index) => sum + colors[index][channel], 0) / indexes.length),
    );
    for (const index of indexes) result[index] = average;
  }
  return result;
}

export const toHex = ([r, g, b]) =>
  `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;

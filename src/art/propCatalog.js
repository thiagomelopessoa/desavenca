// Catálogo de objetos: tudo que fica em pé (ou jogado) sobre o chão.
//
// width/height: tamanho do desenho em pixels.
// footprint:    células que o objeto ocupa no chão, [largura, altura].
// solid:        bloqueia a passagem.
// flat:         fica rente ao chão, sempre atrás do jogador.
// columns:      quantas colunas na folha (variantes ou quadros).
// fps:          se existir, as colunas são quadros de animação.
// light:        luz que o objeto emite; offsetY é a altura acima da base.
//
// Layout da folha: um objeto por linha, empilhados na ordem desta lista.

const PROP_LIST = [
  { name: 'deadTree', width: 32, height: 48, footprint: [1, 1], solid: true, columns: 3 },
  { name: 'twistedTree', width: 48, height: 64, footprint: [1, 1], solid: true, columns: 3 },
  {
    name: 'house', width: 80, height: 80, footprint: [5, 3], solid: true, columns: 2,
    light: { radius: 44, color: '#e2a24a', offsetY: 14, strength: 0.75 },
  },
  { name: 'well', width: 32, height: 32, footprint: [2, 1], solid: true, columns: 1 },
  {
    name: 'bonfire', width: 32, height: 40, footprint: [1, 1], solid: true, columns: 4, fps: 8,
    light: { radius: 118, color: '#ff8a34', offsetY: 10, strength: 1 },
  },
  { name: 'fence', width: 16, height: 16, footprint: [1, 1], solid: true, columns: 1 },
  { name: 'grave', width: 16, height: 24, footprint: [1, 1], solid: true, columns: 3 },
  {
    name: 'crypt', width: 64, height: 64, footprint: [4, 2], solid: true, columns: 1,
    light: { radius: 40, color: '#8a5cff', offsetY: 8, strength: 0.7 },
  },
  {
    name: 'torchPost', width: 16, height: 40, footprint: [1, 1], solid: true, columns: 4, fps: 8,
    light: { radius: 66, color: '#ff9a3c', offsetY: 28, strength: 0.95 },
  },
  {
    name: 'wallTorch', width: 16, height: 24, footprint: [1, 1], solid: true, columns: 4, fps: 8,
    light: { radius: 68, color: '#ff9a3c', offsetY: 12, strength: 0.95 },
  },
  { name: 'bones', width: 16, height: 16, footprint: [1, 1], flat: true, columns: 3 },
  { name: 'skullPile', width: 16, height: 16, footprint: [1, 1], solid: true, columns: 2 },
  { name: 'coffin', width: 16, height: 32, footprint: [1, 2], solid: true, columns: 2 },
  { name: 'rock', width: 16, height: 16, footprint: [1, 1], solid: true, columns: 3 },
  {
    name: 'mushroom', width: 16, height: 16, footprint: [1, 1], flat: true, columns: 2,
    light: { radius: 22, color: '#7fae4a', offsetY: 6, strength: 0.6, steady: true },
  },
  { name: 'deadBush', width: 16, height: 16, footprint: [1, 1], flat: true, columns: 3 },
  { name: 'pillar', width: 16, height: 40, footprint: [1, 1], solid: true, columns: 2 },
  {
    name: 'altar', width: 32, height: 32, footprint: [2, 1], solid: true, columns: 4, fps: 8,
    light: { radius: 58, color: '#d8324a', offsetY: 18, strength: 0.9 },
  },
  { name: 'barrel', width: 16, height: 24, footprint: [1, 1], solid: true, columns: 1 },
];

let nextRowY = 0;

export const PROPS = PROP_LIST.map((prop, index) => {
  const entry = { ...prop, id: index + 1, sheetY: nextRowY };
  nextRowY += prop.height;
  return entry;
});

export const PROP_SHEET_SIZE = {
  width: Math.max(...PROPS.map((prop) => prop.width * prop.columns)),
  height: nextRowY,
};

const propsById = new Map(PROPS.map((prop) => [prop.id, prop]));
const propsByName = new Map(PROPS.map((prop) => [prop.name, prop]));

export const getProp = (id) => propsById.get(id);
export const getPropByName = (name) => propsByName.get(name);

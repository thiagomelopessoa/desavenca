# Desavença

Mundo virtual 2D em pixel art com tema dark fantasy, inspirado no Gather Town. O objetivo final é que cada pessoa entre com um avatar que ela mesma desenhou, ande pelos mapas, converse por voz e compartilhe a tela.

Feito com JavaScript puro e Canvas 2D, sem engine e sem framework de interface.

## Situação

| Fase | Conteúdo | Estado |
|---|---|---|
| 1 | Mundo single player: três mapas, portais, colisão, luz e névoa | Pronta |
| 2 | Editor de avatar 32x32, com importação de imagem | Pronta |
| 3 | Multiplayer com Firebase Realtime Database | A fazer |
| 4 | Voz por proximidade com WebRTC (PeerJS) | A fazer |
| 5 | Compartilhamento de tela | A fazer |

## Como rodar

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço que aparecer no terminal, normalmente `http://localhost:5173`. Ande com WASD ou com as setas.

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Testa colisão, editor, nomes e a integridade dos mapas |
| `npm run build` | Gera a versão final em `dist/` |
| `npm run preview` | Abre a versão final localmente |
| `npm run maps` | Recria os mapas do zero (**sobrescreve** `src/maps/*.json`) |

## Os mapas

- **Vila Amaldiçoada**: a praça da fogueira, casas, um lago e o cemitério.
- **Floresta Sombria**: trilha entre árvores mortas e pântanos. Algo observa do escuro.
- **Catacumbas**: salas de pedra iluminadas por tochas.

Os portais ligam os três em um triângulo.

## Como funciona

- **Resolução baixa, escala inteira.** O jogo é desenhado em cerca de 480x270 e ampliado por um número inteiro, calculado em pixels físicos do monitor. Assim a arte não borra com o Windows em 125%.
- **Movimento independente de FPS.** Toda velocidade é multiplicada pelo tempo entre quadros (delta time).
- **Colisão por eixo.** X e depois Y, o que faz o jogador deslizar pelas paredes.
- **Profundidade por Y.** Objetos e jogador são desenhados de cima para baixo, então dá para passar atrás de árvores e casas.
- **Iluminação.** Uma camada de escuridão é recortada por cada luz com `destination-out`, e depois cada fogo soma um brilho com `lighter`.
- **Só o visível é desenhado.** Tiles, objetos e luzes fora da câmera são ignorados.

## Estrutura

```
src/
├─ config/    constantes, paleta e caminhos da arte
├─ core/      loop, teclado, canvas e a classe Game
├─ world/     mapas, colisão, câmera e portais
├─ entities/  jogador e olhos da floresta
├─ render/    mundo, avatar, luz, névoa, vinheta e fade
├─ art/       catálogos e arte provisória gerada por código
├─ maps/      os mapas em JSON
├─ editor/    editor de avatar e importação de imagem
├─ ui/        tela inicial, HUD e mensagens
└─ styles/    CSS
tools/        gerador dos mapas
tests/        testes com o executor nativo do Node
```

## O editor de avatar

Abra por **Desenhar avatar** na tela inicial, ou por **Avatar** durante o jogo.

- Lápis (B), borracha (E), balde (G) e conta-gotas (I). Ctrl+Z desfaz e Ctrl+Y refaz.
- **Importar imagem** aceita PNG, JPG, GIF e WebP. A imagem é cortada, reduzida para caber em 32x32 e quantizada por *median cut* em até 8, 16, 24 ou 32 cores. Ela nunca sai do navegador.
- Basta **um desenho**. O jogo espelha para o outro lado e cria o pulinho e a inclinação ao andar.
- O avatar fica salvo no `localStorage`, como PNG em texto (data URL).

## Editar um mapa

Cada JSON tem três camadas do mesmo tamanho:

- `ground`: id do tile de chão, listado em `src/art/tileCatalog.js`
- `objects`: id do objeto, listado em `src/art/propCatalog.js`, na célula de baixo à esquerda da base dele
- `collision`: `1` bloqueia, `0` deixa passar

Depois de editar, rode `npm test`. Ele avisa se algum portal ficou inalcançável.

## Trocar a arte

A arte atual é provisória e desenhada por código. Para usar PNGs:

1. Rode `npm run dev` e digite `desavenca.exportSheets()` no console. Ele baixa `tiles.png`, `props.png` e `avatar.png`.
2. Use esses arquivos como molde e mantenha cada desenho na mesma posição.
3. Coloque os novos em `public/assets/` e aponte para eles em `src/config/assets.js`.

Se um PNG faltar ou for pequeno demais, o jogo avisa e volta para a arte provisória.

## Tecnologias

JavaScript (ES modules), Canvas 2D, HTML, CSS e [Vite](https://vite.dev). Fontes Press Start 2P e Pixelify Sans, via Fontsource.

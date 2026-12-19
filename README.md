# Desavença

Mundo virtual 2D em pixel art com tema dark fantasy, inspirado no Gather Town. Cada pessoa entra com um avatar que ela mesma desenhou, anda pelos mapas, conversa por voz com quem está perto, compartilha a tela e ouve música com os outros.

Feito com JavaScript puro e Canvas 2D, sem engine e sem framework de interface.

**[Jogar agora](https://thiagomelopessoa.github.io/desavenca/)** (computador, Chrome ou Edge)

![Três jogadores na praça da vila; um deles está falando](docs/vila.webp)

![Catacumbas iluminadas por tochas](docs/catacumbas.webp)

## Instalar como aplicativo

Na tela inicial, clique em **Instalar no computador**. O jogo ganha ícone e janela próprios e se atualiza sozinho. Se o botão não aparecer, use o menu do Chrome em **Transmitir, salvar e compartilhar > Instalar página como app**, ou o do Edge em **Aplicativos**. Continua precisando de internet para abrir.

## Situação

| Fase | Conteúdo | Estado |
|---|---|---|
| 1 | Mundo single player: três mapas, portais, colisão, luz e névoa | Pronta |
| 2 | Editor de avatar 32x32, com importação de imagem | Pronta |
| 3 | Multiplayer com Firebase Realtime Database | Pronta |
| 4 | Voz por proximidade com WebRTC (PeerJS) | Pronta |
| 5 | Compartilhamento de tela | Pronta |
| Extra | Gnomo musical, com vídeos do YouTube por nome ou link | Pronto |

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
| `npm test` | Testa colisão, editor, rede, voz, tela, gnomo, nomes e a integridade dos mapas |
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
├─ entities/  jogador local, outros jogadores e olhos da floresta
├─ render/    mundo, avatar, luz, névoa, vinheta e fade
├─ art/       catálogos e arte provisória gerada por código
├─ maps/      os mapas em JSON
├─ editor/    editor de avatar e importação de imagem
├─ network/   Firebase, presença e envio de posição
├─ voice/     microfone, chamadas, proximidade e ajustes de voz
├─ screen/    captura e envio da tela
├─ gnome/     gnomo musical: regras da fila, relógio comum e player do YouTube
├─ ui/        tela inicial, instalação, HUD, painéis, janelas e mensagens
└─ styles/    CSS
tools/        gerador dos mapas
public/       ícones e manifesto do aplicativo
tests/        testes com o executor nativo do Node
database.rules.json   regras de segurança do banco
```

## O editor de avatar

Abra por **Desenhar avatar** na tela inicial, ou por **Avatar** durante o jogo.

- Lápis (B), borracha (E), balde (G) e conta-gotas (I). Ctrl+Z desfaz e Ctrl+Y refaz.
- **Importar imagem** aceita PNG, JPG, GIF e WebP. A imagem é cortada, reduzida para caber em 32x32 e quantizada por *median cut* em até 8, 16, 24 ou 32 cores. Ela nunca sai do navegador.
- Basta **um desenho**. O jogo espelha para o outro lado e cria o pulinho e a inclinação ao andar.
- O avatar fica salvo no `localStorage`, como PNG em texto (data URL).
- Há 3 espaços para guardar rostos. **Guardar** grava o desenho atual, clicar na miniatura abre, e **Salvar** é o que veste o rosto no jogo. Eles ficam só neste navegador.

## Ligar o multiplayer

Sem configuração o jogo roda em **modo solitário**. Para jogar com outras pessoas, crie um projeto gratuito no Firebase:

1. No [console do Firebase](https://console.firebase.google.com), crie um projeto. O Google Analytics é dispensável.
2. Em **Authentication**, abra **Método de login** e ative **Anônimo**.
3. Em **Realtime Database**, crie o banco no **modo bloqueado**. Não confunda com o Firestore, que é outro produto.
4. Na aba **Regras** do banco, apague tudo, cole o conteúdo de [`database.rules.json`](database.rules.json) e publique.
5. Em **Configurações do projeto > Seus apps**, adicione um app da **Web**. O console mostra um objeto `firebaseConfig`.
6. Copie `src/config/firebase.config.example.js` para `src/config/firebase.config.js` e preencha com esses valores. Confira se `databaseURL` veio junto; se não, ela aparece no topo da página do Realtime Database.
7. Rode `npm run dev`, abra o jogo em duas abas e entre com nomes diferentes.

O git ignora o `firebase.config.js`. A `apiKey` do Firebase identifica o projeto e fica visível para quem abre o site, como em qualquer app web. Quem protege os dados são as **regras** do passo 4, então não pule essa parte.

### Como funciona

- Cada mapa é uma sala: `maps/{mapa}/players/{jogador}`. Só se escuta a sala atual.
- A posição é enviada no máximo 10 vezes por segundo, e só os campos que mudaram. Parado, nada é enviado.
- Os outros jogadores são desenhados 200 ms no passado, deslizando entre duas posições conhecidas.
- O `onDisconnect` deixa uma ordem guardada no servidor: se a pessoa cair ou fechar a aba, o personagem dela é apagado.
- Cada pessoa entra com uma conta anônima, e as regras só deixam mexer no próprio personagem.
- Tudo que chega da rede é conferido antes de ser usado, inclusive o tamanho real da imagem do avatar.

## Voz por proximidade

A voz usa o multiplayer para saber quem está perto, então precisa do Firebase configurado.

- Todos entram **ouvindo**, com o microfone desligado. Clique em **Ligar microfone** ou aperte **M**.
- Até 3,5 tiles de distância o volume é cheio. Depois cai, e some a 14 tiles.
- Em **Voz** ficam microfone, saída, volume geral, teste com medidor e retorno da sua voz, mudo, voz contínua ou aperte-para-falar (com tecla à escolha), supressão de ruído e cancelamento de eco.
- As barrinhas sobre o nome mostram quem está falando.
- O navegador só libera o microfone em **HTTPS ou localhost**. Abrir pelo IP da rede local (`http://192.168...`) não funciona.

### Como funciona

- **Malha P2P.** O PeerJS apresenta um navegador ao outro, e o áudio vai direto entre eles, criptografado. Cada pessoa tem uma ligação com cada outra por perto, no máximo 5.
- **Só liga para quem está perto.** A ligação abre um pouco antes do alcance da voz e fecha um pouco depois, para não ficar indecisa na fronteira.
- **Mudo de verdade.** Desligar o microfone libera o aparelho, e a luz de gravação do navegador apaga.

### Limites

- Em P2P, cada participante pode descobrir o endereço IP do outro. É assim com qualquer chamada direta.
- Algumas redes (empresas, 4G) bloqueiam a ligação direta, e o áudio precisa passar por um servidor TURN. Sem um configurado, essas duas pessoas não se ouvem, e o painel **Voz** avisa quem a rede bloqueou.

### Configurar o servidor TURN

O PeerJS vinha com servidores TURN próprios, mas eles saíram do ar. Qualquer serviço com usuário e senha fixos serve. Exemplo com a [ExpressTURN](https://www.expressturn.com), que anuncia 1000 GB grátis por mês:

1. Crie a conta e abra o **Dashboard**, que mostra **Username** e **Password**.
2. Copie `src/config/turn.config.example.js` para `src/config/turn.config.js` e preencha os dois campos.
3. Para o site publicado, crie o secret `TURN_CONFIG` com o conteúdo inteiro desse arquivo.

Esses dados chegam ao navegador de quem joga, então alguém pode copiá-los e gastar sua cota. Se acontecer, gere outros em **Refresh Credentials**.

## Compartilhar a tela

Clique em **Mostrar tela** e escolha uma janela, aba ou monitor. Quem está perto (a mesma distância da voz) recebe uma janela flutuante que arrasta, redimensiona, minimiza e vai para tela cheia.

- Ao compartilhar uma aba, o som dela pode ir junto. O som do sistema inteiro fica de fora, porque devolveria as vozes do jogo.
- Parar pelo botão do navegador ou fechar a janela mostrada encerra tudo.
- O monitor sobre o nome indica quem está mostrando.
- Cada espectador recebe uma cópia do vídeo direto do seu computador, então muita gente assistindo exige boa internet de envio. A captura é limitada a 1080p e 15 quadros por segundo.

## Gnomo musical

Clique em **Chamar gnomo**. Ele aparece com uma caixa de som e segue você. Clique nele (ou no botão **Gnomo**) e escreva o nome da música, ou cole o link de um vídeo do YouTube.

- Existe **um gnomo por mapa**, e todos que estão no mapa podem pedir. Os pedidos entram na fila: até 3 por pessoa e 20 no total.
- O gnomo passa a seguir quem pediu o que está tocando. Só essa pessoa pausa e pula. Se ela sair do mapa, qualquer um pode.
- A tela fica em cima dele e pode aumentar ou ir para tela cheia. O som diminui com a distância, e longe demais o vídeo desliga.
- Volume, tamanho e **Silenciar** são só seus. Silenciar esconde a tela e o som para você, e a música segue para os outros. Em **Ouvir**, você volta no ponto em que eles estão. Vale só para a música atual: a próxima começa para todos.
- Quando a fila acaba, ele pergunta **"Próxima música?"** com uma sugestão do mesmo artista. Só quem ele segue responde, em até 15 segundos. Dá para desligar no painel.
- Quando o mapa fica vazio, o gnomo some na próxima visita.

### Ligar a pesquisa por nome

Sem uma chave do YouTube, o gnomo toca só por link. Para pesquisar:

1. No [Google Cloud](https://console.cloud.google.com/apis/library/youtube.googleapis.com), ative a **YouTube Data API v3**.
2. Em [Credenciais](https://console.cloud.google.com/apis/credentials), crie uma **chave de API**. Em restrições de aplicativo, escolha **Sites** e informe o endereço do seu jogo e `http://localhost:5173/*`. Em restrições de API, marque só a **YouTube Data API v3**.
3. Copie `src/config/youtube.config.example.js` para `src/config/youtube.config.js` e cole a chave nele. O git ignora esse arquivo.
4. Para o site publicado pelo GitHub Pages, crie também o secret `YOUTUBE_API_KEY` só com a chave.

A chave fica visível para quem abre o site, como em qualquer app sem servidor. Quem impede o uso em outros sites são as restrições do passo 2. São 100 pesquisas por dia, somando todos os jogadores. Repetir uma pesquisa no mesmo dia e no mesmo navegador não gasta, e links nunca gastam. Cada busca traz até 25 vídeos, e as sugestões seguintes do mesmo artista saem da mesma lista.

### Como funciona

- **Ninguém transmite o vídeo.** O banco guarda só o vídeo e o instante em que ele começou, no relógio do servidor. Cada navegador usa o player oficial e calcula em que segundo deveria estar.
- **Transações.** Toda mudança passa por uma função pura em `src/gnome/gnomeState.js`, aplicada em transação. Se duas pessoas pedem juntas, as duas entram na fila. Se todos avisam que a música acabou, só uma avança.
- **Sugestões.** O YouTube não abre mais os recomendados dele para outros sites. O jogo descobre o artista, pesquisa por ele e pula o que já tocou, mesmo em outra gravação.
- **Pegadas.** O gnomo anda sobre o caminho de quem ele segue, então desvia de paredes sem calcular rota.

### Limites

- Anúncios aparecem para cada pessoa em momentos diferentes. Depois deles, o jogo acerta o ponto.
- Alguns vídeos não podem tocar fora do YouTube. O gnomo avisa e passa para o próximo.
- As regras do banco impedem pedir em nome de outra pessoa ou trocar o vídeo de alguém. Já pausar e pular são controlados só pelo jogo.
- O player do YouTube carrega quando há um gnomo no mapa, e vale a política de privacidade do Google.

Se você já tinha publicado as regras do banco, publique de novo o [`database.rules.json`](database.rules.json): o gnomo precisa das novas.

## Publicar

O microfone e a tela exigem HTTPS, que as opções abaixo dão de graça.

**GitHub Pages, automático a cada push**

1. Crie um repositório público no GitHub.
2. Em **Settings > Secrets and variables > Actions**, crie o secret `FIREBASE_CONFIG` e cole nele o conteúdo inteiro do seu `firebase.config.js`.
3. Em **Settings > Pages**, escolha **GitHub Actions** como origem.
4. Envie o código para a branch `main`. A aba **Actions** mostra o andamento, e o endereço aparece no fim.

As opções seguintes usam um build feito no seu computador, com o `firebase.config.js` preenchido.

**Netlify, sem instalar nada**

1. Rode `npm run build`.
2. Abra [app.netlify.com/drop](https://app.netlify.com/drop) e arraste a pasta `dist`.
3. Para atualizar, gere o build de novo e arraste a pasta na aba **Deploys** do site.

**Firebase Hosting**

1. Rode `npm run build` e depois `npx firebase-tools login`.
2. Rode `npx firebase-tools init hosting`, escolha o seu projeto, informe `dist` como pasta pública e **não** sobrescreva o `index.html`.
3. Rode `npx firebase-tools deploy --only hosting`.

Antes de divulgar o endereço, confira se as regras do `database.rules.json` estão publicadas. Qualquer pessoa com o link pode entrar.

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

JavaScript (ES modules), Canvas 2D, HTML, CSS e [Vite](https://vite.dev). Fontes Press Start 2P e Pixelify Sans, via Fontsource. Firebase (Realtime Database e login anônimo) no multiplayer. [PeerJS](https://peerjs.com) na voz e na tela.

# ComicSim

Simulador de planejamento de **HQs**: séries, sagas, universos e personagens, com um **mapa em teia** das ligações entre personagens e equipes.

É o "irmão" do **CineSim** (simulador de filmes e séries em React + Vite, no ar em `cinesim-phi.vercel.app`). O ComicSim reaproveita as ideias e padrões de lá, mas é um projeto **separado**: nada aqui deve alterar o CineSim.

> Status: **v0.1 funcionando localmente** (dados salvos no navegador). Sync com MongoDB e deploy na Vercel ainda não.

## Como rodar

```bash
npm install
npm run dev
```

### O que já tem na v0.1
- **Séries**: tudo é uma série com edições dentro. A **classificação** (Série, Minissérie ou Saga) é só um rótulo. Não existe HQ avulsa, arco nem volume. Capa, sinopse, notas, ano, cronologia, universo e tags.
- **Aparições**: em cada edição você marca personagens e equipes (e pode criar um novo na hora).
- **Personagens**: ficha com foto, descrição, universo, tipo (personagem/equipe), membros da equipe e lista de aparições.
- **Universos**: detalhes, linha do tempo, obras (com a mesma lista da página inicial), personagens e mapa do universo.
- **Mapa em teia** (d3-force): zoom, arrastar nós, destaque de vizinhos, painel com ligações e “juntos em”, centro por aparições ou por conexões, filtro de mínimo de aparições, mostrar/esconder nomes.
- **Lista**: busca com ✕ e vírgula, checks Séries/Minisséries/Sagas, filtro de universo, ordenação, arrasto por lançamento com aviso de ano.
- Exportar/importar backup JSON, tema claro/escuro, desfazer exclusão.
- **Atalho**: `Alt+N` = novo (série, personagem ou universo; dentro da série, nova edição). Ctrl+N não dá porque o navegador reserva.


---

## 1. Stack (mesma do CineSim)

- **React + Vite** (JavaScript, sem TypeScript)
- **MongoDB Atlas** pra sincronizar os dados entre PC e celular (não usar Supabase, porque ele pausa projetos parados)
- **Vercel** pra hospedar (deploy automático a cada push no `main`)
- **i18n** próprio em PT-BR e EN (arquivo `i18n.jsx` com `t('chave', { vars })`)
- Grafo: **`react-force-graph-2d`** (mais rápido de integrar) ou **`d3-force`** (controle total). O protótipo foi feito com `d3-force`.

---

## 2. O que muda em relação ao CineSim

| CineSim | ComicSim |
|---|---|
| Filme / Série / Temporada | Tudo é **Série** com edições; classificação: Série, Minissérie ou Saga (só rótulo) |
| Atos e cenas | Edições dentro da série/saga |
| Personagens **e atores** | Só **personagens** (sem atores) |
| Orçamento, cachês, sugestão de cachê (TMDB) | **Não existe** |
| Minutagem / duração | **Não existe** |
| Universos | **Iguais** (a história do universo é a mesma ideia) |
| — | **Equipes** (Liga da Justiça, Jovens Titãs…) |
| — | **Mapa em teia** de ligações |

---

## 3. Modelo de dados (proposta)

```js
// Personagem
{ id, name, photo, description, universeId }

// Equipe
{ id, name, icon, color, memberIds: [], universeId }

// Série (toda obra é uma série; kind = classificação, só rótulo)
{
  id, title, kind: 'series' | 'miniseries' | 'saga',
  releaseYear, storyOrder /* cronologia, aceita decimal */,
  manualOrder /* posição manual dentro do ano */,
  synopsis, description, cover, tags: [], universeId,
  issues: [               // edições
    { id, number, title, synopsis, characterIds: [], teamIds: [] },
  ],
}

// Universo
{ id, name, description }
```

---

## 4. O mapa em teia (feature principal)

### Regras das ligações
As ligações **não são salvas**. Elas são **calculadas a partir das HQs** toda vez que o mapa abre, pra nunca ficarem fora de sincronia.

1. **HQ com equipe marcada**: cada personagem liga **à equipe**, e não aos outros membros. Isso evita que uma HQ da Liga com 7 heróis vire 21 linhas.
2. **HQ sem equipe**: os personagens ligam **entre si** (Flash aparece na HQ do Superman, então Flash e Superman ficam ligados).
3. **Peso da ligação** é o número de HQs em que os dois apareceram juntos, e define a espessura da linha.

```js
// Esboço do cálculo
const count = {}, links = {}
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`)
const add = (a, b) => { const k = key(a, b); links[k] = (links[k] || 0) + 1 }

issues.forEach(({ characterIds: cs = [], teamIds: ts = [] }) => {
  ;[...cs, ...ts].forEach((id) => (count[id] = (count[id] || 0) + 1))
  if (ts.length) cs.forEach((c) => ts.forEach((t) => add(c, t)))
  else for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) add(cs[i], cs[j])
})
// nodes = Object.keys(count) | edges = Object.entries(links) -> { source, target, weight }
```

### Visual
- **Personagem** é um círculo. **Equipe** é um losango.
- Quem tem **mais ligações** fica maior, com auréola mais forte e nome destacado, e mais perto do centro.
- **Passar o mouse** mostra um card com nome, tipo, universo, ligações, aparições, descrição e com quem mais aparece.
- O **tamanho do nó** é o número de HQs em que ele aparece.
- **Quem tem mais ligações fica no centro**: força puxando pro centro proporcional ao nº de ligações (`forceX`/`forceY`).
- Alternativa de layout: **centralidade**, onde quem conecta grupos diferentes fica no meio. Pode virar um seletor.
- Os nós podem ser arrastados, e o mapa tem zoom.

### Ideias pra depois
- Clicar num nó acende só ele e os vizinhos e mostra a lista de HQs em comum.
- Filtros por universo, saga e intervalo de anos.
- Linha do tempo: um controle deslizante de ano que vai montando a teia conforme as HQs saem.

---

## 5. Padrões já validados no CineSim (copiar)

### Lista inicial
- **Busca com ✕** pra limpar (Esc também limpa). **Vírgula = E**: `liga, 2027` mostra só o que bate com os dois termos, no título ou nas tags.
- **Checks amarelos** pra filtrar por tipo, no lugar de um `<select>`. No ComicSim: **Séries / Minisséries / Sagas** (classificação). A escolha fica salva no `localStorage`.
- Filtro por universo e ordenação: criação, título, **lançamento** e **cronologia**.
- A página do universo tem a **mesma** lista (busca + checks + ordenação), usando componentes compartilhados (`ListControls.jsx`: `SearchBox`, `KindChecks`).

### Ordenação por lançamento + arrasto
- Ordem: **ano** (sem ano vai pro fim), depois **ordem manual dentro do ano**, depois **cronologia**, depois data de criação.
- Arrastar pela **alça ⠿** só aparece quando a lista está ordenada por lançamento.
- Soltar ao lado de uma obra do **mesmo ano** só reordena (renumera o `manualOrder` do ano inteiro, considerando todas as obras, não só as filtradas).
- Soltar entre obras de **outro ano** abre um aviso com as opções "Mudar lançamento para X" / "Remover ano" / "Cancelar".

### Visual / UX
- **Check customizado**: quadradinho com borda amarela, que fica todo amarelo com ✓ quando marcado (mesma cor dos botões primários). Classes `check-box` / `check-box.on` / `check-row`.
- **Arrasto estilo celular**: o card "fantasma" segue o mouse levemente inclinado (`rotate(3deg) scale(1.04)`), os outros abrem espaço ao vivo (animação FLIP) e uma marca tracejada amarela fica no lugar de destino. Esc cancela e a página rola sozinha perto das bordas. Isso fica num hook reaproveitável (`useDragReorder`).
- **Botão dividido** `+ Personagem | ▾`, com a setinha abrindo opções extras (ex.: importar de outra obra).
- **Modal na frente** com lista de itens selecionáveis (foto + nome + papel + descrição) pra importar personagens entre obras. A cópia é **independente**, com `id` novo, e editar num lugar não altera o outro.
- Card da lista: tipo (selo), universo, contagens, anos de lançamento e cronologia.

---

## 6. Lições técnicas (evitar repetir)

- **Arrasto**: usar **eventos de ponteiro** (`pointerdown/move/up`) e não o drag nativo do HTML5, que travava com imagens e botões dentro dos cards.
- **Hit-test do arrasto** com `offsetLeft/offsetTop` (que ignoram a animação) pra não ficar "tremendo". O grid precisa de `position: relative`.
- **Nomes de classe CSS globais colidem**: uma classe `.is-dragging { opacity: .4 }` já existente escureceu a tela inteira quando foi reutilizada no `body`. Usar nomes específicos (ex.: `char-drag-active`).
- **Ordem do CSS importa**: uma regra `.x { position: relative }` declarada depois anulou o `position: fixed` do card fantasma. Usar seletor mais específico.
- **Chaves duplicadas no i18n** (ex.: duas `sort_label`): a última vence sem erro. Checar com `esbuild`, que avisa `duplicate-object-key`.
- **Não deixar o projeto dentro do OneDrive.** Ele trava `.git/objects` ("Deletion of directory failed") e chegou a **reverter arquivos** recém-editados. Usar algo como `C:\dev\ComicSim`.
- **Vercel às vezes não recebe o push** (o deploy não aparece na lista). Resolver com `git commit --allow-empty -m "redeploy" && git push`, ou **Create Deployment** no painel. O **Redeploy** de um deploy antigo reconstrói o commit **antigo**.

---

## 7. Como trabalhar com o Claude neste projeto

- Respostas **diretas e enxutas**; passo a passo detalhado só quando pedido.
- Neste projeto o Claude pode **editar os arquivos direto** quando pedido ("adiciona de uma vez").
- Português do Brasil.

---

## 8. Próximos passos sugeridos

1. Criar o projeto React + Vite na pasta nova (fora do OneDrive).
2. Montar o modelo de dados + `localStorage` (sync com MongoDB depois).
3. Lista de HQs com busca, checks e ordenação (portar do CineSim).
4. Tela do **mapa em teia**.
5. Séries/sagas e universos.
6. Sync com MongoDB Atlas + deploy na Vercel.

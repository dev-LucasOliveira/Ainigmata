# Ainigmata

Mistério em primeira pessoa, no navegador. Você acorda numa ilha à 1h40 e tem até o amanhecer para sair com vida. São 19 finais e 8 mortes, e a primeira coisa que você faz muda os finais possíveis. O que você aprende numa noite vale na próxima.

- `npm install` e `npm run dev`: joga localmente
- `npm run build`: gera `dist/`, um site estático que roda em qualquer hospedagem
- `npm run historia`: confere se todos os finais são alcançáveis
- `npm run models`: refaz modelos e texturas (precisa do Blender em `/Applications` e dos originais em `assets-src/`, que não vão para o git)
- `npm run elenco`: refaz mãos, pessoas, helicóptero, barco, poltrona e caranguejo (também precisa do Blender)

`?leve` no fim do endereço força o modo leve.

| Quero mudar… | Arquivo |
|---|---|
| Falas, enigmas, finais e mortes | `src/story.js` |
| Duração, exigências e consequências das ações | `src/rules.js` |
| Terreno, mata, estação e mar | `src/world.js` |
| O que é desenhado em cada quadro (campo de visão, reflexo, sombra, paredes) | `src/visible.js` |
| Chuva, névoa, feixe da lanterna, borrão e cor | `src/fx.js` |
| Abertura no avião, salto e paraquedas | `src/plane.js` |
| Cenas de morte, de final e do nado | `src/scenes.js` |
| Movimento, telas e zumbido | `src/main.js` |
| História e percursos | `docs/HISTORIA.md`, `docs/PERCURSOS.md` |

## Testar jogando sozinho

Com `npm run dev`, no console do navegador:

```js
const t = await import('/historia/noites.js')
await t.run()    // chega aos 19 finais
await t.deaths() // causa as 8 mortes
```

O teste grava no caderno do jogo. Para limpar: `localStorage.removeItem('ainigmata-3')`.

Desempenho e corte por campo de visão:

```js
const v = await import('/historia/visao.js')
await v.medir()    // tempo, chamadas e triângulos em 10 lugares
await v.conferir() // compara a imagem com e sem corte; tem que dar tudo "igual"
```

## Créditos

Modelos, texturas e céus: [Poly Haven](https://polyhaven.com), licença CC0. A versão de 2022 está em `v1/`; o protótipo descartado, em `v2-prototipo/`.

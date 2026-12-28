# Roteiro (contém spoilers)

## A ideia central
A versão de 2022 perguntava: "não havia nada que você pudesse fazer… ou havia?". Essa pergunta vira o mistério do jogo.

Havia cinco paraquedas. O último, que você pegou, era do passageiro do **23C**. A ilha tem sempre uma pessoa a mais do que deveria, e cada enigma revela um pouco de quem ela é.

**Regra das escolhas:** nada de menu com opção A ou B. Você decide pelo que faz: para onde anda, o que acende, o que deixa para trás.

## Capítulos
| # | Capítulo | Vem da v1 | Enigma | Escolha pelo corpo | Situação |
|---|---|---|---|---|---|
| 0 | O Voo | `airplane` | Contar passageiros e paraquedas no corredor | Pegar o último paraquedas ou sentar | A fazer (hoje é só texto) |
| 1 | A Praia | `beach` | "Eu te levei para o alto e não te trouxe de volta" (417) | Acender a fogueira ou seguir as pegadas | **Jogável** |
| 2A | A Noite | `plane-help` (estava vazia) | Descobrir quem alimenta o fogo, só pelo som e pela sombra | Chamar a pessoa ou apagar o fogo | A fazer |
| 2B | A Floresta | `forest` (estava vazia) | Cinco de pé quando deveriam ser quatro: descobrir quem sobra | Carregar quem caiu ou seguir em frente | A fazer |
| 3 | O 23C | nova | Juntar foto, etiqueta e lista de passageiros | Devolver o paraquedas ou ficar com ele | A fazer |
| X | A Queda | `intro-airplane-crash` (nunca existiu) | Quem recusa o paraquedas no capítulo 0 vê a ilha pelos olhos do 23C | | A fazer |

## Pistas já plantadas no capítulo 1
- A etiqueta do paraquedas diz 23C; você estava no 11A.
- A foto na mala mostra seis pessoas na praia. Vocês são cinco.
- As pegadas são do seu tamanho, só entram na mata e vêm do mar.
- As pedras da fogueira estavam mornas antes de vocês chegarem.

## Como criar um capítulo gastando pouco
1. Escrever cena, enigma e falas em `story.js`. É aqui que a IA mais ajuda.
2. Listar os modelos que faltam e reaproveitar os da praia.
3. Criar o script do Blender e rodar `npm run models`. Refazer ou ajustar números não gasta tokens.
4. Conferir com uma única imagem de todos os modelos, em vez de uma por modelo.

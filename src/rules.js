// Regras da noite: o que cada ação custa, exige, abre e fecha. O jogo e o verificador usam este mesmo arquivo.
// Tempo em minutos desde 1h40. Amanhecer: 5h50 = 250.
export const h = (H, M) => H * 60 + M - 100, DAWN = 250, COLD = h(3, 0)
// nome: [duração, precisa de, ganha, só até, só depois de]
export const ACTIONS = {
  fogueira:   [30, [], ['calor', 'fogo'], h(1, 50)],            // depois disso a brasa morre
  diario:     [15, ['fogo'], ['registro']],                      // o fogo seca o caderno molhado
  comida:     [35, [], ['forca']],
  frutinha:   [5,  ['forca'], ['delirio'], h(2, 30)],
  destrocos:  [40, [], ['corda', 'telefone', 'livros'], h(2, 0)],  // a maré cobre a cauda
  cinto:      [10, ['corda'], ['afivelado'], h(2, 30)],
  ines1:      [20, [], ['cancao', 'ines1']],
  vigilia:    [90, ['ines2'], ['vigilia', 'calor']],                      // ficar no rádio a noite inteira
  acampar:    [90, ['forca'], ['casa', 'calor']],
  ines2:      [25, ['ines1'], ['onze', 'ines2']],
  estacao:    [30, [], ['estacao', 'calor']],
  tranca1:    [15, ['estacao', 'cancao'], ['registro']],
  tranca2:    [15, ['registro', 'onze'], ['rascunho']],
  tranca3:    [20, ['rascunho', 'ines2'], ['verdade']],
  apagar:     [15, ['verdade'], ['branco']],
  confessar:  [15, ['ines1', 'registro'], ['confessou']],         // quem já jogou pode confessar sem abrir a tranca
  peca:       [25, ['estacao'], ['peca'], 999, h(3, 40)],       // terceiro zumbido
  gerador:    [15, ['peca'], ['energia']],
  ligar_sac:  [30, ['energia', 'telefone'], ['sac']],
  ponte:      [40, ['corda', 'forca'], ['ponte'], h(3, 30)],     // só com a maré baixa
  nadar:      [30, ['forca', 'ines1'], ['ponta'], h(3, 10)],
  bilhetes:   [45, ['estacao'], ['bilhetes'], 999, h(3, 40)],    // escrever para si em todos os zumbidos
  tx_silencio:[10, ['energia'], ['tx', 'minha'], h(5, 40), h(4, 30)],
  tx_dela:    [10, ['energia', 'ines1'], ['tx', 'dela'], h(5, 40), h(4, 30)],
  tx_decide:  [10, ['energia', 'ines1', 'registro'], ['tx', 'decide'], h(5, 40), h(4, 30)],
  atravessar: [30, ['ponte', 'dela', 'confessou'], ['ponta'], h(5, 20)],
}
export const LAST = new Set(['frutinha', 'cinto', 'apagar', 'ligar_sac', 'nadar', 'atravessar', 'vigilia', 'acampar', 'tx_silencio', 'tx_dela', 'tx_decide', 'bilhetes'])
// Primeiro que servir. A condição é uma função de "tem isto?"
export const ENDINGS = [
  ['O Tribunal dos Caranguejos', f => f('delirio') && f('1:comida')],
  ['Mantenha o Cinto Afivelado', f => f('afivelado')],
  ['Sua Queda É Muito Importante para Nós', f => f('sac')],
  ['Comitê de Mim', f => f('bilhetes')],
  ['Folha em Branco', f => f('branco')],
  ['Um Ponto, Dois Nomes', f => f('ponta') && f('dela')],
  ['A Nado', f => f('ponta')],
  ['Na Linha', f => f('vigilia') && f('1:ines1') && !f('estacao')],
  ['Proprietário', f => f('casa') && f('1:comida') && !f('estacao')],
  ['A Posição Dela', f => f('dela')],
  ['O Presente', f => f('decide') && f('ines2') && f('confessou') && f('confia')],
  ['O Troco', f => f('decide')],
  ['Onze Dias, o Best-Seller', f => f('minha') && f('livros') && f('registro')],
  ['Tem Mais Alguém?', f => f('minha') && f('ines1')],
  ['O Único Sobrevivente', f => f('minha')],
  ['Tarde Demais', f => f('fogo') && f('ines1') && !f('estacao')],
  ['Fumaça', f => f('fogo') && !f('estacao')],
  ['O Obediente', f => f('1:estacao') && !f('ines1') && !f('energia')],
  ['Doze Riscos', f => f('calor')],
]

export const newNight = (known = []) => ({ t: 0, f: new Set(known), path: [], known })
export const clock = m => `${Math.floor((m + 100) / 60)}h${String(Math.round(m + 100) % 60).padStart(2, '0')}`
/** Diz se a ação cabe agora. why: 'feito' | 'falta' | 'tarde' | 'tempo' */
export function can(n, s) {
  const [d, need, , until = 999, from = 0] = ACTIONS[n]
  if (s.path.includes(n)) return { ok: false, why: 'feito' }
  const has = x => s.f.has(x) || (n === 'confessar' && x === 'registro' && s.f.has('segredo'))
  if (!need.every(has)) return { ok: false, why: 'falta' }
  const direct = s.known.includes('esconderijo') && n === 'peca', start = Math.max(s.t, direct ? 0 : from), end = start + (direct ? 10 : d)
  if (start > until) return { ok: false, why: 'tarde' }
  return end > DAWN ? { ok: false, why: 'tempo' } : { ok: true, start, end }
}
export function apply(n, s) {
  const f = new Set([...s.f, ...ACTIONS[n][2]])
  if (!s.path.length) f.add('1:' + n)
  if (n === 'ines1' && !s.f.has('estacao')) f.add('confia') // você falou com ela antes de ouvir a fita
  return { ...s, t: can(n, s).end, f, path: [...s.path, n] }
}
export const frozen = s => !s.f.has('calor') && s.t > COLD
export const endingOf = s => ENDINGS.find(([, test]) => test(x => s.f.has(x)))?.[0] ?? null

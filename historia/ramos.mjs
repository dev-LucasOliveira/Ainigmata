// Percorre todas as noites possíveis e confere se cada final é alcançável: `npm run historia`
import { ACTIONS, ENDINGS, LAST, newNight, can, apply, frozen, endingOf } from '../src/rules.js'
import { ENDING_TEXT, ACTION_TEXT } from '../src/story.js'
function explore(known) {
  const seen = new Set(), found = {}, first = {}; let cold = 0
  const walk = s => {
    const k = (s.path[0] ?? '') + s.t + [...s.f].sort(); if (seen.has(k)) return; seen.add(k)
    if (frozen(s)) return cold++
    const e = endingOf(s), last = s.path.at(-1)
    if (!e) cold++
    else { if (!found[e] || s.path.length < found[e].length) found[e] = s.path; if (s.path[0]) (first[s.path[0]] ??= new Set()).add(e) }
    for (const n in ACTIONS) if (!(LAST.has(last) && !(last === 'tx_dela' && n === 'atravessar')) && can(n, s).ok) walk(apply(n, s))
  }
  walk(newNight(known)); return { found, first, cold, states: seen.size }
}
let bad = 0
for (const [e] of ENDINGS) if (!ENDING_TEXT[e]) { console.log('SEM TEXTO:', e); bad++ }
for (const n in ACTIONS) if (!ACTION_TEXT[n]) { console.log('AÇÃO SEM TEXTO:', n); bad++ }
for (const [name, known, expect] of [['primeira noite', [], 18], ['quem já sabe', ['esconderijo', 'cancao', 'onze', 'segredo'], 19]]) {
  const r = explore(known), n = Object.keys(r.found).length; if (n !== expect) bad++
  console.log(`${name}: ${r.states} situações, ${n}/${ENDINGS.length} finais, frio em ${r.cold}; por começo:`, Object.entries(r.first).map(([a, s]) => `${a} ${s.size}`).join(', '))
  for (const [e] of ENDINGS) if (!r.found[e]) console.log('  inalcançável:', e)
}
process.exitCode = bad ? 1 : 0

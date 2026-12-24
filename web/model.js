// The same model as src/burnin/model.py. tests/test_burnin.py checks that both give the same numbers.
export const RULES = ['fixed', 'short', 'hottest', 'score']
const rng = seed => { let s = Math.imul(seed, 2654435761) >>> 0; const u = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, s | 1); t = (t ^ t + Math.imul(t ^ t >>> 7, t | 61)) >>> 0; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; return { u, n: () => { const a = u(), b = u(); return Math.sqrt(-2 * Math.log(1 - a)) * Math.cos(2 * Math.PI * b) } } }
export function make(c, seed, silent = 1) {
  const r = rng(seed), f = Object.values(c.faults), pick = r.u(); let kind = -1, lo = 0
  f.forEach((k, i) => { const p = c.faulty * k.share * (i === 2 ? silent : 1); if (pick >= lo && pick < lo + p) kind = i; lo += p })
  const z = r.n(), k = f[kind], heat = c.heat.spread * r.n() + (k?.heat ?? 0), ripple = c.ripple.spread * r.n() + (k?.ripple ?? 0)
  return { kind, fails: k ? k.fails[0] * Math.exp(k.fails[1] * z) : Infinity, heat, ripple, shelf: Math.floor(r.u() * c.shelves), room: c.room[0] + c.room[1] * r.n(), e1: r.n(), e2: r.n() }
}
export const temp = (c, d, h) => d.room + c.shelf_heat * d.shelf + (28 + d.heat) * (1 - Math.exp(-h / c.heat.warm_up)) + c.heat.noise * d.e1
export const ripple = (c, d) => d.ripple + c.ripple.noise * d.e2
export const score = (c, d, h, w) => w[0] + w[1] * temp(c, d, h) / 10 + w[2] * ripple(c, d) + w[3] * d.shelf + w[4] * d.room / 10
export const line = (m, rule, held) => m[rule][100 - Math.round(100 * held)]
export function hoursOn(c, d, rule, first, held, m) {
  if (rule === 'fixed') return c.fixed_hours
  if (rule === 'short') return first + held * (c.held_hours - first)
  return (rule === 'score' ? score(c, d, first, m.w) : temp(c, d, first) / 10) > line(m, rule, held) ? c.held_hours : first
}
export function compare(c, ds, m, first, held) {
  return Object.fromEntries(RULES.map(k => {
    let hours = 0, sent = 0, bad = 0
    for (const d of ds) { const h = hoursOn(c, d, k, first, held, m); hours += Math.min(h, d.fails) + c.swap_minutes / 60; if (d.fails >= h) { sent++; if (d.kind >= 0) bad++ } }
    hours /= ds.length; return [k, { escaped: 1e4 * bad / sent, hours, places: c.units_a_year / c.days / c.hours_a_day * hours }]
  }))
}

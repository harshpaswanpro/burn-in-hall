import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import D from './data.json'
import { make, compare, hoursOn, temp, ripple, RULES } from './model.js'

const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, C = D.config
const NAMES = { fixed: '4 hours for all', short: 'Shorter test for all', hottest: 'Keep the hottest on', score: 'Keep the riskiest on' }, FAULT = Object.keys(C.faults)
const S = { rule: 'fixed', first: 1, held: C.held_share, silent: 1, show: false }, RATE = C.units_a_year / C.days / C.hours_a_day, PLACES = 640, model = () => D.models[S.first.toFixed(1)]
let clock = 0, playing = !calm, day = 1, run, sel = null, sample = {}
const units = () => sample[S.silent] ??= Array.from({ length: C.test_units }, (_, i) => make(C, i + 1, S.silent))

// one day in the hall: every charger gets a place, and leaves when its rule says so or when it fails
function schedule() {
  const free = new Float64Array(PLACES).fill(-99), at = Array.from({ length: PLACES }, () => []), all = []
  for (let i = 0, t = -10; t < 24; i++, t = -10 + i / RATE) {
    let p = 0; while (p < PLACES && free[p] > t) p++; if (p === PLACES) continue
    const d = make(C, 2000000 + day * 10000 + i, S.silent); d.shelf = p % 5
    const h = hoursOn(C, d, S.rule, S.first, S.held, model()), fail = d.fails < h, out = t + Math.min(h, d.fails), o = { i, d, p, t, h, fail, out, end: out + C.swap_minutes / 60, bad: !fail && d.kind >= 0 }
    free[p] = o.end; at[p].push(o); all.push(o)
  }
  const inDay = all.filter(o => o.out >= 0 && o.out <= 24).sort((a, b) => a.out - b.out)
  return { at, caught: inDay.filter(o => o.fail), sent: inDay.filter(o => o.bad) }
}

let gl = null; try { gl = new T.WebGLRenderer({ canvas: $('gl'), antialias: true }); gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15 } catch { for (const i of ['gl', 'over', 'says', 'key']) $(i).hidden = true; $('flat').hidden = false; $('flat').querySelector('img').src = 'hall.jpg' }
const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .5, 400), orb = new OrbitControls(cam, $('gl')); scene.background = new T.Color('#c9d3cf'); orb.enableDamping = !calm; orb.enablePan = false; orb.minDistance = 4; orb.maxPolarAngle = 1.5
const sun = new T.DirectionalLight('#fff3df', 2.6); sun.position.set(-14, 26, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 20, bottom: -18, far: 80 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; scene.add(new T.HemisphereLight('#eef6f4', '#77827c', 1.7), sun)

const M = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .8, ...o }), Q = new T.Quaternion(), V = (x, y, z) => new T.Vector3(x, y, z)
const put = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o }, box = (w, h, d, c, x, y, z) => put(new T.BoxGeometry(w, h, d), typeof c === 'string' ? M(c) : c, x, y, z)
const many = (geo, m, list, sh = true) => { const o = new T.InstancedMesh(geo, m, list.length); list.forEach((p, i) => o.setMatrixAt(i, new T.Matrix4().compose(V(p[0], p[1], p[2]), Q, V(p[3] ?? 1, p[4] ?? 1, p[5] ?? 1)))); o.castShadow = o.receiveShadow = sh; o.computeBoundingSphere(); scene.add(o); return o }
// 16 racks, 8 bays wide and 5 shelves high
const BAY = .98, SH = .66, RX = [-14, -5, 5, 14], RZ = [3.2, -1.4, -6, -10.6], spot = [], racks = []
RZ.forEach(z => RX.forEach(x => { racks.push([x, z]); for (let b = 0; b < 8; b++) for (let s = 0; s < 5; s++) spot.push([x + (b - 3.5) * BAY, .3 + s * SH, z]) }))
const floor = put(new T.PlaneGeometry(200, 200), M('#aeb8b3', { roughness: .55 }), 0, 0, 0); floor.rotation.x = -Math.PI / 2; floor.castShadow = false
for (const z of [6.1, .9, -3.7, -8.3]) for (const y of [-1, 1]) box(38, .012, .09, '#e3b92f', 0, .006, z + y * .95).castShadow = false
box(52, 9, .3, '#dde4e0', 0, 4.5, -15); box(52, 1.1, .34, '#0d6b66', 0, 1.2, -14.99); for (let i = 0; i < 9; i++) box(4.2, 2.1, .2, M('#a9cfe0', { emissive: '#bfe3f2', emissiveIntensity: .55 }), -22 + i * 5.5, 6.2, -14.9)
const steel = M('#187f79', { roughness: .5, metalness: .25 }), tray = M('#8b9995', { roughness: .5, metalness: .4 })
many(new T.BoxGeometry(.09, 3.65, .09), steel, racks.flatMap(([x, z]) => [-4, -2, 0, 2, 4].flatMap(i => [-.42, .42].map(d => [x + i * BAY, 1.83, z + d]))))
many(new T.BoxGeometry(8 * BAY, .06, .9), tray, racks.flatMap(([x, z]) => [0, 1, 2, 3, 4].map(s => [x, .27 + s * SH, z]))); many(new T.BoxGeometry(8 * BAY + .1, .12, .96), steel, racks.map(([x, z]) => [x, 3.62, z]))
many(new T.BoxGeometry(.5, .05, .012), M('#5f6d69'), spot.map(p => [p[0], p[1] - .03, p[2] + .456]), false)
const beacons = racks.map(([x, z]) => { box(.1, .2, .1, '#33403d', x + 3.8, 3.78, z); return put(new T.CylinderGeometry(.13, .15, .26, 20), M('#8a3a34', { emissive: '#ff2a1a', emissiveIntensity: 0 }), x + 3.8, 4, z) })

// chargers: body, dark cooling fins, a small light
const bodyG = new RoundedBoxGeometry(.7, .36, .6, 3, .06), white = new T.Color('#f4f6f2'), held = new T.Color('#f58b1f'), red = new T.Color('#e3261b'), hid = new T.Color('#7a2fc4')
const body = many(bodyG, M('#fff', { roughness: .45 }), spot.map(p => [p[0], p[1] + .19, p[2]])), fins = many(new T.BoxGeometry(.035, .2, .03), M('#27302e'), spot.flatMap(p => [0, 1, 2, 3, 4, 5].map(i => [p[0] - .24 + i * .075, p[1] + .19, p[2] + .3])), false), led = many(new T.SphereGeometry(.036, 10, 8), new T.MeshBasicMaterial({ color: '#fff' }), spot.map(p => [p[0] + .25, p[1] + .2, p[2] + .305]), false)
const full = [body, fins, led].map(m => Float32Array.from(m.instanceMatrix.array)), none = new T.Matrix4().makeScale(0, 0, 0), was = new Array(PLACES).fill('?'); body.setColorAt(0, white); led.setColorAt(0, white)
const showSpot = (p, on) => [[body, 1], [fins, 6], [led, 1]].forEach(([m, n], k) => { for (let i = p * n; i < p * n + n; i++) on ? m.instanceMatrix.array.set(full[k].subarray(i * 16, i * 16 + 16), i * 16) : m.setMatrixAt(i, none); m.instanceMatrix.needsUpdate = true })
const label = (text, col, x, z) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 150; const g = c.getContext('2d'); g.fillStyle = col; g.font = '700 82px Bahnschrift,"DIN Alternate","Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 78); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const p = new T.Mesh(new T.PlaneGeometry(7.4, 1.08), new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); p.rotation.x = -Math.PI / 2; p.position.set(x, .02, z); scene.add(p) }
const pile = (x, c, text) => { box(6.4, .16, 2.5, '#a77c4e', x, .1, 9.1); for (const i of [-1, 0, 1]) box(6.4, .1, .3, '#7d5a36', x, .05, 9.1 + i); label(text, c, x, 11.2); return many(bodyG, M(c, { roughness: .45 }), Array.from({ length: 96 }, (_, i) => [x - 2.72 + i % 8 * .775, .37 + Math.floor(i / 24) * .38, 8.35 + Math.floor(i / 8) % 3 * .72])) }
const pileBad = pile(-7, '#c3221a', 'Failed here'), pileOut = pile(7, '#7a2fc4', 'Sent out faulty')
const man = new T.Group(); scene.add(man); for (const [g, c, x, y] of [[new T.CapsuleGeometry(.2, .55, 6, 14), '#e3b92f', 0, 1.12], [new T.CapsuleGeometry(.085, .55, 6, 10), '#2b3a4a', -.1, .42], [new T.CapsuleGeometry(.085, .55, 6, 10), '#2b3a4a', .1, .42], [new T.SphereGeometry(.14, 18, 14), '#8d5a3c', 0, 1.72], [new T.SphereGeometry(.16, 18, 10, 0, 7, 0, 1.6), '#fff', 0, 1.76]]) { const o = put(g, M(c), x, y, 0); man.add(o) }
const ring = new T.Group(); scene.add(ring); for (const a of [-1, 1]) for (const b of [-1, 1]) for (const [w, h, d, x, y, z] of [[.86, .035, .035, 0, a * .24, b * .36], [.035, .5, .035, a * .42, 0, b * .36], [.035, .035, .74, a * .42, b * .24, 0]]) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: '#0a49c7' })); o.position.set(x, y, z); ring.add(o) }

const hm = t => { const m = Math.round(t * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }, dur = h => h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : `${h.toFixed(1)} h`
const hallAt = (p, t) => { const a = run.at[p]; let lo = 0, hi = a.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; a[m].t <= t ? lo = m : hi = m - 1 } return a[lo] && a[lo].t <= t && a[lo].end > t ? a[lo] : null }
function show(now) {
  let used = 0, kept = 0, lastFail = new Float64Array(16).fill(-9)
  for (let p = 0; p < PLACES; p++) {
    const o = hallAt(p, clock), done = o && clock >= o.out, k = !o || done && !o.fail ? '' : done ? 'red' : S.show && o.d.kind >= 0 ? 'hid' : S.rule !== 'fixed' && S.rule !== 'short' && clock - o.t > S.first ? 'held' : 'on'
    if (o) used++; if (k === 'held' || k === 'hid' && clock - o.t > S.first && S.rule !== 'fixed' && S.rule !== 'short') kept++
    if (k === 'red') lastFail[Math.floor(p / 40)] = clock
    if (k !== was[p] && gl) { if (!k !== !was[p] || was[p] === '?') showSpot(p, !!k); if (k) { body.setColorAt(p, { on: white, held, red, hid }[k]); led.setColorAt(p, new T.Color({ on: '#18b05a', held: '#fff1b8', red: '#ffd0cb', hid: '#e7d0ff' }[k])); body.instanceColor.needsUpdate = led.instanceColor.needsUpdate = true } was[p] = k }
  }
  beacons.forEach((b, i) => { b.material.emissiveIntensity = lastFail[i] === clock ? 3 : 0 })
  const n1 = run.caught.filter(o => o.out <= clock).length, n2 = run.sent.filter(o => o.out <= clock).length; pileBad.count = Math.min(96, n1); pileOut.count = Math.min(96, n2)
  man.position.set(-17 + 34 * Math.abs((now / 26000) % 2 - 1), Math.abs(Math.sin(now / 210)) * .03, 6.1)
  $('clock').value = clock; $('now').textContent = hm(clock)
  let a, rows; if (sel) {
    const { d } = sel, on = Math.min(clock, sel.out) - sel.t, gone = clock >= sel.out; a = `Charger ${sel.i + 1}, shelf ${d.shelf + 1}`
    rows = [['On test', dur(Math.max(0, on))], ['Case', `${temp(C, d, Math.max(0, on)).toFixed(0)} °C in a ${d.room.toFixed(0)} °C room`], ['Decision', gone ? sel.fail ? 'Failed on test, pulled out' : sel.bad ? `Sent out with a hidden fault: ${FAULT[d.kind]}` : 'Passed and sent out' : S.rule === 'fixed' || S.rule === 'short' ? `Stays ${dur(sel.h)}` : on < S.first ? `Checked at ${dur(S.first)}` : 'Looks risky, kept on']]
  } else { a = `${used} of ${PLACES} test places in use`; rows = [['Kept on longer', S.rule === 'fixed' || S.rule === 'short' ? 'none' : kept], ['Failed here today', n1], ['Sent out faulty today', n2]] }
  $('who').textContent = a; $('rows').innerHTML = rows.map(r => `<i>${r[0]}</i><span>${r[1]}</span>`).join('')
  ring.visible = !!sel && clock < sel.end; if (sel) { const p = spot[sel.p]; ring.position.set(p[0], p[1] + .19, p[2]) }
}
const load = () => { run = schedule(); was.fill('?'); sel = null; if (goal && home) { goal = home } $('back').hidden = true }
let home = null, goal = null
function table() {
  const r = compare(C, units(), model(), S.first, S.held), f = r.fixed, s = r[S.rule], n = x => Math.round(x)
  $('tb').innerHTML = RULES.map(k => `<tr class="${k === S.rule ? 'on' : ''}"><td><label><input type="radio" name="rule" value="${k}" ${k === S.rule ? 'checked' : ''}><span>${NAMES[k]}</span></label></td><td>${n(r[k].places)}</td><td>${n(r[k].escaped)}</td></tr>`).join('')
  $('tb').querySelectorAll('input').forEach(i => i.onchange = () => { S.rule = i.value; table(); load(); $('tb').querySelector(':checked').focus() })
  const less = n(100 * (1 - s.places / f.places)), d = n(s.escaped) - n(f.escaped)
  $('say').textContent = S.rule === 'fixed' ? 'Every charger runs for four hours, whether it looks healthy or not. Now pick "Keep the riskiest on" and watch the back of the hall empty.' : `${S.rule === 'short' ? `Every charger runs ${(S.first + S.held * (C.held_hours - S.first)).toFixed(1)} hours.` : `Every charger runs ${S.first === .5 ? 'half an hour' : S.first === 1 ? 'one hour' : S.first + ' hours'}. About ${n(S.held * 100)} in 100 then stay on for eight.`} That needs ${less}% fewer places than four hours for all, and ${d === 0 ? 'sends out as many faulty chargers' : `sends out ${Math.abs(d)} ${d < 0 ? 'fewer' : 'more'} faulty chargers in every 10,000`}.`
  $('fv').textContent = S.first === .5 ? '30 min' : S.first + ' h'; $('hv').textContent = n(S.held * 100) + '%'
}
$('first').oninput = e => { S.first = D.first[e.target.value]; table(); load() }; $('held').oninput = e => { S.held = e.target.value / 100; table(); load() }; $('silent').onchange = e => { S.silent = e.target.checked ? 3 : 1; table(); load() }; $('show').onchange = e => { S.show = e.target.checked }
const press = p => { playing = p; $('play').textContent = p ? 'Pause' : 'Play' }; $('play').onclick = () => { if (!playing && clock >= 24) clock = 0; press(!playing) }; $('clock').oninput = e => { clock = +e.target.value }; $('next').onclick = () => { day++; clock = 0; load(); press(true) }
const fly = (t, p) => { goal = [t, p] }, ray = new T.Raycaster(); let down = null
$('back').onclick = () => { sel = null; $('back').hidden = true; fly(...home) }
$('gl').addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; goal = null }); $('gl').addEventListener('wheel', () => { goal = null }, { passive: true })
$('gl').addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const b = $('gl').getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const h = ray.intersectObject(body)[0], o = h && hallAt(h.instanceId, clock); if (o) pickOne(o) })
function pickOne(o) { sel = o; $('back').hidden = false; const p = spot[o.p], t = V(p[0], p[1] + .2, p[2]), k = Math.max(1, 1.2 / cam.aspect); fly(t, V(p[0] - 1.2 * k, Math.max(2.4, p[1] + 1.6) , p[2] + 5.2 * k)) }
let set = false; new ResizeObserver(() => { const b = $('stage').getBoundingClientRect(); gl?.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); if (!set && b.width) { set = true; const d = Math.max(1, 1.5 / cam.aspect); home = [V(0, .4, -.4), V(-5 * d, 20 * d, 36 * d)]; orb.target.copy(home[0]); cam.position.copy(home[1]); orb.maxDistance = 62 * d } }).observe($('stage'))
table(); load(); press(playing); if (calm) clock = 14
let last = performance.now(); const frame = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (playing) { clock += dt * (sel ? .15 : .4); if (clock >= 24) { clock = 24; press(false) } } if (goal) { const k = calm ? 1 : 1 - Math.exp(-dt * 4); orb.target.lerp(goal[0], k); cam.position.lerp(goal[1], k); if (cam.position.distanceTo(goal[1]) < .03) goal = null } show(now); orb.update(); gl.render(scene, cam) }
if (gl) gl.setAnimationLoop(frame)
window.__at = (t, rule, p, hidden) => { gl?.setAnimationLoop(null); if (rule) { S.rule = rule; table(); load() } S.show = !!hidden; clock = t; playing = false; if (p != null) { const o = hallAt(p, t); if (o) { pickOne(o); orb.target.copy(goal[0]); cam.position.copy(goal[1]); goal = null } } if (gl) frame(performance.now()); return [$('who').textContent, run.caught.length, run.sent.length] }

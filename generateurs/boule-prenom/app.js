// Générateur de boules de Noël au prénom – M3DS
import Module from "./lib/manifold.js";

const VERSION = "1.0.7";
const LIVE = location.hostname.endsWith("github.io");   // vrai site (pas l'aperçu)
const COUNTER_URL = "https://m3ds-compteur.maker3dservices.workers.dev";   // adresse du compteur Cloudflare (vide = aperçu, nombre d'exemple)
const T = BouleGeo.T, RELIEF = BouleGeo.RELIEF;
// libellé, famille CSS (boutons), fichier, graisse
const FONTS = [
  ["Archivo Black", "Archivo Black", "archivo-black", 400],
  ["Anton", "Anton", "anton", 400],
  ["Titan One", "Titan One", "titan-one", 400],
  ["Luckiest Guy", "Luckiest Guy", "luckiest-guy", 400],
  ["Baloo 2", "Baloo 2", "baloo-2", 800],
  ["Fredoka", "Fredoka P", "fredoka", 700],
  ["Chewy", "Chewy", "chewy", 400],
  ["Lobster", "Lobster", "lobster", 400],
  ["Pacifico", "Pacifico", "pacifico", 400],
];
const $ = id => document.getElementById(id);
const st = { name: "Papa", theme: null, font: 8, D: 80, mode: 0, pct: 120 };
let DATA = null, W = null, last = null;
const otf = {};
$("ver").textContent = "v" + VERSION + (LIVE ? "" : " · aperçu");

// --- fermeture / compte à rebours
// Ouvert chaque année du 1er novembre 0 h au 24 décembre 23 h 59, heure de Paris (UTC+1 à ces dates)
const OPEN_AT = y => Date.UTC(y, 9, 31, 23, 0);      // 1/11 0:00 Paris
const CLOSE_AT = y => Date.UTC(y, 11, 24, 22, 59);   // 24/12 23:59 Paris
function parisDate(ms) {
  const p = {};
  for (const x of new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(ms)))
    if (x.type !== "literal") p[x.type] = +x.value;
  return p;
}
function season(ms) {
  const p = parisDate(ms), y = p.year;
  if (ms >= OPEN_AT(y) && ms < CLOSE_AT(y)) return { state: "open", close: CLOSE_AT(y) };
  const next = ms < OPEN_AT(y) ? OPEN_AT(y) : OPEN_AT(y + 1);
  const noel = p.month === 12 || (p.month === 1 && p.day <= 6);   // du 25/12 au 6/1
  return { state: noel ? "noel" : "wait", next };
}
const cdHTML = $("cd").innerHTML;
function tick() {
  const now = Date.now(), s = season(now);
  const state = location.hash === "#apercu-fermeture" ? "noel" : location.hash === "#apercu-attente" ? "wait" : s.state;
  if (state !== "open") {
    $("closed").hidden = false;
    $("closedNoel").hidden = state !== "noel";
    $("closedWait").hidden = state !== "wait";
    const next = s.next || OPEN_AT(parisDate(now).year + 1);
    const days = Math.max(1, Math.ceil((next - now) / 864e5));
    $("waitDays").textContent = days; $("waitUnit").textContent = days > 1 ? "jours" : "jour";
    $("cd").textContent = "Générateur fermé";
    return;
  }
  $("closed").hidden = true;
  if (!$("cdd")) $("cd").innerHTML = cdHTML;
  const left = s.close - now;
  $("cdd").textContent = Math.floor(left / 864e5);
  $("cdh").textContent = Math.floor(left % 864e5 / 36e5);
}
tick(); setInterval(tick, 60000);
addEventListener("hashchange", tick);

// --- neige
const sc = $("snow"), sx = sc.getContext("2d");
let flakes = [];
function sizeSnow() {
  sc.width = innerWidth; sc.height = innerHeight;
  const n = Math.min(160, Math.round(innerWidth * innerHeight / 9000));
  flakes = Array.from({ length: n }, () => ({ x: Math.random() * sc.width, y: Math.random() * sc.height, r: 1 + Math.random() * 2.8, v: .3 + Math.random() * .9, w: Math.random() * 6.28 }));
}
function snow() {
  sx.clearRect(0, 0, sc.width, sc.height);
  sx.fillStyle = "rgba(255,255,255,.85)";
  for (const f of flakes) {
    f.y += f.v; f.w += .01; f.x += Math.sin(f.w) * .4;
    if (f.y > sc.height + 4) { f.y = -4; f.x = Math.random() * sc.width; }
    sx.beginPath(); sx.arc(f.x, f.y, f.r, 0, 6.283); sx.fill();
  }
  requestAnimationFrame(snow);
}
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
sizeSnow(); addEventListener("resize", sizeSnow);
if (!calm) snow();

// --- compteur de boules créées
function showCount(n, sample) {
  $("cnt").textContent = n.toLocaleString("fr-FR");
  $("cntNote").textContent = sample ? "(nombre d'exemple)" : "";
  $("closedCnt").textContent = " : grâce à vous, " + n.toLocaleString("fr-FR") + " boules ont été créées" + (sample ? " (nombre d'exemple)" : "");
}
function loadCount() {
  if (!COUNTER_URL) {          // compteur pas encore branché : masqué sur le vrai site
    if (LIVE) document.querySelector(".count").hidden = true; else showCount(1234, true);
    return;
  }
  fetch(COUNTER_URL).then(r => r.json()).then(d => { if (typeof d.n === "number") showCount(d.n, false); }).catch(() => {});
}
function hitCount() {
  if (!COUNTER_URL) return;
  fetch(COUNTER_URL, { method: "POST" }).then(r => r.json()).then(d => { if (typeof d.n === "number") showCount(d.n, false); }).catch(() => {});
}
loadCount(); setInterval(loadCount, 60000);

// --- vue 3D
const view = $("view");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
scene.add(new THREE.HemisphereLight(0xffffff, 0x2a4a3c, 0.55));
const sun = new THREE.DirectionalLight(0xfff4e0, 0.95); sun.position.set(-60, 90, 70); scene.add(sun);
const rim = new THREE.DirectionalLight(0xbfe0ff, 0.35); rim.position.set(80, -40, -60); scene.add(rim);
camera.add(new THREE.DirectionalLight(0xffffff, 0.25)); scene.add(camera);
const mat = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.78, metalness: 0 });
const holder = new THREE.Group(); scene.add(holder);
let mesh = null;
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.enablePan = false;
controls.autoRotate = !calm; controls.autoRotateSpeed = 1.6;
controls.addEventListener("start", () => setAuto(false));
function setAuto(on) { controls.autoRotate = on; $("vTourne").setAttribute("aria-pressed", on); }
function camView(kind) {
  const r = Math.max(st.D * 1.75, 120);
  if (kind === "face") camera.position.set(0, 0, r);
  else camera.position.set(r * .55, -r * .25, r * .8);
  controls.target.set(0, 0, 0); controls.update();
}
function resize() {
  const w = view.clientWidth;
  renderer.setSize(w, w, false); camera.aspect = 1; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);
(function loop() { controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); })();
$("vFace").onclick = () => { setAuto(false); camView("face"); };
$("vBiais").onclick = () => { setAuto(false); camView("biais"); };
$("vTourne").onclick = () => setAuto(!controls.autoRotate);

function showMesh(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.vertProperties, m.numProp === 3 ? 3 : m.numProp));
  g.setIndex(new THREE.BufferAttribute(m.triVerts, 1));
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose();
  // boule accrochée : attache en haut, prénom face à nous, centrée en épaisseur
  flat.translate(0, -st.D * 0.05, -(T + RELIEF) / 2);
  if (mesh) { holder.remove(mesh); mesh.geometry.dispose(); }
  mesh = new THREE.Mesh(flat, mat); holder.add(mesh);
}

// --- polices et génération
function loadFont(i) {
  const f = FONTS[i];
  return otf[f[2]] || (otf[f[2]] = fetch("fonts/" + f[2] + ".woff").then(r => r.arrayBuffer()).then(b => opentype.parse(b)));
}
let busy = false, again = false, timer = 0;
function regen() { clearTimeout(timer); timer = setTimeout(run, 120); }
async function run() {
  if (!W || !DATA) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    const font = await loadFont(st.font);
    const name = st.name.trim() || "Prénom";
    const miss = BouleGeo.missingChars(font, name);
    $("msg").textContent = miss.length ? "Caractère non disponible dans cette police : " + miss.join(" ") : "";
    const r = BouleGeo.build(W, { data: DATA[st.theme], font, name, D: st.D, mode: st.mode, pct: st.pct });
    const m = r.manifold.getMesh();
    if (last) last.manifold.delete();
    last = { ...r, mesh: m, name };
    showMesh(m);
    $("load").hidden = true;
    $("dims").innerHTML = `<span>Ø <b>${st.D}</b> mm</span><span>Épaisseur <b>${T}</b> mm</span><span>Prénom <b>+${String(RELIEF).replace(".", ",")}</b> mm</span><span>Lettres <b>${r.cap.toFixed(1).replace(".", ",")}</b> mm${r.reduced ? " (réduit pour tenir)" : ""}</span><span>${r.pieces === 1 ? "1 seule pièce ✔" : r.pieces + " pièces ⚠"}</span>`;
  } catch (e) {
    $("msg").textContent = "Oups, cette boule n'a pas pu être créée. Essaie une autre police ou une autre taille.";
    console.error(e);
  }
  busy = false;
  if (again) { again = false; run(); }
}

// --- vignettes de thèmes
function pathOf(t) {
  const p = new Path2D();
  for (const fl of DATA[t].loops) {
    p.moveTo(fl[0], -fl[1]);
    for (let i = 2; i < fl.length; i += 2) p.lineTo(fl[i], -fl[i + 1]);
    p.closePath();
  }
  return p;
}
function buildThemes() {
  const keys = Object.keys(DATA);
  $("themes").innerHTML = keys.map((t, i) =>
    `<button type="button" class="th" data-t="${i}" aria-pressed="false"><canvas width="108" height="108"></canvas>${t}</button>`).join("");
  $("themes").querySelectorAll(".th").forEach(b => {
    const t = keys[+b.dataset.t], c = b.querySelector("canvas").getContext("2d");
    c.setTransform(1, 0, 0, 1, 54, 58); c.scale(1.05, 1.05);
    c.fillStyle = "#f3efe6"; c.fill(pathOf(t), "evenodd");
    b.onclick = () => { st.theme = t; sync(); };
  });
}
function buildFonts() {
  $("fonts").innerHTML = FONTS.map((f, i) =>
    `<button type="button" class="fo" data-f="${i}" aria-pressed="false" style="font:${f[3]} 21px '${f[1]}'">Noël<small>${f[0]}</small></button>`).join("");
  $("fonts").querySelectorAll(".fo").forEach(b => b.onclick = () => { st.font = +b.dataset.f; sync(); });
}
function sync() {
  const keys = Object.keys(DATA);
  document.querySelectorAll(".th").forEach(b => b.setAttribute("aria-pressed", keys[+b.dataset.t] === st.theme));
  document.querySelectorAll(".fo").forEach(b => b.setAttribute("aria-pressed", +b.dataset.f === st.font));
  document.querySelectorAll("#sizes button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.m === st.mode));
  $("pctRow").hidden = st.mode !== 2;
  $("diaOut").textContent = st.D + " mm";
  $("pctOut").textContent = st.pct + " %";
  $("zPause").textContent = "Z = " + T.toFixed(2).replace(".", ",") + " mm";
  try { localStorage.setItem("m3ds-boule", JSON.stringify(st)); } catch (e) {}
  regen();
}

$("name").oninput = e => { st.name = e.target.value; sync(); };
$("dia").oninput = e => { st.D = +e.target.value; sync(); };
$("dia").onchange = () => camView(controls.autoRotate ? "biais" : "face");
$("pct").oninput = e => { st.pct = +e.target.value; sync(); };
document.querySelectorAll("#sizes button").forEach(b => b.onclick = () => { st.mode = +b.dataset.m; sync(); });

// --- téléchargement STL
function safeName(s) { return (s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "Prenom"); }
$("dl").onclick = () => {
  if (!last) return;
  const buf = BouleGeo.toSTL(last.mesh);
  const url = URL.createObjectURL(new Blob([buf], { type: "model/stl" }));
  const a = document.createElement("a");
  a.href = url; a.download = "Boule_" + safeName(last.name) + ".stl";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  hitCount();
  const ko = Math.round(buf.byteLength / 1024).toLocaleString("fr-FR");
  $("msg").textContent = "STL prêt : " + a.download + " (" + ko + " Ko)." +
    (LIVE ? " Joyeux Noël !" : " Dans l'aperçu Claude, le téléchargement est bloqué : il marchera sur le site.");
};

// --- démarrage
view.appendChild(renderer.domElement);
camView("biais");
Promise.all([
  fetch("data.json").then(r => r.json()),
  Module().then(w => { w.setup(); return w; }),
]).then(([d, w]) => {
  DATA = d; W = w;
  try { const s = JSON.parse(localStorage.getItem("m3ds-boule")); if (s && d[s.theme] && FONTS[s.font]) Object.assign(st, s); } catch (e) {}
  if (!st.theme) st.theme = Object.keys(d)[0];
  $("name").value = st.name; $("dia").value = st.D; $("pct").value = st.pct;
  buildThemes(); buildFonts(); sync();
}).catch(e => { $("load").textContent = "Impossible de charger l'atelier 3D."; console.error(e); });

/* Solvaryn HQ — immersive marketplace engine.
   WebGL1 fullscreen triangle · WebCodecs clip decoding in 2 workers (mp4box.js) · JPEG frame store ·
   40-bitmap cache · 6 GPU frame textures · fractional frame blend · 200 ms handover to the still photo ·
   switch compositing (replacement + multiplicative) · hotspots, cards, demo zoom, workspace, minimap. */
(() => {
"use strict";

/* ================================================================ data */
const $ = (s, r = document) => r.querySelector(s);
const Q = new URLSearchParams(location.search);
const MOBILE = Math.min(innerWidth, innerHeight) < 700 || matchMedia("(pointer:coarse)").matches;
const FW = MOBILE ? 1120 : 1600, FH = MOBILE ? 630 : 900;
const FRAMES = 130, CLIPS = 11, LAST = 11;

const ORDER = ["pos", "stock", "invoice", "erp", "crm", "hr", "finance", "payroll"]; // nodes 4..11
const WHATSAPP = "213796446383"; // même numéro que PAYMENT.whatsapp dans index.html (format international, sans +)
const contactHref = (name) => WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Bonjour Solvaryn, je suis intéressé(e) par ${name}. Je souhaite plus d'informations / un essai gratuit de 30 jours.`)}` : "index.html#contact";
const P = {
  pos: { name: "Solvaryn POS", short: "Caisse", color: "#E8742A", setup: "Solvaryn-POS-Setup.exe",
    text: "Encaisser vite, sans erreur : lecteur code-barres, ticket imprimé, stock à jour.",
    facts: ["Lecteur code-barres USB", "Tickets 58 / 80 mm", "Sessions et écarts de caisse", "Espèces, carte, chèque"],
    special: ["Le comptoir de caisse", "Scanner, imprimante de tickets et écran client : la caisse fonctionne avec le matériel standard, sans pilote spécial."] },
  stock: { name: "Solvaryn Stock", short: "Stock", color: "#2E9E6B", setup: "Solvaryn-Stock-Setup.exe",
    text: "Chaque article, chaque dépôt, chaque mouvement : le stock réel, en temps réel.",
    facts: ["Plusieurs dépôts", "Entrées, sorties, transferts", "Inventaires avec écarts", "Valorisation au coût moyen"],
    special: ["Les rayonnages", "Chaque carton a sa référence et son code-barres. Les mouvements sont tracés : qui, quand, combien, à quel coût."] },
  invoice: { name: "Solvaryn Invoice", short: "Facturation", color: "#2F6FD0", setup: "Solvaryn-Invoice-Setup.exe",
    text: "Devis, factures et avoirs conformes : numérotation légale, TVA et timbre calculés.",
    facts: ["Devis → facture en un clic", "NIF, RC, NIS, AI", "Droit de timbre", "PDF, impression A4"],
    special: ["L'imprimante", "Factures A4 au format légal algérien, ou PDF envoyé au client. Le timbre fiscal est calculé pour les paiements en espèces."] },
  erp: { name: "Solvaryn ERP", short: "ERP", color: "#2B5FA8", setup: "Solvaryn-ERP-Setup.exe",
    text: "Les sept logiciels réunis : toute l'entreprise dans une seule application.",
    facts: ["Les 7 modules inclus", "Utilisateurs et rôles", "Sauvegardes automatiques", "Français, English, العربية"],
    special: ["La salle des serveurs", "Aucun serveur n'est nécessaire chez vous : tout fonctionne hors ligne sur le poste, avec des sauvegardes automatiques."] },
  crm: { name: "Solvaryn CRM", short: "CRM", color: "#7A4FD0", setup: "Solvaryn-CRM-Setup.exe",
    text: "Prospects, opportunités et relances : ne laissez plus filer une vente.",
    facts: ["Pipeline par étapes", "Prévision pondérée", "Prospects → clients", "Activités et rappels"],
    special: ["Le tableau du pipeline", "Prospect, devis, négociation, signé : chaque opportunité avance d'étape en étape, avec sa probabilité."] },
  hr: { name: "Solvaryn RH", short: "RH", color: "#D0477A", setup: "Solvaryn-RH-Setup.exe",
    text: "Le dossier du personnel et les congés, sans papier ni tableur.",
    facts: ["Fiches employés", "Contrats CDI, CDD", "Congés et soldes", "Données sensibles protégées"],
    special: ["Les dossiers du personnel", "NIN, NSS et salaire ne sont visibles que par les rôles autorisés. Les congés se comptent en jours ouvrés."] },
  finance: { name: "Solvaryn Finance", short: "Finance", color: "#1E9AA0", setup: "Solvaryn-Finance-Setup.exe",
    text: "Caisse, banque et CCP : savoir où est l'argent, chaque jour.",
    facts: ["Comptes caisse, banque, CCP", "Recettes et dépenses", "Virements internes", "Rapports TVA, créances"],
    special: ["Le coffre", "Chaque compte a son solde : caisse, banque, CCP. Les virements internes et les rapports de TVA sont automatiques."] },
  payroll: { name: "Solvaryn Payroll", short: "Paie", color: "#D99A1E", setup: "Solvaryn-Payroll-Setup.exe",
    text: "La paie algérienne : IRG, CNAS et bulletins en quelques minutes.",
    facts: ["Barème IRG 2022", "CNAS 9 %", "Bulletins PDF", "Versement en trésorerie"],
    special: ["Les archives de paie", "Chaque période validée est conservée. Le taux CNAS et le barème IRG restent modifiables si la loi change."] },
};
/* Prices in DZD, per seat, before tax. Edit here. */
const PRICES = {
  pos: { subscription: 24000, lifetime: 69000 }, stock: { subscription: 24000, lifetime: 69000 },
  invoice: { subscription: 18000, lifetime: 52000 }, crm: { subscription: 20000, lifetime: 58000 },
  hr: { subscription: 20000, lifetime: 58000 }, finance: { subscription: 22000, lifetime: 64000 },
  payroll: { subscription: 26000, lifetime: 75000 }, erp: { subscription: 98000, lifetime: 290000 },
};
const LICENSES = { trial: "Essai gratuit 30 jours", subscription: "Abonnement annuel", lifetime: "Licence à vie" };
const NAMES = ["Plan du siège", "Vue d'ensemble", "Entrée", "Accueil", ...ORDER.map((id) => "Bureau " + P[id].short)];
const VARIANTS = { 0: [], 1: ["lights", "monitors", "servers", "exterior", "doors", "combo"], 2: ["lights", "exterior", "doors", "combo"], 3: ["lights", "monitors", "combo"] };
for (let n = 4; n <= 11; n++) VARIANTS[n] = n === 7 ? ["lights", "monitors", "servers", "combo"] : ["lights", "monitors", "combo"];
const SW = ["lights", "monitors", "servers", "exterior", "doors"];
const productAt = (n) => (n >= 4 ? ORDER[n - 4] : null);
const fmt = (v) => new Intl.NumberFormat("fr-FR").format(v).replace(/\u202f|\u00a0/g, " ") + " DA";

/* ================================================================ math */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const quadInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const travelEase = (t) => mix(quadInOut(t), smooth(t), 0.55);
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const now = () => performance.now();

/* ================================================================ state */
const S = {
  s: clamp(+(Q.get("n") ?? 1) || 0, 0, LAST), travel: null, pending: null, walk: null, walkSnap: false, lastWalk: 0, walkDir: 1, keysWalk: 0, keysLook: 0,
  look: 0, lookT: 0, par: [0, 0], parT: [0, 0], tilt: [0, 0], tiltV: [0, 0], tiltT: [0, 0], dragging: false,
  sw: { lights: 1, monitors: 1, servers: 1, exterior: 1, doors: 1 }, swT: { lights: 1, monitors: 1, servers: 1, exterior: 1, doors: 1 },
  dbg: { clip: 0, miss: 0 }, hand: 0, handKey: null, handT0: 0, lastFrame: null, hot: 0, zoomK: 0, zoomAnim: null, zoomC: [0.5, 0.5], demo: false, node: -1, heroSeen: false,
};
let meta = null, P0 = null; // pano mapping

/* ================================================================ canvas / GL */
const canvas = $("#gl");
const gl = Q.get("gl") === "0" ? null : canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
const ctx2d = gl ? null : canvas.getContext("2d");
let progStill = null, progClip = null;
const MAXTEX = gl ? gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) : 0;

const VS = `attribute vec2 p;varying vec2 vUv;void main(){vUv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;
const FS_HEAD = `precision highp float;varying vec2 vUv;uniform vec4 uView;uniform vec4 uMap;
vec2 Fp(){return uView.xy+(vUv-.5)*uView.zw;}vec2 TC(vec2 f){return (f-uMap.xy)*uMap.zw;}`;
const FS_STILL = FS_HEAD + `
uniform sampler2D tB,tL,tM,tS,tE,tD,tC,tF;uniform float oL,oM,oS,oE,oD,uHand;
float dif(vec3 a,vec3 b){return step(.045,abs(a.r-b.r)+abs(a.g-b.g)+abs(a.b-b.b));}
void main(){vec2 f=Fp();vec2 tc=TC(f);
vec3 b=texture2D(tB,tc).rgb,l=texture2D(tL,tc).rgb,m=texture2D(tM,tc).rgb,s=texture2D(tS,tc).rgb,e=texture2D(tE,tc).rgb,d=texture2D(tD,tc).rgb,c=texture2D(tC,tc).rgb;
vec3 x1=mix(b,m,oM);x1=mix(x1,d,oD);
float rep=clamp(dif(m,b)*oM+dif(d,b)*oD,0.,1.);
vec3 lt=mix(l,c,rep);
vec3 col=mix(x1,lt,oL);
col*=mix(vec3(1.),(s+.012)/(b+.012),oS);
col*=mix(vec3(1.),(e+.012)/(b+.012),oE);
if(uHand>0.){vec3 fr=texture2D(tF,clamp(f,0.,1.)).rgb;col=mix(col,fr,uHand);}
gl_FragColor=vec4(col,1.);}`;
const FS_CLIP = FS_HEAD + `
uniform sampler2D tA,tB;uniform float uMix,oL,oE;
void main(){vec2 tc=clamp(TC(Fp()),0.,1.);vec3 col=mix(texture2D(tA,tc).rgb,texture2D(tB,tc).rgb,uMix);
col=mix(col,col*vec3(.40,.45,.60),oL*.8);col*=1.-.06*oE;gl_FragColor=vec4(col,1.);}`;

function program(fs, samplers) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  gl.useProgram(p);
  samplers.forEach((name, i) => u[name] && gl.uniform1i(u[name], i));
  return { p, u, samplers };
}
function newTex() {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function upload(t, src) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); }
if (gl) {
  try {
    progStill = MAXTEX >= 8 ? program(FS_STILL, ["tB", "tL", "tM", "tS", "tE", "tD", "tC", "tF"]) : null;
    progClip = program(FS_CLIP, ["tA", "tB"]);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  } catch (e) { console.error(e); }
}
let DPR = 1;
function resize() {
  DPR = Math.min(devicePixelRatio || 1, MOBILE ? 2 : 1.75);
  canvas.width = Math.round(innerWidth * DPR); canvas.height = Math.round(innerHeight * DPR);
  if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
}
addEventListener("resize", resize); resize();

/* ================================================================ stills */
const stills = new Map();     // "n4-base" -> HTMLImageElement (decoded)
const stillLoads = new Map(); // n -> Promise
const stillTex = new Map();   // key -> {tex, n}
function loadNode(n) {
  if (stillLoads.has(n)) return stillLoads.get(n);
  const keys = ["base", ...VARIANTS[n]].map((v) => `n${n}-${v}`);
  const pr = Promise.all(keys.map((k) => new Promise((res) => {
    const im = new Image(); im.decoding = "async"; im.src = `hq/${k}.jpg`;
    im.decode().then(() => { stills.set(k, im); res(); }, () => res());
  })));
  stillLoads.set(n, pr);
  return pr;
}
const nodeReady = (n) => stills.has(`n${n}-base`) && VARIANTS[n].every((v) => stills.has(`n${n}-${v}`));
function texFor(key, n) {
  let e = stillTex.get(key);
  if (e) return e.tex;
  const im = stills.get(key); if (!im) return null;
  e = { tex: newTex(), n }; upload(e.tex, im); stillTex.set(key, e);
  return e.tex;
}
function evictStillTex(keep) {
  for (const [k, e] of stillTex) if (!keep.has(e.n)) { gl.deleteTexture(e.tex); stillTex.delete(k); }
}

/* ================================================================ clip frames */
const store = Array.from({ length: CLIPS }, () => ({ blobs: new Array(FRAMES), count: 0, done: false, asked: false }));
const bmp = new Map(), bmpPending = new Set(); // LRU 40
const ftex = new Map(); // LRU 6 GPU frame textures
const fkey = (c, i) => c * 1000 + i;
function bitmap(c, i) {
  const k = fkey(c, i);
  const b = bmp.get(k);
  if (b) { bmp.delete(k); bmp.set(k, b); return b; }
  const blob = store[c].blobs[i];
  if (blob && !bmpPending.has(k)) {
    bmpPending.add(k);
    createImageBitmap(blob).then((im) => {
      bmpPending.delete(k); bmp.set(k, im);
      while (bmp.size > 40) { const [ok, ob] = bmp.entries().next().value; bmp.delete(ok); if (!ftex.has(ok)) ob.close?.(); }
    }, () => bmpPending.delete(k));
  }
  return null;
}
function frameTex(c, i) {
  const k = fkey(c, i);
  const t = ftex.get(k);
  if (t) { ftex.delete(k); ftex.set(k, t); return t; }
  const b = bitmap(c, i); if (!b) return null;
  let tex;
  if (ftex.size >= 6) { const [ok, ot] = ftex.entries().next().value; ftex.delete(ok); tex = ot; }
  else tex = newTex();
  upload(tex, b); ftex.set(k, tex);
  return tex;
}
function nearestReady(c, i, dir) {
  // a frame that can be drawn right now (already on the GPU or already a bitmap)
  for (let d = 0; d < 24; d++) for (const j of [i - d * dir, i + d * dir]) {
    if (j < 0 || j >= FRAMES) continue;
    const k = fkey(c, j);
    if (ftex.has(k) || bmp.has(k)) return j;
  }
  return -1;
}
let speedStep = 1; // frames skipped per display frame while travelling fast
function prefetch(c, i, dir) {
  for (let k = -1; k <= 7; k++) {
    let cc = c, j = i + k * dir * speedStep;
    while (j >= FRAMES && cc < CLIPS - 1) { cc++; j -= FRAMES; }
    while (j < 0 && cc > 0) { cc--; j += FRAMES; }
    if (j >= 0 && j < FRAMES && store[cc].blobs[j]) bitmap(cc, j);
  }
}

/* decoders: WebCodecs in two workers, or <video> seeking as a fallback */
let WC = !Q.has("wc0") && "VideoDecoder" in window && "OffscreenCanvas" in window && "EncodedVideoChunk" in window;
const workers = [];
function nextClip() {
  let best = -1, bd = 1e9;
  for (let c = 0; c < CLIPS; c++) if (!store[c].asked) { const d = Math.abs(c + 0.5 - S.s) + (c === 1 || c === 2 ? -3 : 0); if (d < bd) { bd = d; best = c; } }
  return best;
}
function pump(w) {
  const c = nextClip(); if (c < 0) { w.busy = false; return; }
  store[c].asked = true; w.busy = true; w.clip = c;
  if (w.worker) w.worker.postMessage({ type: "decode", clip: c, url: new URL(`hq/clip${c}.mp4`, location.href).href, w: FW, h: FH });
  else captureClip(c).then(() => pump(w));
}
function onWorker(w, e) {
  const m = e.data, st = store[m.clip];
  if (m.type === "frame") { if (m.index < FRAMES) { st.blobs[m.index] = m.blob; st.count++; } }
  else if (m.type === "done") { st.done = true; pump(w); }
  else if (m.type === "error") {
    console.warn("decoder", m.clip, m.message);
    if (st.count === 0) { WC = false; st.asked = false; w.worker.terminate(); w.worker = null; pump(w); }
    else { st.done = true; pump(w); }
  }
}
async function captureClip(c) {
  const st = store[c];
  const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = `hq/clip${c}.mp4`;
  const cv = document.createElement("canvas"); cv.width = FW; cv.height = FH; const cx = cv.getContext("2d");
  try {
    await new Promise((r, j) => { v.onloadeddata = r; v.onerror = j; });
    for (let i = 0; i < FRAMES; i++) {
      v.currentTime = Math.min(v.duration - 0.001, (i + 0.5) / 25);
      await new Promise((r) => (v.onseeked = r));
      cx.drawImage(v, 0, 0, FW, FH);
      st.blobs[i] = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.87)); st.count++;
    }
  } catch (e) { console.warn("capture", c, e); }
  st.done = true; v.removeAttribute("src"); v.load();
}
async function startDecoders() {
  if (WC) {
    try { WC = (await VideoDecoder.isConfigSupported({ codec: "avc1.640028", codedWidth: 1920, codedHeight: 1080 })).supported; } catch { WC = false; }
  }
  for (let k = 0; k < 2; k++) {
    const w = { worker: null, busy: false };
    if (WC) { try { w.worker = new Worker("engine/decoder.js"); w.worker.onmessage = (e) => onWorker(w, e); } catch { w.worker = null; } }
    workers.push(w);
    pump(w);
    if (!WC) break; // a single <video> capturer is enough
  }
}

/* ================================================================ view mapping */
function view(pano) {
  const A = canvas.width / canvas.height, FA = 16 / 9;
  let vw, vh;
  if (A > FA) { vw = 1; vh = FA / A; } else { vh = 1; vw = A / FA; }
  const Z = 1.03 * mix(1, 5.5, S.zoomK);
  vw /= Z; vh /= Z;
  let cx = 0.5 + S.look + S.par[0] * 0.012, cy = 0.5 + S.par[1] * 0.008;
  if (S.zoomK > 0) { cx = mix(cx, S.zoomC[0], smooth(Math.min(1, S.zoomK * 1.25))); cy = mix(cy, S.zoomC[1], smooth(Math.min(1, S.zoomK * 1.25))); }
  const [x0, x1, y0, y1] = pano ? [P0.x0, P0.x1, P0.y0, P0.y1] : [0, 1, 0, 1];
  cx = x1 - x0 < vw ? (x0 + x1) / 2 : clamp(cx, x0 + vw / 2, x1 - vw / 2);
  cy = y1 - y0 < vh ? (y0 + y1) / 2 : clamp(cy, y0 + vh / 2, y1 - vh / 2);
  return { cx, cy, vw, vh };
}
function lookRange(pano) {
  const A = canvas.width / canvas.height, FA = 16 / 9;
  const vw = (A > FA ? 1 : A / FA) / 1.03;
  const [x0, x1] = pano ? [P0.x0, P0.x1] : [0, 1];
  return [Math.min(0, x0 + vw / 2 - 0.5 + 0.012), Math.max(0, x1 - vw / 2 - 0.5 - 0.012)];
}
const isPano = (n) => n >= 2;
function toScreen(fx, fy, v) {
  return [((fx - (v.cx - v.vw / 2)) / v.vw) * innerWidth, ((fy - (v.cy - v.vh / 2)) / v.vh) * innerHeight];
}

/* ================================================================ draw */
function off(k) { return 1 - S.sw[k]; }
function drawStillGL(n, v) {
  const pr = progStill; gl.useProgram(pr.p);
  const base = texFor(`n${n}-base`, n); if (!base) return false;
  const T = (vName) => (VARIANTS[n].includes(vName) ? texFor(`n${n}-${vName}`, n) || base : base);
  const list = [base, T("lights"), T("monitors"), T("servers"), T("exterior"), T("doors"), T("combo")];
  list.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
  let hand = 0;
  if (S.hand > 0 && S.handKey != null) {
    const t = frameTex(Math.floor(S.handKey / 1000), S.handKey % 1000);
    if (t) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); hand = S.hand; }
  }
  if (!hand) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, base); }
  const u = pr.u;
  gl.uniform4f(u.uView, v.cx, v.cy, v.vw, v.vh);
  if (isPano(n)) gl.uniform4f(u.uMap, P0.x0, P0.y0, meta.crop.w, meta.crop.h); else gl.uniform4f(u.uMap, 0, 0, 1, 1);
  const has = (k) => (k === "doors" ? VARIANTS[n].includes("doors") : VARIANTS[n].includes(k));
  gl.uniform1f(u.oL, has("lights") ? off("lights") : 0); gl.uniform1f(u.oM, has("monitors") ? off("monitors") : 0);
  gl.uniform1f(u.oS, has("servers") ? off("servers") : 0); gl.uniform1f(u.oE, has("exterior") ? off("exterior") : 0);
  gl.uniform1f(u.oD, has("doors") ? off("doors") : 0); gl.uniform1f(u.uHand, hand);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return true;
}
function drawClipGL(c, fi, v) {
  const dir = S.walkDir || 1;
  let f0 = Math.floor(fi), f1 = Math.min(FRAMES - 1, f0 + 1), mixv = fi - f0;
  prefetch(c, f0, dir);
  let ta = store[c].blobs[f0] ? frameTex(c, f0) : null, tb = store[c].blobs[f1] ? frameTex(c, f1) : null;
  if (!ta || !tb) {
    const j = nearestReady(c, Math.round(fi), dir);
    let t = j >= 0 ? frameTex(c, j) : null;
    if (t) f0 = j;
    else if (S.lastFrame != null && ftex.has(S.lastFrame)) { t = ftex.get(S.lastFrame); f0 = -1; } // hold the last image, never jump
    if (!t) return false;
    ta = tb = t; mixv = 0;
    if (f0 < 0) { drawFrames(ta, tb, 0, v); return true; }
  }
  S.lastFrame = fkey(c, mixv > 0.5 ? f1 : f0);
  drawFrames(ta, tb, mixv, v);
  return true;
}
function drawFrames(ta, tb, mixv, v) {
  gl.useProgram(progClip.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ta);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tb);
  const u = progClip.u;
  gl.uniform4f(u.uView, v.cx, v.cy, v.vw, v.vh); gl.uniform4f(u.uMap, 0, 0, 1, 1);
  gl.uniform1f(u.uMix, mixv); gl.uniform1f(u.oL, off("lights")); gl.uniform1f(u.oE, off("exterior"));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
/* Canvas 2D fallback: same mapping, variants cross-faded */
function draw2D(img, v, pano, alpha = 1) {
  const W = canvas.width, H = canvas.height;
  const [x0, y0, sx, sy] = pano ? [P0.x0, P0.y0, meta.crop.w, meta.crop.h] : [0, 0, 1, 1];
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const u0 = (v.cx - v.vw / 2 - x0) * sx * iw, v0 = (v.cy - v.vh / 2 - y0) * sy * ih;
  ctx2d.globalAlpha = alpha;
  ctx2d.drawImage(img, u0, v0, v.vw * sx * iw, v.vh * sy * ih, 0, 0, W, H);
  ctx2d.globalAlpha = 1;
}
function drawStill2D(n, v) {
  const b = stills.get(`n${n}-base`); if (!b) return false;
  draw2D(b, v, isPano(n));
  for (const k of SW) if (VARIANTS[n].includes(k) && off(k) > 0.01) { const im = stills.get(`n${n}-${k}`); if (im) draw2D(im, v, isPano(n), off(k)); }
  if (S.hand > 0 && S.handKey != null) { const bm = bmp.get(S.handKey); if (bm) draw2D(bm, v, false, S.hand); }
  return true;
}
function drawClip2D(c, fi, v) {
  const dir = S.walkDir || 1;
  prefetch(c, Math.floor(fi), dir);
  let j = Math.round(fi), b = store[c].blobs[j] ? bitmap(c, j) : null;
  if (!b) { const k = nearestReady(c, j, dir); b = k >= 0 ? bitmap(c, k) : null; j = k; }
  if (!b && S.lastFrame != null && bmp.has(S.lastFrame)) { b = bmp.get(S.lastFrame); j = S.lastFrame % 1000; c = Math.floor(S.lastFrame / 1000); }
  if (!b) return false;
  S.lastFrame = fkey(c, j);
  draw2D(b, v, false);
  if (off("lights") > 0.01) { ctx2d.fillStyle = `rgba(10,16,40,${off("lights") * 0.45})`; ctx2d.fillRect(0, 0, canvas.width, canvas.height); }
  return true;
}
function render() {
  const s = S.s, n = Math.round(s), at = Math.abs(s - n) < 1e-3;
  let ok = false, v;
  if (at && nodeReady(n)) { v = view(isPano(n)); ok = gl ? (progStill ? drawStillGL(n, v) : false) : drawStill2D(n, v); }
  if (!ok) {
    const c = clamp(Math.floor(s - 1e-6), 0, CLIPS - 1), fi = clamp((s - c) * (FRAMES - 1), 0, FRAMES - 1);
    v = view(false);
    ok = gl ? drawClipGL(c, fi, v) : drawClip2D(c, fi, v);
    S.dbg[ok ? "clip" : "miss"]++;
    if (!ok) { // frames not decoded yet: hold the nearest still that is ready
      const m = [n, Math.floor(s), Math.ceil(s)].find(nodeReady);
      if (m != null) { v = view(isPano(m)); ok = gl ? drawStillGL(m, v) : drawStill2D(m, v); }
    }
  }
  return v;
}

/* ================================================================ movement */
function travelTo(target) {
  target = clamp(Math.round(target), 0, LAST);
  if (S.demo) return;
  closeCard(); closeWs();
  S.walk = null; S.keysWalk = 0;
  if (Math.abs(S.s - target) < 1e-3 && !S.travel) return;
  for (let k = Math.min(S.s, target); k <= Math.max(S.s, target); k++) loadNode(Math.round(k));
  S.pending = target;
}
function startTravel(target) {
  const from = S.s, hops = Math.abs(target - from);
  const dur = hops <= 1 ? Math.max(0.6, 3.5 * hops) : Math.min(6.5, 2.1 * hops + 0.9);
  S.travel = { from, to: target, t0: now(), dur: dur * 1000 };
  S.walkDir = Math.sign(target - from) || 1;
}
function arrive(n) {
  const from = S.s;
  S.s = n; S.travel = null; S.walk = null; S.walkSnap = false;
  S.handKey = S.lastFrame; S.hand = S.lastFrame != null ? 1 : 0; S.handT0 = now();
  void from;
}
function update(dt) {
  const t = now();
  // switches (7 in / 9 out)
  for (const k of SW) S.sw[k] = damp(S.sw[k], S.swT[k], S.swT[k] > S.sw[k] ? 7 : 9, dt);
  // demo zoom tween
  if (S.zoomAnim) { const a = S.zoomAnim, u = clamp((t - a.t0) / a.dur, 0, 1); S.zoomK = mix(a.from, a.to, quadInOut(u)); if (u >= 1) { S.zoomAnim = null; a.done?.(); } }
  // look: recentre before leaving a node
  const moving = S.pending != null || (S.walk != null && Math.abs(S.walk - S.s) > 1e-3) || S.travel;
  if (moving) S.lookT = 0;
  if (S.keysLook && !moving) {
    const vw = view(isPano(Math.round(S.s))).vw;
    S.lookT += S.keysLook * 0.42 * vw * dt;
  }
  const [la, lb] = lookRange(isPano(Math.round(S.s)) && Math.abs(S.s - Math.round(S.s)) < 1e-3);
  S.lookT = clamp(S.lookT, la, lb);
  S.look = damp(S.look, S.lookT, moving ? 12 : 7, dt);
  const centred = Math.abs(S.look) < 0.004;
  if (centred && moving) S.look = 0;
  // auto travel
  if (S.pending != null && centred) { const tg = S.pending; S.pending = null; startTravel(tg); }
  if (S.travel) {
    const a = S.travel, u = clamp((t - a.t0) / a.dur, 0, 1);
    S.s = a.from + (a.to - a.from) * travelEase(u);
    if (u >= 1) arrive(a.to);
  }
  // free walk (wheel, keys, swipe)
  if (S.keysWalk) { S.walk = clamp((S.walk ?? S.s) + S.keysWalk * 0.34 * dt, 0, LAST); S.lastWalk = t; S.walkSnap = false; S.walkDir = S.keysWalk; }
  if (S.walk != null && !S.travel && S.pending == null) {
    if (centred) S.s = damp(S.s, S.walk, 5, dt);
    if (!S.walkSnap && t - S.lastWalk > 160 && !S.keysWalk) {
      const w = S.walk, r = Math.round(w);
      S.walk = Math.abs(w - r) < 0.16 ? r : S.walkDir > 0 ? Math.ceil(w) : Math.floor(w);
      S.walkSnap = true;
      loadNode(S.walk);
    }
    if (S.walkSnap && Math.abs(S.s - S.walk) < 0.0015) arrive(S.walk);
  }
  // doors open automatically when walking through the entrance
  if (S.s > 1.4 && S.s < 2.95 && !Number.isInteger(S.s) && S.swT.doors < 1) setSwitch("doors", true);
  // handover to the still (200 ms)
  if (S.hand > 0) S.hand = Math.max(0, 1 - (t - S.handT0) / 200);
  // parallax 1.2 % / 0.8 %
  S.par[0] = damp(S.par[0], S.parT[0], 4, dt); S.par[1] = damp(S.par[1], S.parT[1], 4, dt);
  // drag tilt on the model views, spring back on release
  for (let i = 0; i < 2; i++) {
    const target = S.dragging ? S.tiltT[i] : 0;
    S.tiltV[i] += (target - S.tilt[i]) * 90 * dt; S.tiltV[i] *= Math.exp(-11 * dt); S.tilt[i] += S.tiltV[i] * dt;
  }
  // which node are we at
  const n = Math.round(S.s), at = Math.abs(S.s - n) < 1e-3 && !S.travel && S.pending == null;
  if (at && n !== S.node) enterNode(n);
  if (!at && S.node !== -1) leaveNode();
  // preload around
  const near = new Set([Math.floor(S.s), Math.ceil(S.s), clamp(Math.round(S.s) + (S.walkDir || 1), 0, LAST)]);
  for (const k of near) loadNode(k);
  if (gl && progStill) evictStillTex(new Set([...near, Math.round(S.s)]));
  S.hot = damp(S.hot, at && S.hand === 0 && !S.demo && S.zoomK === 0 ? 1 : 0, at ? 8 : 14, dt);
}

/* ================================================================ nodes, hotspots, cards */
const hot = $("#hot"), place = $("#place"), hero = $("#hero");
let spots = [];
function enterNode(n) {
  S.node = n;
  const id = productAt(n);
  place.innerHTML = id ? `${NAMES[n]}<small>${n - 3} / 8</small>` : NAMES[n];
  hero.style.display = n === 1 && !S.heroSeen ? "block" : "none";
  for (const lab of document.querySelectorAll("#switches label")) lab.classList.toggle("na", !VARIANTS[n].includes(lab.dataset.sw));
  buildSpots(n);
  const reveal = $("#mini");
  reveal.animate([{ opacity: getComputedStyle(reveal).opacity }, { opacity: n >= 2 ? 1 : 0 }], { duration: 400, fill: "forwards" });
}
function leaveNode() { S.node = -1; closeCard(); hero.style.display = "none"; }
function logo(id) { return `branding/${id}.svg`; }
function buildSpots(n) {
  hot.textContent = ""; spots = [];
  const m = meta.nodes[n]; if (!m) return;
  const [x0, x1] = isPano(n) ? [P0.x0, P0.x1] : [0, 1];
  for (const tg of m.tags) {
    if (tg.x < x0 + 0.01 || tg.x > x1 - 0.01 || tg.y < -0.05 || tg.y > 1.05) continue;
    const id = productAt(tg.to);
    const b = document.createElement("button"); b.className = "tag";
    b.innerHTML = id ? `<img src="${logo(id)}" alt="">${P[id].short}<i>${P[id].name}</i>` : tg.to === 3 ? `<img src="${logo("erp")}" alt="">Accueil<i>Entrer</i>` : NAMES[tg.to];
    if (n === 2) b.innerHTML = `<img src="${logo("erp")}" alt="">Entrer<i>Accueil</i>`;
    if (n === 3 && id) b.innerHTML = `<img src="${logo(id)}" alt="">${P[id].short}<i>Premier bureau</i>`;
    b.addEventListener("click", () => travelTo(tg.to));
    hot.appendChild(b); spots.push({ el: b, x: tg.x, y: tg.y, tag: true, ax: 0, ay: 0.5 });
  }
  for (const d of m.dots) {
    const id = productAt(n);
    const b = document.createElement("button"); b.className = "dot"; b.setAttribute("aria-label", dotTitle(n, d.key));
    b.style.setProperty("--c", id ? P[id].color : "#1F4F8F");
    b.innerHTML = "<s></s><b></b>";
    b.addEventListener("mouseenter", () => b.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)" }], { duration: 180, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" }));
    b.addEventListener("mouseleave", () => b.animate([{ transform: "scale(1.22)" }, { transform: "scale(1)" }], { duration: 180, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" }));
    const spot = { el: b, x: d.x, y: d.y, key: d.key, n };
    b.addEventListener("click", (e) => { e.stopPropagation(); openCard(spot); });
    if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
      b.querySelector("s").animate([{ transform: "scale(.7)", opacity: 0.9 }, { transform: "scale(1.6)", opacity: 0 }], { duration: 1800, iterations: Infinity, easing: "ease-out", delay: spots.length * 220 });
    hot.appendChild(b); spots.push(spot);
  }
}
function dotTitle(n, key) {
  const id = productAt(n);
  if (id) return { tv: P[id].name, desk: "Essayer la démo", side: "Vidéo explicative", special: P[id].special[0] }[key] || "";
  return { hours: "Solvaryn", lamps: "Éclairage extérieur", welcome: "Choisir un bureau", desk: "Les licences" }[key] || "";
}
function placeSpots(v) {
  hot.style.opacity = S.hot.toFixed(3);
  hot.style.visibility = S.hot < 0.02 ? "hidden" : "visible";
  if (S.hot < 0.02) return;
  const k = 0.86 + 0.14 * S.hot;
  for (const sp of spots) {
    const [x, y] = toScreen(sp.x, sp.y, v);
    const vis = x > -40 && x < innerWidth + 40 && y > 50 && y < innerHeight - 30;
    sp.el.style.display = vis ? "" : "none";
    if (sp.tag) sp.el.style.transform = `translate(${x.toFixed(1)}px,${(y - 18).toFixed(1)}px) scale(${k.toFixed(3)})`;
    else sp.el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    sp.sx = x; sp.sy = y;
  }
  if (card.spot) positionCard();
}

const card = $("#card");
card.spot = null;
function cardHTML(sp) {
  const n = sp.n, id = productAt(n);
  if (sp.menu) return `<div class="kicker">Les bureaux</div><h3>Où voulez-vous aller ?</h3><div class="links">${ORDER.map((o, i) => `<button data-go="${i + 4}"><img src="${logo(o)}" alt="">${P[o].short}</button>`).join("")}<button data-go="3"><img src="${logo("erp")}" alt="">Accueil</button><button data-go="0"><img src="${logo("erp")}" alt="">Plan</button></div>`;
  if (id) {
    const p = P[id], pr = PRICES[id];
    const price = `<div class="price"><div>Abonnement annuel<b>${fmt(pr.subscription)}</b>par poste</div><div>Licence à vie<b>${fmt(pr.lifetime)}</b>par poste</div></div>`;
    switch (sp.key) {
      case "tv": return `<div class="kicker">Bureau ${p.short}</div><h3>${p.name}</h3><p>${p.text}</p><ul>${p.facts.map((f) => `<li>${f}</li>`).join("")}</ul>${price}<div class="row"><button class="btn p" data-add="${id}">Ajouter à mon espace</button><button class="btn" data-demo="shots">Essayer la démo</button></div>`;
      case "desk": return `<div class="kicker">Démo</div><h3>Le logiciel, en vrai</h3><img class="shot" src="shots/${id}-1.jpg" alt="Écran de ${p.name}"><p style="margin-top:10px">Entrez dans l'écran : la vraie interface, enregistrée sur des données réelles.</p><div class="row"><button class="btn p" data-demo="shots">Essayer la démo</button></div>`;
      case "side": return `<div class="kicker">Vidéo</div><h3>${p.name} en une minute</h3><p>Une prise en main filmée dans le logiciel : création, saisie, impression.</p><img class="shot" src="shots/${id}-2.jpg" alt=""><div class="row"><button class="btn p" data-demo="video">Regarder la vidéo</button><a class="btn" href="${contactHref(p.name)}" target="_blank" rel="noopener">Nous contacter · essai</a></div>`;
      case "special": return `<div class="kicker">Dans ce bureau</div><h3>${p.special[0]}</h3><p>${p.special[1]}</p>${price}<div class="row"><button class="btn p" data-add="${id}">Ajouter à mon espace</button></div>`;
    }
  }
  switch (sp.key) {
    case "hours": return `<div class="kicker">Solvaryn</div><h3>Des logiciels faits pour l'Algérie</h3><p>Huit logiciels de gestion, installés sur vos postes Windows.</p><ul><li>Fonctionne hors ligne, sans abonnement cloud</li><li>Montants en dinars, TVA 9 % et 19 %, timbre</li><li>Français, English, العربية</li><li>Essai gratuit 30 jours</li></ul><div class="row"><button class="btn p" data-go="3">Entrer</button></div>`;
    case "lamps": return `<div class="kicker">Ambiance</div><h3>Éclairage extérieur</h3><p>Le parvis s'éclaire à la tombée du jour.</p><label class="switchrow">Éclairage extérieur <input type="checkbox" class="tg" data-sw="exterior" ${S.swT.exterior ? "checked" : ""}></label>`;
    case "welcome": return `<div class="kicker">Accueil</div><h3>Choisissez un bureau</h3><p>Chaque logiciel a son bureau. L'ERP les réunit tous.</p><div class="links">${ORDER.map((o, i) => `<button data-go="${i + 4}"><img src="${logo(o)}" alt="">${P[o].short}</button>`).join("")}</div>`;
    case "desk": return `<div class="kicker">Accueil</div><h3>Les licences</h3><ul><li><b>Essai gratuit</b> : 30 jours, toutes les fonctions</li><li><b>Abonnement annuel</b> : mises à jour incluses</li><li><b>Licence à vie</b> : un seul paiement</li></ul><p style="margin-top:10px">La clé de licence est signée et s'active hors ligne. Aucun paiement n'est demandé sur ce site.</p><div class="row"><button class="btn p" data-ws="1">Ouvrir mon espace</button></div>`;
  }
  return "";
}
function openCard(sp) {
  if (card.spot === sp) { closeCard(); return; }
  closeWs();
  const id = productAt(sp.n);
  card.style.setProperty("--c", id ? P[id].color : "#1F4F8F");
  card.innerHTML = `<button class="x" aria-label="Fermer">✕</button>` + cardHTML(sp);
  card.spot = sp; card.style.display = "block";
  positionCard();
  card.animate([{ transform: card.style.transform + " scale(.92)", opacity: 0 }, { transform: card.style.transform + " scale(1)", opacity: 1 }], { duration: 350, easing: "cubic-bezier(.2,.7,.2,1)" });
  card.querySelector(".x").focus({ preventScroll: true });
}
function positionCard() {
  const sp = card.spot, w = card.offsetWidth, h = card.offsetHeight;
  let x, y, ox, oy;
  const ax = sp.sx ?? innerWidth / 2, ay = sp.sy ?? innerHeight / 2;
  if (innerWidth < 600) { x = (innerWidth - w) / 2; y = clamp(ay > innerHeight / 2 ? ay - h - 26 : ay + 26, 64, innerHeight - h - 70); }
  else {
    const left = ax > innerWidth * 0.56;
    x = left ? ax - w - 26 : ax + 26;
    const up = ay > innerHeight * 0.6;
    y = clamp(up ? ay - h + 30 : ay - 30, 70, innerHeight - h - 80);
  }
  x = clamp(x, 10, innerWidth - w - 10);
  ox = clamp(ax - x, 0, w); oy = clamp(ay - y, 0, h);
  card.style.transformOrigin = `${ox}px ${oy}px`;
  card.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
}
function closeCard() {
  if (!card.spot) return;
  const tr = card.style.transform; card.spot = null;
  const a = card.animate([{ transform: tr + " scale(1)", opacity: 1 }, { transform: tr + " scale(.94)", opacity: 0 }], { duration: 160, easing: "ease-in" });
  a.onfinish = () => { if (!card.spot) card.style.display = "none"; };
}
card.addEventListener("click", (e) => {
  const t = e.target.closest("button,input,a"); if (!t) return;
  if (t.classList.contains("x")) return closeCard();
  if (t.dataset.go) return travelTo(+t.dataset.go);
  if (t.dataset.add) return addToWs(t.dataset.add, t);
  if (t.dataset.demo) { const sp = card.spot; closeCard(); return openDemo(productAt(sp.n), t.dataset.demo, sp); }
  if (t.dataset.ws) { closeCard(); return openWs(); }
  if (t.dataset.sw) setSwitch(t.dataset.sw, t.checked);
});

/* ================================================================ switches */
const swBox = $("#switches");
function setSwitch(k, on) {
  S.swT[k] = on ? 1 : 0;
  const inp = swBox.querySelector(`[data-sw="${k}"] input`); if (inp) inp.checked = on;
}
swBox.addEventListener("change", (e) => { const lab = e.target.closest("label"); if (lab) setSwitch(lab.dataset.sw, e.target.checked); });
$("#swToggle").addEventListener("click", () => {
  const closed = swBox.classList.toggle("closed");
  $("#swToggle").textContent = closed ? "▸" : "▾"; $("#swToggle").setAttribute("aria-expanded", String(!closed));
});
if (MOBILE) { swBox.classList.add("closed"); $("#swToggle").textContent = "▸"; }
if (MOBILE) $("#hint").textContent = "Glissez ← → pour regarder · ↑ ↓ pour avancer";

/* ================================================================ demo (zoom into the monitor, then the real software) */
const demo = $("#demo"), video = demo.querySelector("video"), shotview = demo.querySelector(".shotview");
let demoId = null, demoOrigin = [innerWidth / 2, innerHeight / 2];
function openDemo(id, tab, sp) {
  if (!id || S.demo) return;
  S.demo = true; demoId = id; closeWs();
  const n = Math.round(S.s);
  const desk = (meta.nodes[n]?.dots || []).find((d) => d.key === (tab === "video" ? "side" : "desk"));
  const target = (sp && (sp.key === "desk" || sp.key === "side" || sp.key === "tv") ? sp : desk) || { x: 0.5, y: 0.53 };
  S.zoomC = [target.x, target.y - 0.03];
  demoOrigin = [target.sx ?? innerWidth / 2, target.sy ?? innerHeight / 2];
  S.zoomAnim = { from: S.zoomK, to: 1, t0: now(), dur: 1050, done: () => showDemo(id, tab) };
}
function showDemo(id, tab) {
  const p = P[id];
  demo.style.setProperty("--c", p.color);
  demo.querySelector(".head img").src = logo(id);
  demo.querySelector(".head h3").textContent = p.name;
  demo.querySelector(".foot .sp").textContent = p.text;
  $("#demoDl").href = contactHref(p.name);
  const big = shotview.querySelector("img"), th = shotview.querySelector(".thumbs");
  th.innerHTML = [1, 2, 3].map((k) => `<button aria-current="${k === 1}" data-k="${k}"><img src="shots/${id}-${k}.jpg" alt="Écran ${k}"></button>`).join("");
  big.src = `shots/${id}-1.jpg`; big.alt = `Écran de ${p.name}`;
  video.src = `videos/${id}.mp4`;
  setTab(tab);
  demo.style.display = "block";
  demo.style.transformOrigin = `${demoOrigin[0]}px ${demoOrigin[1]}px`;
  demo.animate([{ transform: "scale(.06)", opacity: 0, borderRadius: "60px" }, { transform: "scale(1)", opacity: 1, borderRadius: "0px" }], { duration: 480, easing: "cubic-bezier(.2,.7,.2,1)" });
  demo.querySelector("#demoBack").focus({ preventScroll: true });
}
function setTab(tab) {
  for (const b of demo.querySelectorAll(".tabs button")) b.setAttribute("aria-selected", String(b.dataset.tab === tab));
  const vid = tab === "video";
  video.style.display = vid ? "" : "none"; shotview.style.display = vid ? "none" : "grid";
  if (vid) video.play().catch(() => {}); else video.pause();
}
function closeDemo() {
  if (!S.demo) return;
  video.pause();
  const a = demo.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(.06)", opacity: 0 }], { duration: 380, easing: "cubic-bezier(.7,0,.2,1)" });
  a.onfinish = () => {
    demo.style.display = "none"; video.removeAttribute("src"); video.load();
    S.zoomAnim = { from: S.zoomK, to: 0, t0: now(), dur: 850, done: () => { S.demo = false; } };
  };
}
demo.querySelector(".tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setTab(b.dataset.tab); });
shotview.querySelector(".thumbs").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of shotview.querySelectorAll(".thumbs button")) x.setAttribute("aria-current", String(x === b));
  shotview.querySelector("img").src = `shots/${demoId}-${b.dataset.k}.jpg`;
});
$("#demoBack").addEventListener("click", closeDemo);
$("#demoAdd").addEventListener("click", (e) => addToWs(demoId, e.currentTarget));

/* ================================================================ workspace ("Mon espace") */
const ws = $("#ws"), wsBtn = $("#wsBtn"), wsCount = $("#wsCount"), wsLabel = $("#wsLabel");
let items = [];
try { items = JSON.parse(localStorage.getItem("solvaryn-ws") || "[]").filter((i) => P[i.id]); } catch { items = []; }
const save = () => { try { localStorage.setItem("solvaryn-ws", JSON.stringify(items)); } catch {} };
const lineTotal = (i) => (i.lic === "trial" ? 0 : PRICES[i.id][i.lic] * i.seats);
function renderWs() {
  wsCount.textContent = items.length;
  const list = $("#wsList");
  if (!items.length) list.innerHTML = `<div class="empty">Votre espace est vide. Dans chaque bureau, touchez l'écran mural puis « Ajouter à mon espace ».</div>`;
  else list.innerHTML = items.map((i, k) => `<div class="item" data-k="${k}"><div class="top"><img src="${logo(i.id)}" alt=""><b>${P[i.id].name}</b><button data-rm="${k}">Retirer</button></div>
    <div class="opts"><select data-f="lic" aria-label="Licence">${Object.entries(LICENSES).map(([v, l]) => `<option value="${v}" ${v === i.lic ? "selected" : ""}>${l}</option>`).join("")}</select>
    <label>Postes <input data-f="seats" type="number" min="1" max="500" value="${i.seats}"></label><span class="sum">${i.lic === "trial" ? "Gratuit" : fmt(lineTotal(i))}</span></div>
    <a class="dl" href="${contactHref(P[i.id].name)}" target="_blank" rel="noopener">Nous contacter pour l'installation</a></div>`).join("");
  $("#wsTotal").textContent = fmt(items.reduce((a, i) => a + lineTotal(i), 0));
  $("#quote").style.display = "none"; $("#copyBtn").style.display = "none";
}
$("#wsList").addEventListener("change", (e) => {
  const it = items[+e.target.closest(".item").dataset.k]; if (!it) return;
  if (e.target.dataset.f === "lic") it.lic = e.target.value;
  if (e.target.dataset.f === "seats") it.seats = clamp(Math.round(+e.target.value || 1), 1, 500);
  save(); renderWs();
});
$("#wsList").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { items.splice(+b.dataset.rm, 1); save(); renderWs(); } });
function addToWs(id, btn) {
  if (!items.some((i) => i.id === id)) { items.push({ id, lic: "subscription", seats: 1 }); save(); renderWs(); }
  wsCount.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 450, easing: "cubic-bezier(.2,.7,.2,1)" });
  wsLabel.textContent = "Ajouté"; wsLabel.classList.add("added");
  clearTimeout(addToWs.t); addToWs.t = setTimeout(() => { wsLabel.textContent = "Mon espace"; wsLabel.classList.remove("added"); }, 900);
  if (btn) { const old = btn.textContent; btn.textContent = "Ajouté ✓"; setTimeout(() => (btn.textContent = old), 900); }
}
function openWs() {
  if (ws.style.display === "block") return;
  closeCard(); renderWs();
  ws.style.display = "block"; wsBtn.setAttribute("aria-expanded", "true");
  ws.animate([{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 400, easing: "cubic-bezier(.2,.7,.2,1)" });
}
function closeWs() {
  if (ws.style.display !== "block") return;
  wsBtn.setAttribute("aria-expanded", "false");
  const a = ws.animate([{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-10px)" }], { duration: 400, easing: "cubic-bezier(.2,.7,.2,1)" });
  a.onfinish = () => (ws.style.display = "none");
}
wsBtn.addEventListener("click", () => (ws.style.display === "block" ? closeWs() : openWs()));
$("#quoteBtn").addEventListener("click", () => {
  const q = $("#quote");
  if (!items.length) { q.style.display = "block"; q.value = "Ajoutez d'abord un logiciel à votre espace."; return; }
  const d = new Date().toLocaleDateString("fr-FR");
  q.value = [`DEMANDE DE DEVIS — SOLVARYN`, `Date : ${d}`, ``,
    ...items.map((i) => `• ${P[i.id].name} — ${LICENSES[i.lic]} — ${i.seats} poste${i.seats > 1 ? "s" : ""} — ${i.lic === "trial" ? "gratuit" : fmt(lineTotal(i))}`),
    ``, `Total estimé : ${fmt(items.reduce((a, i) => a + lineTotal(i), 0))} HT`, ``,
    `Raison sociale : `, `NIF : `, `Contact : `, `Téléphone : `, `Wilaya : `, ``,
    `Aucun paiement n'a été effectué. Ce devis est indicatif.`].join("\n");
  q.style.display = "block"; $("#copyBtn").style.display = "";
});
$("#copyBtn").addEventListener("click", async () => {
  const q = $("#quote"); q.select();
  try { await navigator.clipboard.writeText(q.value); } catch { document.execCommand?.("copy"); }
  $("#copyBtn").textContent = "Copié ✓"; setTimeout(() => ($("#copyBtn").textContent = "Copier"), 1200);
});
renderWs();

/* ================================================================ minimap */
const mini = $("#mini"), mcv = mini.querySelector("canvas"), mctx = mcv.getContext("2d");
let planImg = null;
function miniPose(at = S.s) {
  if (!meta || at < 1.6) return null;
  let c = Math.min(Math.floor(at), 10), t = at - c;
  if (c < 1) return null;
  const sm = meta.clips[c]; if (!sm) return null;
  const f = t * (sm.length - 1), i = Math.min(sm.length - 2, Math.floor(f)), u = f - i;
  const a = sm[i], b = sm[i + 1];
  let da = b[2] - a[2]; while (da > 180) da -= 360; while (da < -180) da += 360;
  return [mix(a[0], b[0], u), mix(a[1], b[1], u), a[2] + da * u];
}
function drawMini() {
  if (!planImg) return;
  const W = mcv.width, H = mcv.height, cr = meta.minimap.crop;
  const iw = planImg.naturalWidth, ih = planImg.naturalHeight;
  mctx.drawImage(planImg, cr.x * iw, cr.y * ih, cr.w * iw, cr.h * ih, 0, 0, W, H);
  const p = miniPose(); if (!p) return;
  const x = clamp(p[0], 0.03, 0.97) * W, y = clamp(p[1], 0.03, 0.97) * H, a = (p[2] * Math.PI) / 180;
  const dx = Math.sin(a), dy = -Math.cos(a);
  const g = mctx.createRadialGradient(x, y, 0, x, y, 60);
  g.addColorStop(0, "rgba(31,79,143,.55)"); g.addColorStop(1, "rgba(31,79,143,0)");
  mctx.fillStyle = g; mctx.beginPath(); mctx.moveTo(x, y);
  mctx.arc(x, y, 60, Math.atan2(dy, dx) - 0.55, Math.atan2(dy, dx) + 0.55); mctx.closePath(); mctx.fill();
  mctx.fillStyle = "#fff"; mctx.beginPath(); mctx.arc(x, y, 8, 0, 7); mctx.fill();
  mctx.fillStyle = "#1F4F8F"; mctx.beginPath(); mctx.arc(x, y, 5.5, 0, 7); mctx.fill();
}

/* ================================================================ input */
const stage = $("#stage"), tilt = $("#tilt");
let drag = null;
stage.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".tag,.dot,#card") || S.demo) return;
  drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, moved: false, touch: e.pointerType !== "mouse", axis: null };
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener("pointermove", (e) => {
  if (!drag) {
    if (e.pointerType === "mouse") S.parT = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
    return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) { drag.moved = true; stage.classList.add("drag"); closeCard(); }
  if (!drag.moved) return;
  if (!drag.axis && drag.touch) drag.axis = Math.abs(e.clientY - drag.y0) > Math.abs(e.clientX - drag.x0) ? "y" : "x";
  const n = Math.round(S.s), at = Math.abs(S.s - n) < 1e-3;
  if (drag.touch && drag.axis === "y") { walkBy(-dy * 0.0042); return; }
  if (at) {
    const vw = view(isPano(n)).vw;
    S.lookT -= (dx / innerWidth) * vw * 1.15;
    if (n <= 1) { S.dragging = true; S.tiltT = [clamp((e.clientY - drag.y0) * -0.03, -7, 7), clamp((e.clientX - drag.x0) * 0.035, -9, 9)]; }
  }
});
const endDrag = () => { if (!drag) return; drag = null; S.dragging = false; stage.classList.remove("drag"); };
stage.addEventListener("pointerup", endDrag); stage.addEventListener("pointercancel", endDrag);
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !drag) S.parT = [0, 0]; });
function walkBy(d) {
  if (S.demo) return;
  if (S.travel) { S.travel = null; }
  S.pending = null;
  closeCard(); closeWs();
  S.walk = clamp((S.walk ?? S.s) + d, 0, LAST);
  S.walkDir = Math.sign(d) || S.walkDir; S.lastWalk = now(); S.walkSnap = false;
  loadNode(Math.floor(S.walk)); loadNode(Math.ceil(S.walk));
}
addEventListener("wheel", (e) => {
  if (e.target.closest?.("#ws,#card,#demo")) return;
  e.preventDefault();
  const px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
  walkBy(clamp(px * 0.0011, -0.42, 0.42));
}, { passive: false });
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input,select,textarea")) return;
  if (e.key === "Escape") { if (S.demo) closeDemo(); else { closeCard(); closeWs(); } return; }
  if (S.demo) return;
  if (e.key === "ArrowUp" || e.key === "w" || e.key === "z") { S.keysWalk = 1; e.preventDefault(); }
  if (e.key === "ArrowDown" || e.key === "s") { S.keysWalk = -1; e.preventDefault(); }
  if (e.key === "ArrowLeft" || e.key === "q" || e.key === "a") { S.keysLook = -1; e.preventDefault(); }
  if (e.key === "ArrowRight" || e.key === "d") { S.keysLook = 1; e.preventDefault(); }
  if (e.key === "PageDown") travelTo(Math.round(S.s) + 1);
  if (e.key === "PageUp") travelTo(Math.round(S.s) - 1);
});
addEventListener("keyup", (e) => {
  if (["ArrowUp", "ArrowDown", "w", "z", "s"].includes(e.key) && S.keysWalk) { S.keysWalk = 0; S.lastWalk = now(); }
  if (["ArrowLeft", "ArrowRight", "q", "a", "d"].includes(e.key)) S.keysLook = 0;
});
document.addEventListener("pointerdown", (e) => {
  if (card.spot && !e.target.closest("#card,.dot,#menuBtn")) closeCard();
  if (ws.style.display === "block" && !e.target.closest("#ws,#wsBtn,[data-add],[data-ws]")) closeWs();
});
$("#planBtn").addEventListener("click", () => travelTo(0));
$("#prevBtn").addEventListener("click", () => travelTo(Math.round(S.s) - 1));
$("#nextBtn").addEventListener("click", () => travelTo(Math.round(S.s) + 1));
$("#enterBtn").addEventListener("click", () => { S.heroSeen = true; hero.style.display = "none"; travelTo(3); });
$("#menuBtn").addEventListener("click", (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  const sp = { menu: true, n: Math.round(S.s), sx: r.left + r.width / 2, sy: r.top - 8 };
  if (card.spot?.menu) return closeCard();
  openCard(sp);
});

/* ================================================================ loop */
let last = now();
let prevS = S.s;
function frame() {
  const t = now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
  update(dt);
  speedStep = clamp(Math.round(Math.abs(S.s - prevS) * (FRAMES - 1)), 1, 6); prevS = S.s;
  const v = render();
  if (v) placeSpots(v);
  const n0 = Math.round(S.s);
  tilt.style.transform = n0 <= 1 && (Math.abs(S.tilt[0]) + Math.abs(S.tilt[1]) > 0.01)
    ? `perspective(1400px) rotateX(${S.tilt[0].toFixed(3)}deg) rotateY(${S.tilt[1].toFixed(3)}deg) scale(${(1 + (Math.abs(S.tilt[0]) + Math.abs(S.tilt[1])) * 0.006).toFixed(4)})` : "";
  drawMini();
  requestAnimationFrame(frame);
}

/* ================================================================ boot + loader */
const loader = $("#loader"), fill = loader.querySelector(".wm span");
async function boot() {
  meta = await (await fetch("hq/meta.json")).json();
  const c = meta.crop;
  P0 = { x0: -c.x / c.w, x1: (1 - c.x) / c.w, y0: -c.y / c.h, y1: (1 - c.y) / c.h };
  if (!gl || !progStill) {
    const note = $("#fallbackNote");
    note.textContent = gl ? "Mode simplifié : votre carte graphique limite les effets d'ambiance." : "Mode simplifié : WebGL n'est pas disponible sur ce navigateur.";
    note.style.display = "block"; setTimeout(() => (note.style.display = "none"), 6000);
  }
  planImg = new Image(); planImg.src = "hq/n0-base.jpg";
  const start = Math.round(S.s);
  const first = [loadNode(start), loadNode(1), loadNode(2), loadNode(3)];
  startDecoders();
  let p = 0;
  const t0 = now();
  await new Promise((resolve) => {
    let stillsDone = false;
    Promise.all(first).then(() => (stillsDone = true));
    (function tick() {
      const frames = (store[1].count + store[2].count) / (2 * FRAMES);
      const target = 0.35 * (stillsDone ? 1 : [1, 2, 3].filter(nodeReady).length / 3) + 0.65 * frames;
      p = Math.max(p, target);
      fill.style.clipPath = `inset(${((1 - (0.16 + 0.84 * p)) * 100).toFixed(2)}% 0 0 0)`;
      if ((stillsDone && frames >= 1) || (stillsDone && now() - t0 > 20000)) return resolve();
      requestAnimationFrame(tick);
    })();
  });
  fill.style.clipPath = "inset(0 0 0 0)";
  requestAnimationFrame(frame);
  await new Promise((r) => setTimeout(r, 180));
  const a = loader.animate([{ clipPath: "inset(0 0 0% 0)" }, { clipPath: "inset(0 0 100% 0)" }], { duration: 700, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" });
  a.onfinish = () => loader.remove();
}
boot().catch((e) => { console.error(e); $("#loaderText").textContent = "La visite n'a pas pu se charger. Rechargez la page."; });

/* test hooks (read-only state for automated checks) */
window.__hq = { S, miniPose, store, travelTo, walkBy, openDemo: (id, tab) => openDemo(id, tab, null), closeDemo, addToWs, setSwitch, get items() { return items; } };
})();

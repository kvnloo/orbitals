/*! orbitals 0.3.0 adapters/ice-orb | MIT | Kevin Rajan. Bundles thinking-orbs/engine (MIT, Jakub Antalik), ice-orb (MIT, Kevin Rajan) and the vector build of the jarvis orb (MIT, thestack-ai). */

// node_modules/ice-orb/dist/ice-orb-bare.js
/*! ice-orb 0.1.0 | MIT | Kevin Rajan */
var ICE = {
  core: ["#FFFFFF", "#D6E6FF", "#7FA3D6"],
  // gradient stops at 0 / 0.55 / 1
  glowOuter: "#9FC6FF",
  glowInner: "#F2F7FF",
  speck: "#0A2A3A",
  ring: "#CFE0FF"
};
var resolveTheme = (theme) => !theme || theme === "ice" ? ICE : { ...ICE, ...theme };
function hash(i) {
  let x = (Math.imul(i >>> 0, 2654435761) ^ 2654435769) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519) >>> 0;
  x ^= x >>> 13;
  return (x >>> 0) % 1e4 / 1e4;
}
var r3 = (x) => Math.round(x * 1e3) / 1e3;
var MODE_LEVELS = {
  idle: { listen: 0, talk: 0, think: 0 },
  listening: { listen: 1, talk: 0, think: 0 },
  thinking: { listen: 0, talk: 0, think: 1 },
  talking: { listen: 0, talk: 1, think: 0 }
};
function orbScene(state, t) {
  const { cx = 0, cy = 0, radius = 46, listen = 0, talk = 0, think = 0, opacity = 1, theme } = state;
  const th = resolveTheme(theme);
  const o = opacity;
  if (o <= 3e-3) return [];
  const br = 1 + 0.03 * Math.sin(t * 2.1) + 0.08 * talk * Math.abs(Math.sin(t * 17));
  const r = radius * br;
  const out = [
    { k: "glow", cx, cy, r: r * 3.4, color: th.glowOuter, opacity: 0.55 * o },
    { k: "glow", cx, cy, r: r * 1.9, color: th.glowInner, opacity: 0.6 * o },
    { k: "core", cx, cy, r, opacity: o, stops: th.core }
  ];
  const spin = 1 + 1.6 * think;
  for (let i = 0; i < 9; i++) {
    const a = t * spin * (0.9 + 0.13 * i) + i * 0.7;
    const rad = r * (0.32 + 0.38 * hash(i));
    out.push({ k: "dot", cx: cx + rad * Math.cos(a), cy: cy + rad * Math.sin(a) * 0.8, r: r * 0.06, fill: th.speck, opacity: 0.22 * o });
  }
  if (listen > 0.01) {
    for (let j = 0; j < 2; j++) {
      const ph = (t * 0.9 + j * 0.5) % 1;
      out.push({ k: "ring", cx, cy, r: r * (1.15 + 0.9 * ph), stroke: th.ring, width: 2.5, dash: null, opacity: listen * (1 - ph) * 0.7 * o });
    }
  }
  return out;
}
var fmt = (n) => String(r3(n));
function sceneToSVG(scene, id = "io") {
  const defs = [];
  const body = [];
  let gi = 0;
  let coreDef = false;
  for (const p of scene) {
    if (p.opacity <= 3e-3) continue;
    if (p.k === "glow") {
      const gid = `${id}-g${gi++}`;
      defs.push(`<radialGradient id="${gid}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${p.color}" stop-opacity="0.85"/><stop offset="0.35" stop-color="${p.color}" stop-opacity="0.32"/><stop offset="1" stop-color="${p.color}" stop-opacity="0"/></radialGradient>`);
      body.push(`<circle cx="${fmt(p.cx)}" cy="${fmt(p.cy)}" r="${fmt(p.r)}" fill="url(#${gid})" opacity="${fmt(p.opacity)}"/>`);
    } else if (p.k === "core") {
      const gid = `${id}-core`;
      if (!coreDef) {
        coreDef = true;
        defs.push(`<radialGradient id="${gid}" cx="0.4" cy="0.36" r="0.7"><stop offset="0" stop-color="${p.stops[0]}"/><stop offset="0.55" stop-color="${p.stops[1]}"/><stop offset="1" stop-color="${p.stops[2]}"/></radialGradient>`);
      }
      body.push(`<circle cx="${fmt(p.cx)}" cy="${fmt(p.cy)}" r="${fmt(p.r)}" fill="url(#${gid})" opacity="${fmt(p.opacity)}"/>`);
    } else if (p.k === "dot") {
      body.push(`<circle cx="${fmt(p.cx)}" cy="${fmt(p.cy)}" r="${fmt(p.r)}" fill="${p.fill}" opacity="${fmt(p.opacity)}"/>`);
    } else if (p.k === "ring") {
      const extra = p.dash ? ` stroke-dasharray="${p.dash}"` : "";
      body.push(`<circle cx="${fmt(p.cx)}" cy="${fmt(p.cy)}" r="${fmt(p.r)}" fill="none" stroke="${p.stroke}" stroke-width="${p.width}"${extra} opacity="${fmt(p.opacity)}"/>`);
    }
  }
  return `<defs>${defs.join("")}</defs>${body.join("")}`;
}
var lanes = null;
function needLanes() {
  if (!lanes) throw new Error('IceOrb: lanes requested but the lanes module is not loaded. Import "ice-orb" (full) instead of "ice-orb/bare".');
  return lanes;
}
function levelsFor(state = "idle") {
  return MODE_LEVELS[state] || MODE_LEVELS.idle;
}
function renderIceOrbSVG(state = {}, t = 0) {
  const radius = state.radius ?? 46;
  const lanesOn = state.lanes ? state.lanes === true ? needLanes().DEFAULT_LANES : state.lanes : null;
  const size = state.size ?? Math.ceil((lanesOn ? 2 * 160 / 40 * radius + 2 * 30 * radius / 46 : 7 * radius) * 1) + 8;
  const cx = state.cx ?? size / 2;
  const cy = state.cy ?? size / 2;
  const lv = { ...levelsFor(state.state), ...pick(state, ["listen", "talk", "think"]) };
  const base = { cx, cy, radius, opacity: state.opacity ?? 1, theme: state.theme };
  const scene = [];
  if (lanesOn) scene.push(...needLanes().laneScene({ ...base, lanes: lanesOn, split: state.split ?? 1, busy: state.busy || {} }, t));
  scene.push(...orbScene({ ...base, ...lv }, t));
  const inner = sceneToSVG(scene, state.id || "io");
  if (state.bare) return inner;
  const bg = state.background ? `<rect width="${size}" height="${size}" fill="${state.background}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${bg}${inner}</svg>`;
}
function pick(o, ks) {
  const r = {};
  for (const k of ks) if (o[k] !== void 0) r[k] = o[k];
  return r;
}

// src/math.js
var TAU = Math.PI * 2;
var clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
var io = (x) => {
  x = clamp01(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

// src/adapters/ice-orb.js
var ICE_INPUT = Object.freeze({
  listening: "listen",
  "barge-in": "listen",
  speaking: "talk",
  answered: "talk",
  thinking: "think",
  dispatching: "think",
  working: "think",
  searching: "think",
  escalating: "think",
  council: "think"
});
var level = (state, which) => ICE_INPUT[state] === which ? 1 : 0;
var iceOrbAdapter = {
  name: "ice-orb",
  ethos: "One ice-white glass sphere: breath, nine drifting specks, listen rings, a talking flutter, a quicker drift while thinking. Continuous levels, no modes.",
  modeOf: (state) => ICE_INPUT[state] ? `ice-${ICE_INPUT[state]}` : "ice-rest",
  pad: (size) => size * 0.9,
  marks(state, t, o) {
    const ease = o.theme?.motion?.ease ?? 0.44;
    const x = o.reduce || o.prev == null || o.since == null ? 1 : io(clamp01((t - o.since) / ease));
    const mixed = (which) => o.reduce ? 0 : level(o.prev, which) * (1 - x) + level(state, which) * x;
    const theme = state === "error" ? { glowOuter: o.theme.bad, glowInner: "#ffe8e4" } : void 0;
    const id = `ice${Math.round(o.cx)}x${Math.round(o.cy)}`;
    return `<g data-orb="${state}" data-orb-mode="${this.modeOf(state)}">` + renderIceOrbSVG({ cx: o.cx, cy: o.cy, radius: o.size / 2, listen: mixed("listen"), talk: mixed("talk"), think: mixed("think"), theme, id, bare: true }, o.reduce ? 0.6 : t) + "</g>";
  }
};
export {
  ICE_INPUT,
  iceOrbAdapter
};

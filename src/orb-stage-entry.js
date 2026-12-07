// Self-contained floating-orb stage for embedded WebViews (z0live Android overlay, Elements mobile,
// Taku OS surfaces, desktop floating orb). Zero network calls, transparent background, uncapped 120Hz rAF.
import { mountLaneOrbit, mountVoiceOrb, THEME_NAMES } from './index.js'

const ORB_FAMILIES = ['jarvis-orb', 'ice-orb', 'thinking-orbs']
const VALID_ORBS = new Set(ORB_FAMILIES)
const VALID_THEMES = new Set(THEME_NAMES)

function parseHash() {
  try {
    const raw = (location.hash || location.search || '').replace(/^[#?]/, '')
    if (!raw) return {}
    const out = {}
    for (const part of raw.split('&')) {
      const [k, v] = part.split('=')
      if (k) out[decodeURIComponent(k)] = decodeURIComponent(v || '')
    }
    return out
  } catch {
    return {}
  }
}

function normalizeConfig(input, base) {
  const src = input && typeof input === 'object' ? input : {}
  const orb = VALID_ORBS.has(src.orb) ? src.orb : base.orb
  const theme = VALID_THEMES.has(src.theme) ? src.theme : base.theme
  const sizeNum = Number(src.size)
  const size = Number.isFinite(sizeNum) && sizeNum >= 48 && sizeNum <= 640 ? Math.round(sizeNum) : base.size
  const fpsNum = Number(src.fps)
  const fps = Number.isFinite(fpsNum) && fpsNum >= 15 && fpsNum <= 1000 ? Math.round(fpsNum) : base.fps
  const reduce = src.reduce === true || src.reduce === 'true' ? true : src.reduce === false || src.reduce === 'false' ? false : base.reduce
  return { orb, theme, size, fps, reduce }
}

function createStage(host) {
  const init = {
    orb: 'jarvis-orb',
    theme: 'jarvis',
    size: 168,
    fps: 1000, // uncapped: follows 60/90/120Hz display vsync cleanly
    reduce: 'auto',
  }
  let config = normalizeConfig({ ...parseHash(), ...(window.__Z0_ORB_INIT__ || {}) }, init)
  let state = 'idle'
  let level = 0
  let lanesData = null
  let mounted = null
  let mode = 'orb'

  function remount() {
    if (mounted) {
      mounted.destroy()
      mounted = null
    }
    host.innerHTML = ''
    const hasActiveLanes =
      lanesData &&
      typeof lanesData === 'object' &&
      lanesData.lanes &&
      Object.keys(lanesData.lanes).length > 0

    if (hasActiveLanes) {
      mode = 'lanes'
      mounted = mountLaneOrbit(host, {
        theme: config.theme,
        orb: config.orb,
        size: config.size,
        fps: config.fps,
        reduce: config.reduce,
      })
      mounted.update(lanesData)
      mounted.setCall(state)
    } else {
      mode = 'orb'
      mounted = mountVoiceOrb(host, {
        theme: config.theme,
        orb: config.orb,
        size: config.size,
        fps: config.fps,
        reduce: config.reduce,
        state,
        level,
      })
    }
  }

  remount()

  const api = {
    orbs: ORB_FAMILIES,
    themes: THEME_NAMES,
    setConfig(next) {
      const merged = normalizeConfig(next, config)
      const changed =
        merged.orb !== config.orb ||
        merged.theme !== config.theme ||
        merged.size !== config.size ||
        merged.fps !== config.fps ||
        merged.reduce !== config.reduce
      config = merged
      if (changed) remount()
      return api.getState()
    },
    setState(nextState, extra) {
      state = typeof nextState === 'string' && nextState.trim() ? nextState.trim() : 'idle'
      if (mode === 'lanes') {
        mounted?.setCall?.(state, extra)
      } else {
        mounted?.setState?.(state)
      }
      return api.getState()
    },
    setLevel(v) {
      level = Math.max(0, Math.min(1, Number(v) || 0))
      if (mode === 'orb') mounted?.setLevel?.(level)
      return level
    },
    setLanes(blackboardJson) {
      const hadLanes = mode === 'lanes'
      lanesData = blackboardJson && typeof blackboardJson === 'object' ? blackboardJson : null
      const wantLanes = Boolean(lanesData && lanesData.lanes && Object.keys(lanesData.lanes).length > 0)
      if (wantLanes !== hadLanes) {
        remount()
      } else if (wantLanes) {
        mounted?.update?.(lanesData)
      }
      return api.getState()
    },
    receive(msg) {
      if (!msg || typeof msg !== 'object') return api.getState()
      if (msg.config) api.setConfig(msg.config)
      if (msg.lanes !== undefined) api.setLanes(msg.lanes)
      if (msg.state !== undefined) api.setState(msg.state, msg.extra)
      if (msg.level !== undefined) api.setLevel(msg.level)
      return api.getState()
    },
    getState() {
      return { ...config, state, level, mode }
    },
  }
  return api
}

const root = document.getElementById('z0-orb-stage') || document.body
window.Z0Orb = createStage(root)
window.addEventListener('message', ev => {
  try {
    const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data
    if (data && data.kind === 'z0.orb') window.Z0Orb.receive(data)
  } catch {
    // Ignore non-orb messages
  }
})

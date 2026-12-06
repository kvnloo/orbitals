// orbitals (formerly lanes-kit): a framework-free UI layer for agent orchestration and voice lanes. It draws the
// AODL swarm topologies as animated Orchestration Elements, and adds helper-model lanes orbiting a voice orb,
// a lane rail, a results-blackboard feed and a council around an orb library (thinking-orbs by default,
// ice-orb and jarvis-orb as further families) without restyling that library. Every renderX(state, t) is pure and
// returns a string; the mountX(el, opts) helpers add the loop, reduced motion and hover pause.
export { ORB_MODE, ORB_STATES, STILL_STATES, orbAdapter, orbAdapters, orbMode, registerOrbAdapter, renderVoiceOrb, voiceOrbMarks } from './orb.js'
export { thinkingOrbsAdapter } from './adapters/thinking-orbs.js'
export { ICE_INPUT, iceOrbAdapter } from './adapters/ice-orb.js'
export { jarvisVectorAdapter } from './adapters/jarvis-orb/adapter.js'
export { MOOD_OF as JARVIS_MOOD } from './adapters/jarvis-orb/mood.js'
export { EPOCH_R, ORB, ORBIT_R, PERIOD, LOOP, PLANET, SLATE_Y, SPLIT_S, VIEW, VIEW_H, angularSpeed, lanePeriod, laneSplit, orbitLayout, orbitRadius, renderLaneOrbit, trailPoint } from './orbit.js'
export { TYPE_CPS, WORDS_PER_S, badges, laneRow, renderLaneRail, streamWords, typed } from './rail.js'
export { chainOf, feedFrom, feedInit, feedReduce, supersededOf } from './feed.js'
export { LAND, renderBlackboardFeed } from './feedView.js'
export { CALL_WORD, SPEECH_CPS, panelParts, renderCallLine, renderLanesPanel } from './panel.js'
export { PHONE_MAX, councilStatus, knowRows, phoneParts, renderKnowFeed, renderLaneChips, renderPhoneCaption, renderPhonePanel, renderPhoneTop, renderSheetBody, renderSheetPeek, sheetOpen, shortLabel } from './phone.js'
export { CATALOG, EFFORT_PIPS, LANE_STATES, ROLES, inferRole, isLaneStatus, normalize } from './model.js'
export { THEMES, THEME_NAMES, laneHue, roleTint, stateTone, theme } from './themes.js'
export { FX_DUR, fxFrom, fxFromReads, liveFx } from './fx.js'
export { buildView, callAt, createScenario, deriveLanes } from './script.js'
export { createLanesStore, createLoop, mountBlackboardFeed, mountElement, mountElementCard, mountLaneOrbit, mountLaneRail, mountLanesPanel, mountVoiceOrb } from './mount.js'
export { eo, io, lerp, prog, spring, springK, win } from './math.js'
export { StaleEpoch, createBlackboard } from './board.js'
export { CONTEXT_CAP, CONTEXT_KINDS, LANE_WEIGHT, LEAD_ORDER, VERIFIED_FLOOR, cardKind, combineConfidence, contextBoard, contextInit, contextReduce, contextTimeline, editSlot, isHeard, rankCards, readContext } from './context.js'
export { CB_LAYOUT, compactJson, renderContextBoard, renderVoiceSees } from './contextView.js'
// Orchestration Elements: the AODL coordination silhouettes (and the named C(RAID) program) as a periodic table.
export { AODL_GRAPHS, AODL_IR_MAP, AODL_SOURCE, AODL_VISUAL, CRAID_KINDS, ELEMENTS, ELEMENT_FAMILIES, ELEMENT_IDS, ELEMENT_STATES, elementFromAodl, elementMeta, elementSpecFromAodl, normalizeElement, ownerOf } from './elements.js'
export { CLAIMED_SLOW, ELEMENT_LOOP, ELEMENT_VIEW, elementPills, renderElement, renderElementCard, renderElementsTable } from './elementView.js'

/**
 * Pure helpers for template-bound one-off model switching.
 *
 * A send-mode template may bind a provider/model route. The Host switches the
 * session to that route for exactly one send and restores the previous
 * selection when that send's turn ends; the global default model is never
 * written. Entries come from the live Host LLM catalog and are matched by ids.
 *
 * The switch lifecycle is a small pure state machine (beginSendSwitch /
 * sendSwitchTurnStart / sendSwitchTurnEnd / sendSwitchTimeout / sendSwitchCancel)
 * so the race rules are unit-testable without a Host context. An entry is
 * `{ original, turn }`: `turn` is null until the send's turn/start is observed,
 * and only that exact turn's turn/end may restore the model.
 */

/** Whether a value names a complete provider/model route. */
function validRoute(value) {
  return value !== null && typeof value === 'object'
    && typeof value.provider === 'string' && value.provider !== ''
    && typeof value.model === 'string' && value.model !== ''
}

/** Stable key for one provider/model route. */
export function modelRouteKey(selection) {
  return validRoute(selection) ? `${selection.provider}\u0000${selection.model}` : ''
}

/**
 * First candidate that names both provider and model, returned as a route copy.
 * Used to resolve an auxiliary route across ordered fallbacks (session
 * projection, request header/context, live Agent choice, deployment default).
 */
export function pickModelRoute(candidates) {
  for (const candidate of candidates) {
    if (validRoute(candidate)) return { provider: candidate.provider, model: candidate.model }
  }
  return undefined
}

/** Whether two selections name the same provider/model route. */
export function sameModelRoute(left, right) {
  if (left === right) return true
  if (!validRoute(left) || !validRoute(right)) return false
  return left.provider === right.provider && left.model === right.model
}

/** Normalize one catalog group into selectable options; never trust ids blindly. */
export function modelOptionsFromCatalog(catalog) {
  const groups = Array.isArray(catalog?.groups) ? catalog.groups : []
  const options = []
  for (const group of groups) {
    if (group === null || typeof group !== 'object') continue
    const provider = group.id
    if (typeof provider !== 'string' || provider === '') continue
    const providerName = typeof group.name === 'string' && group.name !== '' ? group.name : provider
    const models = Array.isArray(group.models) ? group.models : []
    for (const model of models) {
      if (model === null || typeof model !== 'object') continue
      if (typeof model.id !== 'string' || model.id === '') continue
      const name = typeof model.name === 'string' && model.name !== '' ? model.name : model.id
      options.push({
        provider,
        model: model.id,
        label: `${providerName} / ${name}`,
        description: typeof model.description === 'string' ? model.description : '',
      })
    }
  }
  return options
}

/** Normalize a template's optional bound model; null means follow the session. */
export function normalizeTemplateModel(value) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('模板模型需为 provider/model 对象')
  const route = {
    provider: typeof value.provider === 'string' ? value.provider.trim() : '',
    model: typeof value.model === 'string' ? value.model.trim() : '',
  }
  if (!validRoute(route)) throw new Error('模板模型需同时指定 provider 与 model')
  return route
}

/** Validate a selection against the catalog and return a stored route copy. */
export function normalizeModelSelection(value, catalog) {
  if (!validRoute(value) || !Array.isArray(catalog?.groups)) return null
  let matched = false
  for (const group of catalog.groups) {
    if (group === null || typeof group !== 'object' || group.id !== value.provider) continue
    matched = true
    const models = Array.isArray(group.models) ? group.models : []
    if (!models.some((model) => model !== null && typeof model === 'object' && model.id === value.model)) return null
  }
  if (!matched) return null
  return { provider: value.provider, model: value.model }
}

/* ---- one-off send switch lifecycle (pure) ---- */

/**
 * Start a switch entry, or null when one is already in flight for the session
 * (the caller reports BUSY). `original` is the selection to restore afterwards.
 */
export function beginSendSwitch(existing, original) {
  if (existing !== undefined && existing !== null) return null
  return { original, turn: null }
}

/** Capture the send's turn on the first turn/start after the switch; later starts are ignored. */
export function sendSwitchTurnStart(entry, turn) {
  if (entry === undefined || entry === null || entry.turn !== null) return entry
  return { ...entry, turn }
}

/** 'restore' only when the ending turn is exactly the captured send turn. */
export function sendSwitchTurnEnd(entry, turn) {
  return entry !== undefined && entry !== null && entry.turn !== null && entry.turn === turn
    ? 'restore' : 'keep'
}

/** The no-start fallback may restore only while no turn has been captured. */
export function sendSwitchTimeout(entry) {
  return entry !== undefined && entry !== null && entry.turn === null ? 'restore' : 'keep'
}

/**
 * Client-side cancellation: restore immediately only before the send's turn
 * started; once a turn is captured, leave the restore to that turn's end so a
 * running turn is never re-modelled mid-flight.
 */
export function sendSwitchCancel(entry) {
  if (entry === undefined || entry === null) return 'none'
  return entry.turn === null ? 'restore' : 'keep'
}

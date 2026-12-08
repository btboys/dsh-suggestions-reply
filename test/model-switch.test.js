import assert from 'node:assert/strict'
import test from 'node:test'

import {
  beginSendSwitch,
  modelOptionsFromCatalog,
  modelRouteKey,
  normalizeModelSelection,
  normalizeTemplateModel,
  pickModelRoute,
  sameModelRoute,
  sendSwitchCancel,
  sendSwitchTimeout,
  sendSwitchTurnEnd,
  sendSwitchTurnStart,
} from '../lib/model-switch.js'

const catalog = {
  groups: [
    { id: 'deepseek-account', name: 'DeepSeek', models: [
      { id: 'deepseek-chat', name: 'DeepSeek Chat' },
      { id: 'deepseek-reasoner', name: 'R1', description: 'deep reasoning' },
    ] },
    { id: 'openai', name: 'OpenAI', models: [{ id: 'gpt-5', name: 'GPT-5' }] },
  ],
}

test('modelRouteKey separates provider and model', () => {
  assert.equal(modelRouteKey({ provider: 'p', model: 'm' }), 'p\u0000m')
  assert.equal(modelRouteKey(undefined), '')
  assert.equal(modelRouteKey({ provider: 'p' }), '')
  assert.equal(modelRouteKey({ provider: 'p', model: '' }), '')
})

test('pickModelRoute falls back to the deployment default on a blank session', () => {
  // Blank session: no projection, no request header/context, no live agent choice.
  const blank = [null, undefined, null, undefined]
  const fallback = { provider: 'bailian', model: 'qwen4-max-preview' }
  assert.deepEqual(pickModelRoute([...blank, fallback]), { provider: 'bailian', model: 'qwen4-max-preview' })
  assert.equal(pickModelRoute(blank), undefined)
})

test('pickModelRoute prefers earlier candidates and ignores partial routes', () => {
  const projected = { provider: 'p', model: 'm', reasoningEffort: 'high' }
  const header = { provider: 'h', model: 'hm' }
  assert.deepEqual(pickModelRoute([projected, header]), { provider: 'p', model: 'm' })
  assert.deepEqual(pickModelRoute([{ provider: 'p' }, { model: 'm' }, header]), { provider: 'h', model: 'hm' })
  assert.deepEqual(pickModelRoute([null, { provider: '', model: 'm' }, header]), { provider: 'h', model: 'hm' })
})

test('sameModelRoute compares provider and model only', () => {
  assert.equal(sameModelRoute({ provider: 'p', model: 'm' }, { provider: 'p', model: 'm', reasoningEffort: 'high' }), true)
  assert.equal(sameModelRoute({ provider: 'p', model: 'm' }, { provider: 'p', model: 'other' }), false)
  assert.equal(sameModelRoute({ provider: 'p', model: 'm' }, { provider: 'q', model: 'm' }), false)
  assert.equal(sameModelRoute(null, null), true)
  assert.equal(sameModelRoute(null, { provider: 'p', model: 'm' }), false)
})

test('normalizeTemplateModel accepts null, routes, and rejects partial bindings', () => {
  assert.equal(normalizeTemplateModel(undefined), null)
  assert.equal(normalizeTemplateModel(null), null)
  assert.deepEqual(normalizeTemplateModel({ provider: 'p', model: 'm' }), { provider: 'p', model: 'm' })
  // Effort is not part of a bound route; extra keys are dropped, ids trimmed.
  assert.deepEqual(
    normalizeTemplateModel({ provider: ' p ', model: ' m ', reasoningEffort: 'high' }),
    { provider: 'p', model: 'm' },
  )
  assert.throws(() => normalizeTemplateModel({ provider: 'p' }), /provider 与 model/)
  assert.throws(() => normalizeTemplateModel({ provider: 'p', model: '' }), /provider 与 model/)
  assert.throws(() => normalizeTemplateModel('p/m'), /provider\/model 对象/)
})

test('modelOptionsFromCatalog flattens labeled groups', () => {
  assert.deepEqual(modelOptionsFromCatalog(catalog), [
    { provider: 'deepseek-account', model: 'deepseek-chat', label: 'DeepSeek / DeepSeek Chat', description: '' },
    { provider: 'deepseek-account', model: 'deepseek-reasoner', label: 'DeepSeek / R1', description: 'deep reasoning' },
    { provider: 'openai', model: 'gpt-5', label: 'OpenAI / GPT-5', description: '' },
  ])
})

test('modelOptionsFromCatalog ignores malformed entries', () => {
  assert.deepEqual(modelOptionsFromCatalog({ groups: [
    null,
    { id: '', models: [{ id: 'x', name: 'X' }] },
    { id: 'p', name: 'P', models: [null, { id: '', name: 'bad' }, { id: 'm' }] },
  ] }), [{ provider: 'p', model: 'm', label: 'P / m', description: '' }])
})

test('normalizeModelSelection accepts only catalog routes', () => {
  assert.deepEqual(normalizeModelSelection({ provider: 'openai', model: 'gpt-5' }, catalog), { provider: 'openai', model: 'gpt-5' })
  assert.equal(normalizeModelSelection({ provider: 'openai', model: 'unknown' }, catalog), null)
  assert.equal(normalizeModelSelection({ provider: 'unknown', model: 'gpt-5' }, catalog), null)
  assert.deepEqual(
    normalizeModelSelection({ provider: 'openai', model: 'gpt-5', reasoningEffort: 'high' }, catalog),
    { provider: 'openai', model: 'gpt-5' },
  )
  assert.equal(normalizeModelSelection({ provider: 'openai', model: 'gpt-5' }, null), null)
})

/* ---- one-off send switch lifecycle ---- */

const original = { provider: 'p', model: 'm' }

test('beginSendSwitch refuses a second switch while one is in flight', () => {
  assert.deepEqual(beginSendSwitch(undefined, original), { original, turn: null })
  const inFlight = beginSendSwitch(undefined, original)
  assert.equal(beginSendSwitch(inFlight, { provider: 'q', model: 'q' }), null)
  // Even a captured (started) entry blocks a new switch.
  assert.equal(beginSendSwitch(sendSwitchTurnStart(inFlight, 3), original), null)
})

test('sendSwitchTurnStart captures only the first turn after the switch', () => {
  const entry = beginSendSwitch(undefined, original)
  const started = sendSwitchTurnStart(entry, 3)
  assert.equal(started.turn, 3)
  assert.equal(sendSwitchTurnStart(started, 4).turn, 3)
  assert.equal(sendSwitchTurnStart(undefined, 3), undefined)
})

test('sendSwitchTurnEnd restores only on the captured send turn', () => {
  const entry = beginSendSwitch(undefined, original)
  // No turn captured yet: an unrelated turn ending must not restore.
  assert.equal(sendSwitchTurnEnd(entry, 2), 'keep')
  const started = sendSwitchTurnStart(entry, 3)
  assert.equal(sendSwitchTurnEnd(started, 2), 'keep')
  assert.equal(sendSwitchTurnEnd(started, 3), 'restore')
  assert.equal(sendSwitchTurnEnd(started, 4), 'keep')
  assert.equal(sendSwitchTurnEnd(undefined, 3), 'keep')
})

test('sendSwitchTimeout restores only before any turn started', () => {
  const entry = beginSendSwitch(undefined, original)
  assert.equal(sendSwitchTimeout(entry), 'restore')
  assert.equal(sendSwitchTimeout(sendSwitchTurnStart(entry, 3)), 'keep')
  assert.equal(sendSwitchTimeout(undefined), 'keep')
})

test('sendSwitchCancel restores pre-start, defers to turn/end post-start', () => {
  const entry = beginSendSwitch(undefined, original)
  assert.equal(sendSwitchCancel(entry), 'restore')
  assert.equal(sendSwitchCancel(sendSwitchTurnStart(entry, 3)), 'keep')
  assert.equal(sendSwitchCancel(undefined), 'none')
})

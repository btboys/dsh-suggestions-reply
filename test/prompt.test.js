import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanOptimizedPrompt,
  collectConversationContext,
  hasReferenceToken,
  maskDraftReferences,
  normalizeDraftReferences,
  optimizeSystemPrompt,
  restoreDraftReferences,
} from '../lib/prompt.js'

test('cleanOptimizedPrompt strips fences, labels, and wrapping quotes', () => {
  assert.equal(cleanOptimizedPrompt('```text\n优化后的提示词：修复登录按钮\n```'), '修复登录按钮')
  assert.equal(cleanOptimizedPrompt('"Fix the retry logic"'), 'Fix the retry logic')
  assert.equal(cleanOptimizedPrompt('“修复登录按钮”'), '修复登录按钮')
})

test('cleanOptimizedPrompt keeps inner quotes and empty output', () => {
  assert.equal(cleanOptimizedPrompt('Rename "old" to "new"'), 'Rename "old" to "new"')
  assert.equal(cleanOptimizedPrompt('"foo" and "bar"'), '"foo" and "bar"')
  assert.equal(cleanOptimizedPrompt("'don't'"), "'don't'")
  assert.equal(cleanOptimizedPrompt('   '), '')
  assert.equal(cleanOptimizedPrompt('```\n```'), '')
})

test('cleanOptimizedPrompt rejects oversized output instead of silently cutting it', () => {
  assert.throws(() => cleanOptimizedPrompt('a'.repeat(20), 10), (error) => error.code === 'OUTPUT_TOO_LONG')
})

test('cleanOptimizedPrompt normalizes CRLF and keeps a real Prompt: prefix', () => {
  assert.equal(cleanOptimizedPrompt('line1\r\nline2'), 'line1\nline2')
  assert.equal(cleanOptimizedPrompt('Prompt: use tabs'), 'Prompt: use tabs')
})

test('cleanOptimizedPrompt lets a wrapper label remain mid-prompt', () => {
  assert.equal(cleanOptimizedPrompt('Keep Prompt: behavior unchanged'), 'Keep Prompt: behavior unchanged')
})

test('collectConversationContext reads only user and assistant text', () => {
  const messages = [
    { role: 'system', content: [{ type: 'text', text: 'ignored' }] },
    { role: 'user', content: [{ type: 'text', text: 'fix the bug' }] },
    { role: 'assistant', content: [{ type: 'tool-call', name: 'read', arguments: '{}' }, { type: 'text', text: 'done' }] },
    { role: 'tool', content: [{ type: 'text', text: 'ignored' }] },
  ]
  assert.equal(collectConversationContext(messages, 1000), 'User: fix the bug\n\nAssistant: done')
})

test('collectConversationContext keeps the newest rows under the budget', () => {
  const messages = [
    { role: 'user', content: [{ type: 'text', text: 'old message' }] },
    { role: 'assistant', content: [{ type: 'text', text: 'recent answer' }] },
    { role: 'user', content: [{ type: 'text', text: 'current draft context' }] },
  ]
  const context = collectConversationContext(messages, 30)
  assert.equal(context, 'User: current draft context')
  assert.ok(context.length <= 30)
})

test('collectConversationContext truncates the newest row when it alone exceeds the budget', () => {
  const messages = [{ role: 'user', content: [{ type: 'text', text: 'x'.repeat(100) }] }]
  const context = collectConversationContext(messages, 20)
  assert.equal(context.length, 20)
  assert.equal(context, 'x'.repeat(20))
})

test('collectConversationContext disables context at zero budget', () => {
  const messages = [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }]
  assert.equal(collectConversationContext(messages, 0), '')
  assert.equal(collectConversationContext(undefined, 100), '')
})

test('optimizeSystemPrompt states the preservation rules', () => {
  const prompt = optimizeSystemPrompt()
  assert.match(prompt, /preserving its intent/)
  assert.match(prompt, /Output ONLY the rewritten prompt/)
})

test('normalizeDraftReferences accepts ordered spans that match the draft', () => {
  const draft = 'fix @a.ts and @b.ts now'
  const refs = normalizeDraftReferences(draft, [
    { offset: 4, length: 5, clipboardText: '@a.ts' },
    { offset: 14, length: 5, clipboardText: '@b.ts' },
  ])
  assert.deepEqual(refs, [
    { offset: 4, length: 5, clipboardText: '@a.ts' },
    { offset: 14, length: 5, clipboardText: '@b.ts' },
  ])
})

test('normalizeDraftReferences rejects overlapping, mismatched, and oversized input', () => {
  const draft = 'fix @a.ts now'
  assert.throws(() => normalizeDraftReferences(draft, [{ offset: 4, length: 5, clipboardText: '@b.ts' }]), /不匹配/)
  assert.throws(() => normalizeDraftReferences(draft, [{ offset: 2, length: 8, clipboardText: 'x @b.ts ' }]), /不匹配/)
  assert.throws(() => normalizeDraftReferences(draft, [{ offset: 10, length: 5, clipboardText: '@a.ts' }]), /无效/)
  assert.throws(() => normalizeDraftReferences(draft, [{ offset: '4', length: 5, clipboardText: '@a.ts' }]), /无效/)
  assert.throws(() => normalizeDraftReferences('[[SR-REF-1]] test', [{ offset: 0, length: 1, clipboardText: '[' }]), /冲突/)
})

test('maskDraftReferences replaces only the reference spans', () => {
  const draft = 'fix @a.ts and @b.ts now'
  const refs = normalizeDraftReferences(draft, [
    { offset: 4, length: 5, clipboardText: '@a.ts' },
    { offset: 14, length: 5, clipboardText: '@b.ts' },
  ])
  assert.equal(maskDraftReferences(draft, refs), 'fix [[SR-REF-1]] and [[SR-REF-2]] now')
})

test('restoreDraftReferences puts references back and reports their spans', () => {
  const refs = [
    { offset: 4, length: 5, clipboardText: '@a.ts' },
    { offset: 14, length: 5, clipboardText: '@b.ts' },
  ]
  const restored = restoreDraftReferences('fix [[SR-REF-1]] and [[SR-REF-2]] now', refs)
  assert.equal(restored.text, 'fix @a.ts and @b.ts now')
  assert.deepEqual(restored.spans, [
    { index: 0, offset: 4, length: 5 },
    { index: 1, offset: 14, length: 5 },
  ])
})

test('restoreDraftReferences follows references the model reordered', () => {
  const refs = [
    { offset: 4, length: 5, clipboardText: '@a.ts' },
    { offset: 14, length: 5, clipboardText: '@b.ts' },
  ]
  const restored = restoreDraftReferences('fix [[SR-REF-2]] and [[SR-REF-1]] now', refs)
  assert.equal(restored.text, 'fix @b.ts and @a.ts now')
  assert.deepEqual(restored.spans, [
    { index: 1, offset: 4, length: 5 },
    { index: 0, offset: 14, length: 5 },
  ])
})

test('restoreDraftReferences rejects missing, duplicated, or invented tokens', () => {
  const refs = [{ offset: 0, length: 5, clipboardText: '@a.ts' }]
  assert.throws(() => restoreDraftReferences('fix it', refs), /改动了文件引用/)
  assert.throws(() => restoreDraftReferences('[[SR-REF-1]] [[SR-REF-1]]', refs), /重复了文件引用/)
  assert.throws(() => restoreDraftReferences('[[SR-REF-2]]', refs), /改动了文件引用/)
})

test('normalizeDraftReferences measures offsets in the untrimmed draft', () => {
  const draft = '  fix @a.ts  '
  const refs = normalizeDraftReferences(draft, [{ offset: 6, length: 5, clipboardText: '@a.ts' }])
  assert.equal(maskDraftReferences(draft, refs), '  fix [[SR-REF-1]]  ')
})

test('hasReferenceToken detects only opaque reference tokens', () => {
  assert.equal(hasReferenceToken('fix [[SR-REF-1]] now'), true)
  assert.equal(hasReferenceToken('fix @a.ts now'), false)
})

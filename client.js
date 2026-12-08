/**
 * Client half of suggestions-reply:
 * - conversation.chat.turnTail: 1-3 user-voice follow-up capsules below the
 *   latest completed answer; clicking one sends it as an ordinary message.
 * - conversation.input.dock: reusable message-template chips above the
 *   composer; clicking one fills the input box or sends it. A manager popover
 *   adds, edits, reorders and deletes templates; a send-mode template may bind
 *   a model used for that one send only (the session model is restored after).
 * - conversation.input.right: the improve-prompt button (draft rewrite only).
 */
window.__ModuleLoader__.load({
  id: 'dsh-suggestions-reply',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback, useSyncExternalStore } = React

    const NS = 'suggestions-reply'
    const API = '/api/suggestions-reply'

    const zh = {
      manage: '管理模板',
      addTemplate: '添加模板',
      panelTitle: '常用消息模板',
      titleLabel: '标题',
      textLabel: '内容',
      titlePh: '如：代码审查',
      textPh: '点击模板后填入输入框的完整消息',
      add: '添加',
      save: '保存',
      cancel: '取消',
      edit: '编辑',
      del: '删除',
      up: '上移',
      down: '下移',
      close: '关闭',
      empty: '还没有模板。添加一条固定话术或高频指令，之后一键填入输入框。',
      loading: '加载中…',
      required: '标题和内容不能为空',
      modeLabel: '点击行为',
      modeFill: '填入输入框',
      modeSend: '直接发送',
      modeFillShort: '填入',
      modeSendShort: '发送',
      hotkeyLabel: '快捷键',
      hotkeyPh: '点击后按下组合键',
      hotkeyClear: '清除快捷键',
      hotkeyNeedMod: '需包含 Ctrl、Alt 或 ⌘',
      hotkeyUnsupported: '不支持的按键',
      hotkeyConflict: '与现有快捷键冲突',
      hotkeyReserved: '该组合为系统保留，换一个',
      hotkeySend: '发送模板',
      fillHint: '点击填入输入框',
      sendHint: '点击作为消息发送',
      busy: '发送中，暂不可填入',
      optimize: '优化表达',
      optimizeAction: '优化',
      optimizingAction: '优化中',
      optimizeHint: '根据上下文优化当前输入（不会自动发送）',
      optimizing: '正在优化…',
      optimizeDone: '已优化表达',
      optimizeUndo: '撤销',
      optimizeNoChange: '当前表达已经足够清晰',
      optimizeChanged: '输入内容已变化，已取消本次优化',
      optimizeFailed: '优化失败，请稍后重试',
      optimizeOutdated: '插件尚未加载新版本，请重载插件后重试',
      optimizeBlocked: '含斜杠命令时暂不支持优化',
      optimizeBlockedQuotes: '草稿含引用片段时暂不支持优化，请先移除引用',
      optimizeDisabled: '表达优化已被关闭',
      optimizeEmpty: '请输入要优化的内容',
      optimizeTooLong: '输入内容过长，请缩短后重试',
      optimizeBusy: '当前输入状态不可优化',
      optimizeNoRoute: '当前会话没有可用的模型',
      optimizeTimeout: '优化请求超时或已取消',
      optimizeModelFailed: '模型请求失败，请重试',
      optimizeEmptyResult: '模型未返回有效内容',
      optimizeOutputTooLong: '优化结果过长，请缩短输入后重试',
      optimizeRefInvalid: '文件引用无效，请重试',
      optimizeRefChanged: '模型改动了文件引用，请重试',
      optimizeRefDuplicate: '模型重复了文件引用，请重试',
      optimizeRefFailed: '文件引用未能保留，已恢复原文字',
      optimizeRefRestoreFailed: '文件引用恢复失败，请重试',
      optimizeSession: '会话不存在或已结束',
      modelLabel: '发送模型',
      modelFollow: '跟随当前会话',
      modelLoadFailed: '模型列表加载失败',
      modelUnavailable: '模板绑定的模型已不可用，请在管理里更换',
      sendModelFailed: '切换发送模型失败，未发送',
      sendBusy: '上一次模板发送尚未结束',
    }
    const en = {
      manage: 'Manage templates',
      addTemplate: 'Add template',
      panelTitle: 'Message templates',
      titleLabel: 'Title',
      textLabel: 'Content',
      titlePh: 'e.g. Code review',
      textPh: 'The full message filled into the input box on click',
      add: 'Add',
      save: 'Save',
      cancel: 'Cancel',
      edit: 'Edit',
      del: 'Delete',
      up: 'Move up',
      down: 'Move down',
      close: 'Close',
      empty: 'No templates yet. Add a fixed phrase or frequent command to fill the input box in one click.',
      loading: 'Loading…',
      required: 'Title and content are required',
      modeLabel: 'On click',
      modeFill: 'Fill input box',
      modeSend: 'Send directly',
      modeFillShort: 'Fill',
      modeSendShort: 'Send',
      hotkeyLabel: 'Shortcut',
      hotkeyPh: 'Click, then press a combo',
      hotkeyClear: 'Clear shortcut',
      hotkeyNeedMod: 'Must include Ctrl, Alt or ⌘',
      hotkeyUnsupported: 'Unsupported key',
      hotkeyConflict: 'Conflicts with an existing shortcut',
      hotkeyReserved: 'Reserved by the system; pick another',
      hotkeySend: 'Send template',
      fillHint: 'Click to fill the input box',
      sendHint: 'Click to send as a message',
      busy: 'Sending; filling is unavailable',
      optimize: 'Improve prompt',
      optimizeAction: 'Improve',
      optimizingAction: 'Improving',
      optimizeHint: 'Rewrite the current input using the conversation context (never sends)',
      optimizing: 'Improving…',
      optimizeDone: 'Prompt improved',
      optimizeUndo: 'Undo',
      optimizeNoChange: 'The current wording is already clear',
      optimizeChanged: 'The input changed, so this improvement was cancelled',
      optimizeFailed: 'Could not improve the prompt; try again',
      optimizeOutdated: 'The plugin update is not loaded yet; reload the plugin and try again',
      optimizeBlocked: 'Improvement is unavailable while the draft contains a command',
      optimizeBlockedQuotes: 'Remove quoted excerpts before improving this draft',
      optimizeDisabled: 'Prompt improvement is turned off',
      optimizeEmpty: 'Enter something to improve first',
      optimizeTooLong: 'The input is too long; shorten it and try again',
      optimizeBusy: 'The current input state cannot be improved',
      optimizeNoRoute: 'This session has no usable model',
      optimizeTimeout: 'The improvement request timed out or was cancelled',
      optimizeModelFailed: 'The model request failed; try again',
      optimizeEmptyResult: 'The model returned no usable text',
      optimizeOutputTooLong: 'The improved prompt is too long; shorten the input and try again',
      optimizeRefInvalid: 'The file references are invalid; try again',
      optimizeRefChanged: 'The model changed the file references; try again',
      optimizeRefDuplicate: 'The model duplicated a file reference; try again',
      optimizeRefFailed: 'The file references could not be preserved; the original wording was restored',
      optimizeRefRestoreFailed: 'Could not restore the file references; try again',
      optimizeSession: 'The session no longer exists or has ended',
      modelLabel: 'Send model',
      modelFollow: 'Follow session',
      modelLoadFailed: 'Could not load models',
      modelUnavailable: 'The model bound to this template is unavailable; change it in the manager',
      sendModelFailed: 'Could not switch the send model; nothing was sent',
      sendBusy: 'A previous template send is still running',
    }

    const CSS = `
.sr-capsules { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 2px; }
.sr-capsule {
  display: inline-flex; align-items: center; gap: 6px; max-width: 100%;
  padding: 4px 12px; border-radius: 999px; cursor: pointer;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-primary);
  font-size: 12px; line-height: 1.5; text-align: left;
  transition: border-color .15s ease, background .15s ease;
}
.sr-capsule:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 60%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, var(--dsw-alias-bg-layer-1));
}
.sr-capsule:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sr-capsule .sr-capsule-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 420px; }
.sr-capsule svg { flex: none; color: var(--dsw-alias-brand-primary); }
.sr-dock-wrap {
  box-sizing: border-box;
  width: calc(100% - 2 * var(--dsh-composer-side-clearance, 0px) - 4 * var(--dsh-composer-dock-inset, 8px));
  margin: 0 auto;
}
.sr-dock {
  display: flex; align-items: center; gap: 6px; padding: 0 0 6px; overflow-x: auto; scrollbar-width: thin;
  max-width: calc(var(--dsh-composer-card-max-width, 952px) - 4 * var(--dsh-composer-dock-inset, 8px));
  margin: 0 auto;
  justify-content: safe flex-end;
}
.sr-chip {
  flex: none; display: inline-flex; align-items: center; gap: 5px;
  padding: 3px 10px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px; line-height: 1.5;
  transition: border-color .15s ease, color .15s ease;
}
.sr-chip:hover { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary); }
.sr-chip:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sr-chip[disabled] { opacity: .5; cursor: default; }
.sr-chip .sr-chip-text { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sr-chip svg { flex: none; color: var(--dsw-alias-brand-primary); }
.sr-chip.sr-chip-send { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent); }
.sr-manage-btn {
  flex: none; display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 8px; border-radius: 999px; cursor: pointer;
  border: 1px dashed var(--dsw-alias-border-l2); background: transparent;
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5;
}
.sr-manage-btn:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-brand-primary); }
.sr-manage-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sr-panel {
  position: fixed; z-index: 1000; width: 360px; max-width: calc(100vw - 16px);
  max-height: min(440px, calc(100vh - 24px)); overflow-y: auto;
  background: var(--dsw-alias-bg-overlay);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px; box-shadow: 0 8px 24px rgba(0, 0, 0, .18);
  padding: 12px; color: var(--dsw-alias-label-primary); font-size: 12px;
}
.sr-panel-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.sr-panel-title { font-size: 13px; font-weight: 600; }
.sr-icon-btn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; border-radius: 6px; border: none; cursor: pointer;
  background: transparent; color: var(--dsw-alias-label-secondary);
}
.sr-icon-btn:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.sr-icon-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sr-icon-btn.sr-danger:hover { color: var(--dsw-alias-state-error-primary); }
.sr-icon-btn[disabled] { opacity: .35; cursor: default; }
.sr-form { display: flex; flex-direction: column; gap: 6px; padding: 8px; margin-bottom: 8px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); }
.sr-form label { display: flex; flex-direction: column; gap: 3px; color: var(--dsw-alias-label-secondary); }
.sr-input, .sr-textarea {
  width: 100%; box-sizing: border-box; padding: 5px 8px; border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary); font-size: 12px; font-family: inherit;
}
.sr-textarea { resize: vertical; min-height: 56px; line-height: 1.5; }
.sr-input:focus, .sr-textarea:focus { outline: none; border-color: var(--dsw-alias-brand-primary); }
.sr-form-actions { display: flex; gap: 6px; justify-content: flex-end; }
.sr-form-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--dsw-alias-label-secondary); }
.sr-seg { display: inline-flex; border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; overflow: hidden; }
.sr-seg-btn {
  padding: 3px 10px; border: none; cursor: pointer; font-size: 12px;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary);
}
.sr-seg-btn + .sr-seg-btn { border-left: 1px solid var(--dsw-alias-border-l1); }
.sr-seg-btn.sr-seg-on { background: var(--dsw-alias-brand-primary); color: #fff; }
.sr-seg-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
.sr-mode-badge {
  flex: none; padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: 400; line-height: 1.5;
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary);
}
.sr-mode-badge.sr-mode-send {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.sr-kbd {
  flex: none; padding: 1px 5px; border-radius: 4px; font-size: 10px; line-height: 1.5;
  border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary); font-family: inherit; white-space: nowrap;
}
.sr-hotkey-input { cursor: pointer; }
.sr-hotkey-input:focus { border-color: var(--dsw-alias-brand-primary); outline: none; }
.sr-btn {
  padding: 4px 12px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font-size: 12px; cursor: pointer;
}
.sr-btn:hover { background: var(--dsw-alias-bg-layer-2); }
.sr-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sr-btn.sr-primary { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); color: #fff; }
.sr-btn[disabled] { opacity: .5; cursor: default; }
.sr-list { display: flex; flex-direction: column; gap: 4px; }
.sr-row { display: flex; align-items: center; gap: 4px; padding: 6px 8px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); }
.sr-row-main { flex: 1; min-width: 0; }
.sr-row-title { display: flex; align-items: center; gap: 6px; font-weight: 600; min-width: 0; }
.sr-row-title-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sr-row-text { color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 1px; }
.sr-row-actions { display: flex; gap: 2px; flex: none; }
.sr-empty { color: var(--dsw-alias-label-secondary); line-height: 1.6; padding: 8px 2px; }
.sr-error { color: var(--dsw-alias-state-error-primary); margin: 6px 0 0; line-height: 1.5; }
.sr-optimize-btn {
  flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  height: 28px; padding: 0 9px; border-radius: 999px; cursor: pointer;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-brand-primary);
  font-size: 12px; font-weight: 500; line-height: 1; font-family: inherit;
  transition: background .15s ease, border-color .15s ease;
}
.sr-optimize-btn:hover:not([disabled]) {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, var(--dsw-alias-bg-layer-1));
}
.sr-optimize-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sr-optimize-btn[disabled] { opacity: .55; cursor: default; }
.sr-optimize-btn .sr-optimize-label { white-space: nowrap; }
.sr-optimize-btn .sr-spin { animation: sr-optimize-spin .9s linear infinite; }
@keyframes sr-optimize-spin { to { transform: rotate(360deg); } }
.sr-select {
  flex: 1; min-width: 0; padding: 4px 8px; border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary); font-size: 12px; font-family: inherit; cursor: pointer;
}
.sr-select:focus { border-color: var(--dsw-alias-brand-primary); outline: none; }
.sr-model-badge {
  flex: none; padding: 1px 5px; border-radius: 4px; font-size: 10px; line-height: 1.5;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-brand-primary); font-family: inherit; white-space: nowrap;
  max-width: 120px; overflow: hidden; text-overflow: ellipsis;
}
.sr-send-error { color: var(--dsw-alias-state-error-primary); font-size: 11px; line-height: 1.5; padding: 2px 4px 0; }
@media (max-width: 560px) {
  .sr-optimize-btn { padding: 0 7px; }
}
.sr-optimize-toast {
  position: fixed; z-index: 1000; display: flex; align-items: center; gap: 8px;
  max-width: min(360px, calc(100vw - 16px)); box-sizing: border-box;
  padding: 6px 10px; border-radius: 8px;
  background: var(--dsw-alias-bg-overlay);
  border: 1px solid var(--dsw-alias-border-l2);
  box-shadow: 0 8px 24px rgba(0, 0, 0, .18);
  color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 1.5;
}
.sr-optimize-toast.sr-optimize-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent); }
.sr-optimize-toast .sr-optimize-text { min-width: 0; }
.sr-optimize-toast .sr-optimize-undo {
  flex: none; padding: 0; border: none; background: none; cursor: pointer;
  color: var(--dsw-alias-brand-primary); font-size: 12px; font-family: inherit;
}
.sr-optimize-toast .sr-optimize-undo:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; border-radius: 4px; }
`

    /* ---------------- shared RPC + template store ---------------- */

    async function rpc(method, args, signal) {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ method, args }),
        signal,
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      if (!data.ok) {
        const error = new Error(data.error || '请求失败')
        if (typeof data.code === 'string') error.code = data.code
        throw error
      }
      return data
    }

    /** Display/select key for one provider/model route (single source of the format). */
    function modelKey(route) {
      return `${route.provider}/${route.model}`
    }

    /** Stable signature for the structured reference layout of one draft. */
    function referenceSignature(occurrences) {
      return occurrences
        .slice()
        .sort((a, b) => a.offset - b.offset)
        .map((item) => `${item.offset}:${item.length}:${item.clipboardText}`)
        .join('|')
    }

    /** Rebuild the structured draft from the Host's restored reference spans. */
    function restoreOptimizedReferences(data, originalOccurrences) {
      if (originalOccurrences.length === 0) return { nextDraft: data.text, optimizedSignature: '' }
      const spans = Array.isArray(data.references) ? data.references : []
      const invalid = () => {
        const error = new Error('reference restore failed')
        error.code = 'REF_RESTORE'
        return error
      }
      if (spans.length !== originalOccurrences.length) throw invalid()
      const references = spans
        .slice()
        .sort((a, b) => a.offset - b.offset)
        .map((span) => {
          const occurrence = originalOccurrences[span.index]
          if (occurrence === undefined
            || !Number.isInteger(span.offset)
            || !Number.isInteger(span.length)
            || span.offset < 0
            || span.offset + span.length > data.text.length) {
            throw invalid()
          }
          return { ...occurrence, offset: span.offset, length: span.length }
        })
      return {
        nextDraft: { text: data.text, references },
        optimizedSignature: referenceSignature(references),
      }
    }

    /** Host error code -> client dictionary key. */
    const OPTIMIZE_ERROR_KEYS = {
      DISABLED: 'optimizeDisabled',
      EMPTY: 'optimizeEmpty',
      TOO_LONG: 'optimizeTooLong',
      COMMAND: 'optimizeBlocked',
      PHASE: 'optimizeBusy',
      NO_ROUTE: 'optimizeNoRoute',
      TIMEOUT: 'optimizeTimeout',
      CANCELLED: 'optimizeTimeout',
      MODEL: 'optimizeModelFailed',
      EMPTY_RESULT: 'optimizeEmptyResult',
      OUTPUT_TOO_LONG: 'optimizeOutputTooLong',
      REF_FORMAT: 'optimizeRefInvalid',
      REF_COUNT: 'optimizeRefInvalid',
      REF_COLLISION: 'optimizeRefInvalid',
      REF_RANGE: 'optimizeRefInvalid',
      REF_MISMATCH: 'optimizeRefInvalid',
      REF_MISSING: 'optimizeRefChanged',
      REF_DUPLICATE: 'optimizeRefDuplicate',
      REF_INVENTED: 'optimizeRefChanged',
      REF_RESTORE: 'optimizeRefRestoreFailed',
      SESSION: 'optimizeSession',
      UNKNOWN_METHOD: 'optimizeOutdated',
    }

    /**
     * Best-effort read of the persisted semantic draft. The public input state
     * exposes reference chips but not transcript quotes, which live only in the
     * saved DraftSnapshot. Reading the same key the composer restores from lets
     * us refuse a rewrite that would flatten those quotes.
     */
    function readPersistedDraft(sessionId) {
      try {
        const raw = localStorage.getItem(`dsh.conversation.${sessionId}`)
        if (raw === null) return null
        const stored = JSON.parse(raw)
        const draft = stored?.draft
        if (typeof draft === 'string') return { text: draft, references: [], quotes: [] }
        if (draft !== null && typeof draft === 'object' && typeof draft.text === 'string') return draft
      } catch {}
      return null
    }

    /* One feature request per page: the optimize entry disappears only when the
       Host explicitly reports it disabled. A failed read keeps the default. */
    let featuresPromise = null
    function loadFeatures() {
      featuresPromise ??= fetch(`${API}/features`, { headers: { accept: 'application/json' } })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => (data?.ok ? data.features : null))
        .catch(() => {
          featuresPromise = null
          return null
        })
      return featuresPromise
    }

    const store = {
      snap: { list: [], loaded: false, error: '' },
      listeners: new Set(),
      getSnapshot() { return store.snap },
      subscribe(listener) {
        store.listeners.add(listener)
        return () => store.listeners.delete(listener)
      },
      set(patch) {
        store.snap = { ...store.snap, ...patch }
        for (const listener of store.listeners) listener()
      },
      async refresh() {
        try {
          const data = await rpc('templates.list')
          store.set({ list: Array.isArray(data.templates) ? data.templates : [], loaded: true, error: '' })
        } catch (error) {
          store.set({ loaded: true, error: String(error?.message ?? error) })
        }
      },
    }

    /* One shared SSE subscription while any dock is mounted; every connected
       page (desktop webview, browser tabs) refreshes on any Host-side write. */
    let changeSource = null
    let changeRefs = 0
    function subscribeChanges() {
      changeRefs += 1
      if (changeSource === null && typeof EventSource !== 'undefined') {
        changeSource = new EventSource(`${API}/events`)
        changeSource.onmessage = () => { void store.refresh() }
        changeSource.onopen = () => { void store.refresh() }
      }
      return () => {
        changeRefs -= 1
        if (changeRefs <= 0) {
          changeRefs = 0
          if (changeSource !== null) {
            changeSource.close()
            changeSource = null
          }
        }
      }
    }

    /* ---------------- icons ---------------- */

    const sparkleIcon = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
      h('path', { d: 'M8 1l1.6 4.4L14 7l-4.4 1.6L8 13l-1.6-4.4L2 7l4.4-1.6L8 1z' }))
    const optimizeIcon = h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
      h('path', { d: 'M6.6 1.6l1.1 3 3 1.1-3 1.1-1.1 3-1.1-3-3-1.1 3-1.1 1.1-3z' }),
      h('path', { d: 'M12.2 8.8l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z' }))
    const spinnerIcon = h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', className: 'sr-spin', 'aria-hidden': true },
      h('path', { d: 'M8 2.2a5.8 5.8 0 1 1-5.8 5.8' }))
    const gearIcon = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, 'aria-hidden': true },
      h('circle', { cx: 8, cy: 8, r: 2.4 }),
      h('path', { d: 'M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M12.4 3.6L11 5M5 11l-1.4 1.4' }))
    const plusIcon = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true },
      h('path', { d: 'M8 3v10M3 8h10' }))
    const closeIcon = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true },
      h('path', { d: 'M4 4l8 8M12 4l-8 8' }))
    const editIcon = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, 'aria-hidden': true },
      h('path', { d: 'M11.5 2.5l2 2L6 12l-2.6.6L4 10l7.5-7.5z' }))
    const trashIcon = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, 'aria-hidden': true },
      h('path', { d: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M6.7 7v4M9.3 7v4' }))
    const upIcon = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true },
      h('path', { d: 'M4 10l4-4 4 4' }))
    const downIcon = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true },
      h('path', { d: 'M4 6l4 4 4-4' }))
    const sendIcon = h('svg', { width: 11, height: 11, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true },
      h('path', { d: 'M8 13V3M4 7l4-4 4 4' }))

    /* ---------------- hotkey helpers ---------------- */

    const HOTKEY_NAMED = ['Escape', 'Tab', 'Enter', 'Backspace', 'Delete', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']
    const MOD_TOKEN = { control: 'Ctrl', meta: 'Meta', alt: 'Alt', shift: 'Shift' }
    const MOD_ORDER = ['control', 'meta', 'alt', 'shift']

    /** Canonical hotkey string -> physical ShortcutBinding, or null when invalid. */
    function hotkeyToBinding(hotkey) {
      if (!hotkey) return null
      const parts = String(hotkey).split('+')
      const key = parts[parts.length - 1]
      const modifiers = []
      for (const m of parts.slice(0, -1)) {
        if (m === 'Ctrl') modifiers.push('control')
        else if (m === 'Meta') modifiers.push('meta')
        else if (m === 'Alt') modifiers.push('alt')
        else if (m === 'Shift') modifiers.push('shift')
        else return null
      }
      let code
      if (/^[A-Z]$/.test(key)) code = `Key${key}`
      else if (/^[0-9]$/.test(key)) code = `Digit${key}`
      else if (/^F([1-9]|1[0-2])$/.test(key) || HOTKEY_NAMED.includes(key)) code = key
      else return null
      return { code, modifiers }
    }

    /** Physical key code + modifier flags -> canonical hotkey string, or null. */
    function bindingToHotkey(code, modifiers) {
      let key
      if (/^Key[A-Z]$/.test(code)) key = code.slice(3)
      else if (/^Digit[0-9]$/.test(code)) key = code.slice(5)
      else if (/^F([1-9]|1[0-2])$/.test(code) || HOTKEY_NAMED.includes(code)) key = code
      else return null
      const mods = MOD_ORDER.filter((m) => modifiers.includes(m)).map((m) => MOD_TOKEN[m])
      return [...mods, key].join('+')
    }

    /* The mounted dock provides the live composer; the manager popover suspends hotkeys. */
    let activeSender = null
    let managerOpen = false
    let shortcutsService = null

    /* ---------------- follow-up capsules (turn tail) ---------------- */

    function SuggestionsTail(props) {
      const { turn, sessionId, inputActions, useChat, useSessionStatus, useAccess, t } = props
      const turnNumber = turn?.turn
      const latestTurn = useChat((s) => {
        const order = s.timeline.turnOrder
        return order.length ? order[order.length - 1] : -1
      })
      const running = useSessionStatus((s) => s.get(sessionId)?.running)
      const allowed = useAccess('session/prompt')
      const [suggestions, setSuggestions] = useState([])

      const visible = turn?.status === 'closed' && turnNumber === latestTurn && running === false && allowed !== false

      useEffect(() => {
        if (!visible) {
          setSuggestions([])
          return undefined
        }
        const controller = new AbortController()
        const url = `${API}/suggestions?session=${encodeURIComponent(sessionId)}&turn=${encodeURIComponent(turnNumber)}`
        fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
          .then((res) => (res.ok ? res.json() : { suggestions: [] }))
          .then((data) => {
            if (!controller.signal.aborted) setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : [])
          })
          .catch(() => {
            if (!controller.signal.aborted) setSuggestions([])
          })
        return () => controller.abort()
      }, [visible, sessionId, turnNumber])

      if (!visible || suggestions.length === 0) return null

      const send = (text) => {
        inputActions.setDraft(text)
        inputActions.submit()
      }

      return h('div', { className: 'sr-capsules', role: 'group', 'aria-label': t('sendHint') },
        suggestions.map((text, i) => h('button', {
          key: `${turnNumber}-${i}`,
          type: 'button',
          className: 'sr-capsule',
          title: `${t('sendHint')}：${text}`,
          onClick: () => send(text),
        }, sparkleIcon, h('span', { className: 'sr-capsule-text' }, text))))
    }

    /* ---------------- template manager popover ---------------- */

    function TemplateManager({ t, anchorRect, onClose }) {
      const { createPortal } = require('react-dom')
      const snap = useSyncExternalStore(store.subscribe, store.getSnapshot)
      const [form, setForm] = useState(null) // { id?, title, text, sendMode, hotkey, model }
      const [error, setError] = useState('')
      const [hotkeyError, setHotkeyError] = useState('')
      const [busy, setBusy] = useState(false)
      const [models, setModels] = useState(null)
      const [modelsError, setModelsError] = useState('')
      const panelRef = useRef(null)
      const titleRef = useRef(null)

      // Focus the title only when the form target changes (open / switch row),
      // never on field edits — `form` itself is replaced on every keystroke.
      const formKey = form === null ? null : (form.id ?? 'new')
      useEffect(() => {
        if (formKey !== null && titleRef.current) titleRef.current.focus()
        setHotkeyError('')
      }, [formKey])

      // Load the model catalog once, lazily, the first time a form opens.
      useEffect(() => {
        if (formKey === null || models !== null) return undefined
        let alive = true
        void rpc('model.list')
          .then((data) => { if (alive) setModels(Array.isArray(data.models) ? data.models : []) })
          .catch(() => { if (alive) { setModels([]); setModelsError(t('modelLoadFailed')) } })
        return () => { alive = false }
      }, [formKey, models, t])

      useEffect(() => {
        managerOpen = true
        return () => { managerOpen = false }
      }, [])

      const recordHotkey = (e) => {
        e.preventDefault()
        e.stopPropagation()
        if (['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) return
        const mods = []
        if (e.ctrlKey) mods.push('control')
        if (e.metaKey) mods.push('meta')
        if (e.altKey) mods.push('alt')
        if (e.shiftKey) mods.push('shift')
        if (!mods.some((m) => m !== 'shift')) {
          setHotkeyError(t('hotkeyNeedMod'))
          return
        }
        const hk = bindingToHotkey(e.code, mods)
        if (hk === null) {
          setHotkeyError(t('hotkeyUnsupported'))
          return
        }
        if (shortcutsService !== null) {
          try {
            const desc = shortcutsService.describeBinding(hotkeyToBinding(hk))
            if (desc.issue !== null || desc.conflicts.length > 0) {
              setHotkeyError(t('hotkeyConflict'))
              return
            }
          } catch {
            setHotkeyError(t('hotkeyUnsupported'))
            return
          }
        }
        setHotkeyError('')
        setForm((f) => (f === null ? f : { ...f, hotkey: hk }))
      }

      const panelWidth = 360
      // Right-align the panel with the manage button (the chip row is right-aligned);
      // clamp so the panel never leaves the viewport on narrow windows.
      const right = Math.max(8, Math.min(window.innerWidth - anchorRect.right, window.innerWidth - panelWidth - 8))
      const bottom = Math.max(8, window.innerHeight - anchorRect.top + 8)

      useEffect(() => {
        void store.refresh()
      }, [])

      useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose() }
        const onDown = (e) => {
          if (panelRef.current && !panelRef.current.contains(e.target)) onClose()
        }
        const onResize = () => onClose()
        document.addEventListener('keydown', onKey)
        document.addEventListener('mousedown', onDown)
        window.addEventListener('resize', onResize)
        return () => {
          document.removeEventListener('keydown', onKey)
          document.removeEventListener('mousedown', onDown)
          window.removeEventListener('resize', onResize)
        }
      }, [onClose])

      const run = async (fn) => {
        setBusy(true)
        setError('')
        try {
          await fn()
          await store.refresh()
        } catch (e) {
          setError(String(e?.message ?? e))
        } finally {
          setBusy(false)
        }
      }

      const submitForm = () => {
        if (!form) return
        const title = form.title.trim()
        const text = form.text.trim()
        if (!title || !text) {
          setError(t('required'))
          return
        }
        // A bound model only applies to send-mode templates; fill mode clears it.
        const model = form.sendMode === 'send' ? (form.model ?? null) : null
        void run(async () => {
          if (form.id) await rpc('templates.update', { id: form.id, title, text, sendMode: form.sendMode, hotkey: form.hotkey, model })
          else await rpc('templates.add', { title, text, sendMode: form.sendMode, hotkey: form.hotkey, model })
          setForm(null)
        })
      }

      const move = (index, delta) => {
        const ids = snap.list.map((x) => x.id)
        const target = index + delta
        if (target < 0 || target >= ids.length) return
        const [id] = ids.splice(index, 1)
        ids.splice(target, 0, id)
        void run(() => rpc('templates.reorder', { ids }))
      }

      const rows = snap.list.map((item, index) => h('div', { className: 'sr-row', key: item.id },
        h('div', { className: 'sr-row-main' },
          h('div', { className: 'sr-row-title', title: item.title },
            h('span', { className: 'sr-row-title-text' }, item.title),
            h('span', { className: 'sr-mode-badge' + (item.sendMode === 'send' ? ' sr-mode-send' : '') },
              item.sendMode === 'send' ? t('modeSendShort') : t('modeFillShort')),
            item.sendMode === 'send' && item.model
              ? h('span', { className: 'sr-model-badge', title: `${t('modelLabel')}: ${modelKey(item.model)}` }, item.model.model)
              : null,
            item.hotkey ? h('kbd', { className: 'sr-kbd' }, item.hotkey) : null),
          h('div', { className: 'sr-row-text', title: item.text }, item.text)),
        h('div', { className: 'sr-row-actions' },
          h('button', { type: 'button', className: 'sr-icon-btn', title: t('up'), 'aria-label': t('up'), disabled: busy || index === 0, onClick: () => move(index, -1) }, upIcon),
          h('button', { type: 'button', className: 'sr-icon-btn', title: t('down'), 'aria-label': t('down'), disabled: busy || index === snap.list.length - 1, onClick: () => move(index, 1) }, downIcon),
          h('button', { type: 'button', className: 'sr-icon-btn', title: t('edit'), 'aria-label': t('edit'), disabled: busy, onClick: () => setForm({ id: item.id, title: item.title, text: item.text, sendMode: item.sendMode === 'send' ? 'send' : 'fill', hotkey: item.hotkey ?? '', model: item.model ?? null }) }, editIcon),
          h('button', {
            type: 'button', className: 'sr-icon-btn sr-danger', title: t('del'), 'aria-label': t('del'), disabled: busy,
            onClick: () => void run(() => rpc('templates.remove', { id: item.id })),
          }, trashIcon))))

      const panel = h('div', {
        className: 'sr-panel', ref: panelRef, role: 'dialog', 'aria-label': t('panelTitle'),
        style: { right, bottom },
      },
        h('div', { className: 'sr-panel-head' },
          h('span', { className: 'sr-panel-title' }, t('panelTitle')),
          h('button', { type: 'button', className: 'sr-icon-btn', title: t('close'), 'aria-label': t('close'), onClick: onClose }, closeIcon)),
        form
          ? h('div', { className: 'sr-form' },
              h('label', null, t('titleLabel'),
                h('input', {
                  className: 'sr-input', ref: titleRef, value: form.title, maxLength: 60, placeholder: t('titlePh'),
                  onChange: (e) => setForm({ ...form, title: e.target.value }),
                })),
              h('label', null, t('textLabel'),
                h('textarea', {
                  className: 'sr-textarea', value: form.text, maxLength: 4000, placeholder: t('textPh'), rows: 3,
                  onChange: (e) => setForm({ ...form, text: e.target.value }),
                })),
              h('div', { className: 'sr-form-row' },
                h('span', null, t('modeLabel')),
                h('div', { className: 'sr-seg', role: 'radiogroup', 'aria-label': t('modeLabel') },
                  ['fill', 'send'].map((m) => h('button', {
                    key: m, type: 'button', role: 'radio', 'aria-checked': form.sendMode === m,
                    className: 'sr-seg-btn' + (form.sendMode === m ? ' sr-seg-on' : ''),
                    onClick: () => setForm({ ...form, sendMode: m }),
                  }, t(m === 'fill' ? 'modeFill' : 'modeSend'))))),
              form.sendMode === 'send' ? h('div', { className: 'sr-form-row' },
                h('span', null, t('modelLabel')),
                h('select', {
                  className: 'sr-select',
                  value: form.model ? modelKey(form.model) : '',
                  'aria-label': t('modelLabel'),
                  onChange: (e) => {
                    const key = e.target.value
                    const found = (models ?? []).find((m) => modelKey(m) === key)
                    const keep = form.model && modelKey(form.model) === key ? form.model : null
                    setForm({ ...form, model: found ? { provider: found.provider, model: found.model } : keep })
                  },
                },
                  h('option', { value: '' }, t('modelFollow')),
                  (models ?? []).map((m) => h('option', { key: modelKey(m), value: modelKey(m) }, m.label)),
                  // A bound model absent from the catalog (still loading or unavailable) stays visible.
                  form.model && !(models ?? []).some((m) => modelKey(m) === modelKey(form.model))
                    ? h('option', { value: modelKey(form.model) }, modelKey(form.model))
                    : null)) : null,
              modelsError ? h('div', { className: 'sr-error', role: 'alert' }, modelsError) : null,
              h('div', { className: 'sr-form-row' },
                h('span', null, t('hotkeyLabel')),
                h('div', { style: { display: 'flex', gap: 4, alignItems: 'center' } },
                  h('input', {
                    className: 'sr-input sr-hotkey-input', readOnly: true, value: form.hotkey || '',
                    placeholder: t('hotkeyPh'), 'aria-label': t('hotkeyLabel'),
                    style: { width: 170, textAlign: 'center' },
                    onKeyDown: recordHotkey,
                    onFocus: () => { if (shortcutsService !== null) void shortcutsService.recording(true).catch(() => {}) },
                    onBlur: () => { if (shortcutsService !== null) void shortcutsService.recording(false).catch(() => {}) },
                  }),
                  form.hotkey
                    ? h('button', { type: 'button', className: 'sr-icon-btn', title: t('hotkeyClear'), 'aria-label': t('hotkeyClear'), onClick: () => { setForm({ ...form, hotkey: '' }); setHotkeyError('') } }, closeIcon)
                    : null)),
              hotkeyError ? h('div', { className: 'sr-error', role: 'alert' }, hotkeyError) : null,
              h('div', { className: 'sr-form-actions' },
                h('button', { type: 'button', className: 'sr-btn', onClick: () => { setForm(null); setError('') } }, t('cancel')),
                h('button', { type: 'button', className: 'sr-btn sr-primary', disabled: busy, onClick: submitForm }, form.id ? t('save') : t('add'))))
          : h('button', { type: 'button', className: 'sr-manage-btn', style: { marginBottom: 8 }, onClick: () => setForm({ title: '', text: '', sendMode: 'fill', hotkey: '', model: null }) }, plusIcon, t('addTemplate')),
        !snap.loaded
          ? h('div', { className: 'sr-empty' }, t('loading'))
          : snap.list.length === 0
            ? h('div', { className: 'sr-empty' }, t('empty'))
            : h('div', { className: 'sr-list' }, rows),
        Object.keys(snap.hotkeyErrors ?? {}).length > 0
          ? h('div', { className: 'sr-error', role: 'alert' },
              snap.list.filter((x) => (snap.hotkeyErrors ?? {})[x.id]).map((x) => {
                const reason = (snap.hotkeyErrors ?? {})[x.id]
                const text = reason === 'reserved' ? t('hotkeyReserved')
                  : reason.startsWith('Conflicting') ? t('hotkeyConflict')
                  : reason
                return `${x.title}: ${text}`
              }).join('；'))
          : null,
        error ? h('div', { className: 'sr-error', role: 'alert' }, error) : null)

      return createPortal(panel, document.body)
    }

    /* ---------------- template dock above the composer ---------------- */

    function TemplatesDock(props) {
      const { sessionId, inputActions, useInput, t } = props
      const snap = useSyncExternalStore(store.subscribe, store.getSnapshot)
      const phase = useInput((s) => s.phase)
      const [open, setOpen] = useState(false)
      const [anchorRect, setAnchorRect] = useState(null)
      const [sendError, setSendError] = useState('')
      const manageRef = useRef(null)
      const sendingRef = useRef(false)
      const phaseRef = useRef(phase)
      phaseRef.current = phase

      useEffect(() => {
        if (sendError === '') return undefined
        const timer = setTimeout(() => setSendError(''), 5000)
        return () => clearTimeout(timer)
      }, [sendError])

      /**
       * Send a template. A send-mode template with a bound model first asks the
       * Host to switch the session to that model for this one send; the Host
       * restores the previous model when the turn ends. If the switch fails the
       * message is not sent.
       */
      const sendTemplate = async (item) => {
        // One switched send at a time on this page; the Host also refuses overlap.
        if (sendingRef.current) return
        sendingRef.current = true
        try {
          if (item.sendMode === 'send' && item.model != null) {
            try {
              await rpc('templates.beginSend', { session: sessionId, id: item.id })
            } catch (e) {
              setSendError(e?.code === 'MODEL_UNAVAILABLE' ? t('modelUnavailable')
                : e?.code === 'CATALOG' ? t('modelLoadFailed')
                  : e?.code === 'BUSY' ? t('sendBusy')
                    : t('sendModelFailed'))
              return
            }
            // The composer may have left the plain phase while the switch ran.
            if (phaseRef.current !== 'plain') {
              void rpc('templates.cancelSend', { session: sessionId }).catch(() => {})
              setSendError(t('busy'))
              return
            }
          }
          inputActions.setDraft(item.text)
          inputActions.submit()
        } finally {
          sendingRef.current = false
        }
      }

      useEffect(() => {
        const sender = {
          phase: () => phaseRef.current,
          send: (item) => { void sendTemplate(item) },
        }
        activeSender = sender
        return () => {
          if (activeSender === sender) activeSender = null
        }
      }, [inputActions, sessionId])

      useEffect(() => {
        void store.refresh()
        const unsubscribe = subscribeChanges()
        const catchUp = () => { void store.refresh() }
        window.addEventListener('focus', catchUp)
        document.addEventListener('visibilitychange', catchUp)
        return () => {
          unsubscribe()
          window.removeEventListener('focus', catchUp)
          document.removeEventListener('visibilitychange', catchUp)
        }
      }, [])

      const openManager = useCallback(() => {
        if (manageRef.current) setAnchorRect(manageRef.current.getBoundingClientRect())
        setOpen(true)
      }, [])
      const closeManager = useCallback(() => setOpen(false), [])

      const fill = (item) => {
        if (item.sendMode === 'send') { void sendTemplate(item); return }
        inputActions.setDraft(item.text)
        inputActions.persistDraft()
      }

      const editable = phase === 'plain'
      const chips = snap.list.map((item) => {
        const send = item.sendMode === 'send'
        const hint = t(send ? 'sendHint' : 'fillHint')
        const modelNote = send && item.model ? `（${t('modelLabel')}: ${modelKey(item.model)}）` : ''
        const title = editable
          ? `${hint}：${item.text}${modelNote}${item.hotkey ? `（${item.hotkey}）` : ''}`
          : t('busy')
        return h('button', {
          key: item.id,
          type: 'button',
          className: 'sr-chip' + (send ? ' sr-chip-send' : ''),
          disabled: !editable,
          title,
          onClick: () => fill(item),
        }, send ? sendIcon : null, h('span', { className: 'sr-chip-text' }, item.title), item.hotkey ? h('kbd', { className: 'sr-kbd' }, item.hotkey) : null)
      })

      return h(React.Fragment, null,
        h('div', { className: 'sr-dock-wrap' },
          h('div', { className: 'sr-dock' },
            chips,
            h('button', {
              type: 'button', className: 'sr-manage-btn', ref: manageRef,
              title: t('manage'), 'aria-haspopup': 'dialog', 'aria-expanded': open,
              onClick: openManager,
            }, gearIcon, snap.list.length === 0 ? t('addTemplate') : t('manage'))),
          sendError === '' ? null : h('div', { className: 'sr-send-error', role: 'alert' }, sendError)),
        open && anchorRect ? h(TemplateManager, { t, anchorRect, onClose: closeManager }) : null)
    }

    /* ---------------- prompt optimizer (composer toolbar) ---------------- */

    function PromptOptimizer(props) {
      const { createPortal } = require('react-dom')
      const { sessionId, inputActions, useInput, useAccess, t } = props
      const draft = useInput((s) => s.draft)
      const phase = useInput((s) => s.phase)
      const occurrences = useInput((s) => s.occurrences)
      // File references are masked as placeholders on the Host and restored
      // afterwards, so they survive the rewrite as chips. A slash command still
      // cannot be represented by a plain-text replacement, so it stays inert.
      const structured = useInput((s) =>
        s.claim !== undefined || s.draft.trimStart().startsWith('/'))
      const allowed = useAccess('session/prompt')
      const [enabled, setEnabled] = useState(true)
      const [busy, setBusy] = useState(false)
      const [toast, setToast] = useState(null)
      const buttonRef = useRef(null)
      const requestRef = useRef(null)
      const draftRef = useRef(draft)
      const phaseRef = useRef(phase)
      const occurrencesRef = useRef(occurrences)
      const structuredRef = useRef(structured)
      const verifyTimerRef = useRef(null)
      draftRef.current = draft
      phaseRef.current = phase
      occurrencesRef.current = occurrences
      structuredRef.current = structured

      useEffect(() => {
        let alive = true
        void loadFeatures().then((features) => {
          if (alive && features !== null) setEnabled(features.optimize !== false)
        })
        return () => { alive = false }
      }, [])

      useEffect(() => {
        if (toast === null) return undefined
        const timer = setTimeout(() => setToast(null), toast.undoSnapshot === undefined ? 4000 : 8000)
        return () => clearTimeout(timer)
      }, [toast])

      useEffect(() => () => {
        requestRef.current?.controller.abort()
        requestRef.current = null
        if (verifyTimerRef.current !== null) {
          clearTimeout(verifyTimerRef.current)
          verifyTimerRef.current = null
        }
      }, [])

      // An undo control must not write while a submission owns the editor.
      useEffect(() => {
        if (phase !== 'plain' && toast?.undoSnapshot !== undefined) setToast(null)
      }, [phase, toast])

      // The draft or submission state changed while the model was rewriting:
      // drop the stale result instead of overwriting newer user intent.
      useEffect(() => {
        const request = requestRef.current
        if (!busy || request === null) return
        if (draftRef.current === request.draft
          && phaseRef.current === 'plain'
          && !structured
          && referenceSignature(occurrences) === request.referenceSignature) return
        request.controller.abort()
        requestRef.current = null
        setBusy(false)
        setToast({ kind: 'error', text: t('optimizeChanged') })
      }, [draft, phase, structured, occurrences, busy, t])

      if (allowed === false || !enabled) return null

      /**
       * DSH's public InputActions.setDraft is typed string-only, but the shipped
       * SessionInputShell.setDraft accepts DraftInput (string | DraftSnapshot);
       * that is the only path that keeps reference chips. A runtime that narrows
       * the face throws here, and the caller reports it without persisting.
       */
      const writeDraft = (snapshot) => {
        inputActions.setDraft(snapshot)
        inputActions.persistDraft()
      }

      const optimize = async () => {
        const original = draftRef.current
        if (requestRef.current !== null || phaseRef.current !== 'plain' || original.trim() === '') return
        if (structuredRef.current) return

        // The input state does not expose transcript quotes; read the persisted
        // semantic draft so a rewrite cannot silently flatten them.
        try { inputActions.persistDraft() } catch {}
        const persisted = readPersistedDraft(sessionId)
        if (persisted !== null && persisted.text === original && (persisted.quotes?.length ?? 0) > 0) {
          setToast({ kind: 'error', text: t('optimizeBlockedQuotes') })
          return
        }

        const originalOccurrences = occurrences.slice().sort((a, b) => a.offset - b.offset)
        const requestSignature = referenceSignature(originalOccurrences)
        const undoSnapshot = originalOccurrences.length === 0
          ? original
          : { text: original, references: originalOccurrences }
        if (verifyTimerRef.current !== null) {
          clearTimeout(verifyTimerRef.current)
          verifyTimerRef.current = null
        }
        setBusy(true)
        setToast(null)
        const controller = new AbortController()
        requestRef.current = { controller, draft: original, referenceSignature: requestSignature }
        try {
          const data = await rpc('prompt.optimize', {
            session: sessionId,
            draft: original,
            references: originalOccurrences.map(({ offset, length, clipboardText }) => ({ offset, length, clipboardText })),
            phase: phaseRef.current,
          }, controller.signal)
          if (controller.signal.aborted) return
          // Settle the request before touching the draft: the change-watcher
          // must not treat our own replacement as newer user input.
          if (requestRef.current?.controller === controller) requestRef.current = null
          setBusy(false)
          if (draftRef.current !== original
            || phaseRef.current !== 'plain'
            || structuredRef.current) {
            setToast({ kind: 'error', text: t('optimizeChanged') })
            return
          }
          if (data.changed !== true) {
            setToast({ kind: 'info', text: t('optimizeNoChange') })
            return
          }
          const { nextDraft, optimizedSignature } = restoreOptimizedReferences(data, originalOccurrences)
          writeDraft(nextDraft)
          setToast({
            kind: 'success',
            text: t('optimizeDone'),
            undoSnapshot,
            optimizedText: data.text,
            optimizedSignature,
          })
          if (originalOccurrences.length > 0) {
            // Guard the off-contract structured write: if a future runtime does
            // not preserve the chips, restore plain text instead of leaving a
            // corrupted draft behind.
            verifyTimerRef.current = setTimeout(() => {
              verifyTimerRef.current = null
              if (draftRef.current !== data.text) return
              if (referenceSignature(occurrencesRef.current) === optimizedSignature) return
              try { writeDraft(original) } catch {}
              setToast({ kind: 'error', text: t('optimizeRefFailed') })
            }, 600)
          }
        } catch (error) {
          if (!controller.signal.aborted) {
            const message = String(error?.message ?? error)
            const key = OPTIMIZE_ERROR_KEYS[error?.code]
            setToast({
              kind: 'error',
              text: key !== undefined
                ? t(key)
                : message.includes('unknown method: prompt.optimize')
                  ? t('optimizeOutdated')
                  : message || t('optimizeFailed'),
            })
          }
        } finally {
          if (requestRef.current?.controller === controller) requestRef.current = null
          if (!controller.signal.aborted) setBusy(false)
        }
      }

      const undo = () => {
        if (phaseRef.current !== 'plain' || structuredRef.current) {
          setToast(null)
          return
        }
        if (toast?.undoSnapshot !== undefined
          && draftRef.current === toast.optimizedText
          && referenceSignature(occurrences) === toast.optimizedSignature) {
          try {
            writeDraft(toast.undoSnapshot)
          } catch {
            setToast({ kind: 'error', text: t('optimizeFailed') })
            return
          }
        }
        setToast(null)
      }

      const toastStyle = () => {
        const rect = buttonRef.current?.getBoundingClientRect()
        if (rect === undefined) return { right: 16, bottom: 88 }
        return {
          right: Math.max(8, window.innerWidth - rect.right),
          bottom: Math.max(8, window.innerHeight - rect.top + 8),
        }
      }

      const disabled = busy || structured || phase !== 'plain' || draft.trim() === ''
      const hint = busy ? t('optimizing') : structured ? t('optimizeBlocked') : t('optimizeHint')
      return h(React.Fragment, null,
        h('button', {
          ref: buttonRef,
          type: 'button',
          className: 'sr-optimize-btn',
          title: hint,
          'aria-label': busy ? t('optimizing') : structured ? t('optimizeBlocked') : t('optimize'),
          'aria-busy': busy ? 'true' : undefined,
          disabled,
          onClick: () => { void optimize() },
        }, busy ? spinnerIcon : optimizeIcon,
          h('span', { className: 'sr-optimize-label' }, busy ? t('optimizingAction') : t('optimizeAction'))),
        toast === null ? null : createPortal(
          h('div', {
            className: 'sr-optimize-toast' + (toast.kind === 'error' ? ' sr-optimize-error' : ''),
            role: toast.kind === 'error' ? 'alert' : 'status',
            style: toastStyle(),
          },
            h('span', { className: 'sr-optimize-text' }, toast.text),
            toast.undoSnapshot === undefined ? null : h('button', {
              type: 'button',
              className: 'sr-optimize-undo',
              onClick: undo,
            }, t('optimizeUndo'))),
          document.body,
        ))
    }

    /* ---------------- plugin ---------------- */

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const el = document.createElement('style')
          el.setAttribute('data-suggestions-reply', '')
          el.textContent = CSS
          document.head.appendChild(el)
          return () => el.remove()
        }, 'suggestions-reply: styles')

        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'suggestions-reply: dictionaries')
        const t = ctx.locale.bind(NS)

        ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
          name: 'conversation.chat.turnTail',
          id: 'suggestions-reply-capsules',
          order: 30,
        }, (props) => h(SuggestionsTail, { ...props, t })))

        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'suggestions-reply-templates',
          order: 10,
        }, (props) => h(TemplatesDock, { ...props, t })))

        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'suggestions-reply-optimize',
          order: 10,
        }, (props) => h(PromptOptimizer, { ...props, t })))

        /* Register one application shortcut per hotkey-bound template through the
           host registry (conflict checks, native desktop interception, region
           arbitration). Re-sync whenever the template list changes. */
        shortcutsService = ctx.get('shortcuts') ?? null
        if (shortcutsService !== null) {
          const shortcuts = shortcutsService
          const disposers = new Map()
          let lastList = null
          const PROFILES = ['desktop:macos', 'desktop:windows', 'desktop:linux', 'web:macos', 'web:windows', 'web:linux']
          const sync = () => {
            const snap = store.getSnapshot()
            if (snap.list === lastList) return
            lastList = snap.list
            for (const off of disposers.values()) off()
            disposers.clear()
            const errors = {}
            for (const item of snap.list) {
              const binding = hotkeyToBinding(item.hotkey)
              if (binding === null) continue
              // Platform rules differ (desktop is permissive, Web reserves combos
              // like Alt+digits on macOS). Probe each profile with the registry's
              // own validation and declare the binding only where it is accepted.
              const defaults = {}
              for (const profile of PROFILES) {
                const probeId = `suggestions-reply.probe.${item.id}.${profile.replace(':', '.')}`
                try {
                  const off = shortcuts.register({
                    id: probeId,
                    label: () => '',
                    aliases: [],
                    defaults: { [profile]: binding },
                    regions: ['page'],
                    modals: [],
                    resolve: () => ({ status: 'pass' }),
                  })
                  off()
                  defaults[profile] = binding
                } catch {}
              }
              if (Object.keys(defaults).length === 0) {
                errors[item.id] = 'reserved'
                continue
              }
              try {
                const off = shortcuts.register({
                  id: `suggestions-reply.send.${item.id}`,
                  label: () => {
                    const cur = store.getSnapshot().list.find((x) => x.id === item.id)
                    return `${t('hotkeySend')}「${cur ? cur.title : item.title}」`
                  },
                  aliases: [],
                  defaults,
                  regions: ['page', 'editable'],
                  modals: [],
                  resolve: () => {
                    if (managerOpen) return { status: 'pass' }
                    const sender = activeSender
                    if (sender === null) return { status: 'pass' }
                    if (sender.phase() !== 'plain') return { status: 'blocked', reason: 'busy' }
                    const cur = store.getSnapshot().list.find((x) => x.id === item.id)
                    if (cur === undefined) return { status: 'pass' }
                    return { status: 'handled', run: () => sender.send(cur) }
                  },
                })
                disposers.set(item.id, off)
              } catch (err) {
                errors[item.id] = String(err?.message ?? err)
              }
            }
            if (JSON.stringify(errors) !== JSON.stringify(store.getSnapshot().hotkeyErrors ?? {})) {
              store.set({ hotkeyErrors: errors })
            }
          }
          ctx.effect(() => {
            sync()
            const off = store.subscribe(sync)
            return () => {
              off()
              for (const dispose of disposers.values()) dispose()
              disposers.clear()
            }
          }, 'suggestions-reply: hotkeys')
        }
      },
    }
  },
})
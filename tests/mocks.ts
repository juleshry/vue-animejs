import { vi } from "vite-plus/test"

export function makeAnimationMock() {
  return {
    play: vi.fn().mockReturnThis(),
    pause: vi.fn().mockReturnThis(),
    cancel: vi.fn().mockReturnThis(),
    reverse: vi.fn().mockReturnThis(),
    restart: vi.fn().mockReturnThis(),
    alternate: vi.fn().mockReturnThis(),
    resume: vi.fn().mockReturnThis(),
    complete: vi.fn().mockReturnThis(),
    revert: vi.fn().mockReturnThis(),
    reset: vi.fn().mockReturnThis(),
    seek: vi.fn().mockReturnThis(),
    stretch: vi.fn().mockReturnThis(),
    refresh: vi.fn().mockReturnThis(),
  }
}

export function makeTimerMock() {
  return {
    play: vi.fn().mockReturnThis(),
    pause: vi.fn().mockReturnThis(),
    cancel: vi.fn().mockReturnThis(),
    reverse: vi.fn().mockReturnThis(),
    restart: vi.fn().mockReturnThis(),
    alternate: vi.fn().mockReturnThis(),
    resume: vi.fn().mockReturnThis(),
    complete: vi.fn().mockReturnThis(),
    revert: vi.fn().mockReturnThis(),
    reset: vi.fn().mockReturnThis(),
    seek: vi.fn().mockReturnThis(),
    stretch: vi.fn().mockReturnThis(),
  }
}

export function makeWaapiAnimationMock() {
  return {
    resume: vi.fn().mockReturnThis(),
    pause: vi.fn().mockReturnThis(),
    alternate: vi.fn().mockReturnThis(),
    play: vi.fn().mockReturnThis(),
    reverse: vi.fn().mockReturnThis(),
    seek: vi.fn().mockReturnThis(),
    restart: vi.fn().mockReturnThis(),
    commitStyles: vi.fn().mockReturnThis(),
    complete: vi.fn().mockReturnThis(),
    cancel: vi.fn().mockReturnThis(),
    revert: vi.fn().mockReturnThis(),
  }
}

export function makeTimelineMock() {
  return {
    add: vi.fn().mockReturnValue({}),
    set: vi.fn().mockReturnValue({}),
    remove: vi.fn().mockReturnValue({}),
    sync: vi.fn().mockReturnThis(),
    label: vi.fn().mockReturnThis(),
    call: vi.fn().mockReturnThis(),
    init: vi.fn().mockReturnThis(),
    play: vi.fn().mockReturnThis(),
    pause: vi.fn().mockReturnThis(),
    reverse: vi.fn().mockReturnThis(),
    restart: vi.fn().mockReturnThis(),
    alternate: vi.fn().mockReturnThis(),
    resume: vi.fn().mockReturnThis(),
    complete: vi.fn().mockReturnThis(),
    reset: vi.fn().mockReturnThis(),
    cancel: vi.fn().mockReturnThis(),
    revert: vi.fn().mockReturnThis(),
    seek: vi.fn().mockReturnThis(),
    stretch: vi.fn().mockReturnThis(),
    refresh: vi.fn().mockReturnThis(),
    // A callback option, a no-op by default
    onUpdate: vi.fn(),
  }
}

export function makeDraggableMock() {
  return {
    disable: vi.fn().mockReturnThis(),
    enable: vi.fn().mockReturnThis(),
    setX: vi.fn().mockReturnThis(),
    setY: vi.fn().mockReturnThis(),
    animateInView: vi.fn().mockReturnThis(),
    scrollInView: vi.fn().mockReturnThis(),
    stop: vi.fn().mockReturnThis(),
    reset: vi.fn().mockReturnThis(),
    revert: vi.fn().mockReturnThis(),
    refresh: vi.fn().mockReturnThis(),
  }
}

interface MockTimeline {
  then: ((callback: (timeline: MockTimeline) => void) => void) | null
}

/** A thenable like Anime.js's timelines: calls back with itself once finished, with `then` nulled so a promise can resolve with it. */
export function makeTimelineResult({ finished = true } = {}) {
  let onFinish: (() => void) | undefined
  const timeline: MockTimeline = { then }

  function then(callback: (timeline: MockTimeline) => void) {
    onFinish = () => {
      timeline.then = null
      callback(timeline)
      timeline.then = then
    }
    if (finished) onFinish()
  }

  function finish() {
    finished = true
    onFinish?.()
  }

  return { timeline, finish }
}

export function makeLayoutMock() {
  return {
    record: vi.fn().mockReturnThis(),
    animate: vi.fn((_params?: unknown): MockTimeline => makeTimelineResult().timeline),
    // As in Anime.js: fully synchronous, so it measures before Vue has patched the DOM
    update: vi.fn(function (
      this: { record: () => void; animate: (params?: unknown) => unknown },
      callback: (layout: unknown) => void,
      params?: unknown
    ) {
      this.record()
      callback(this)
      return this.animate(params)
    }),
    revert: vi.fn().mockReturnThis(),
  }
}

export function makeAnimatableMock() {
  return {
    revert: vi.fn().mockReturnThis(),
  }
}

export function makeTextSplitterMock() {
  return {
    lines: [document.createElement("div")] as HTMLElement[],
    words: [document.createElement("span")] as HTMLElement[],
    chars: [document.createElement("span"), document.createElement("span")] as HTMLElement[],
    revert: vi.fn(),
    refresh: vi.fn(),
    // Like a splitter whose text is already split: the effect runs right away
    addEffect: vi.fn(function (this: unknown, effect: (splitter: unknown) => unknown) {
      effect(this)
      return this
    }),
  }
}

export function makeScrollObserverMock() {
  return {
    link: vi.fn().mockReturnThis(),
    refresh: vi.fn().mockReturnThis(),
    removeDebug: vi.fn().mockReturnThis(),
    debug: vi.fn(),
    revert: vi.fn().mockReturnThis(),
  }
}

export function makeScopeMock() {
  const mock = {
    add: vi.fn(),
    addOnce: vi.fn(),
    execute: vi.fn(),
    revert: vi.fn(),
    refresh: vi.fn(),
    keepTime: vi.fn(),
  }
  mock.execute.mockImplementation((cb: (s: typeof mock) => unknown) => cb(mock))
  return mock
}
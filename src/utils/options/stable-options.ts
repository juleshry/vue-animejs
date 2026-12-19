import { computed, type ComputedRef } from "vue"
import { isSameBinding } from "./same-binding.ts"

/**
 * A component's `options` prop, kept as the same object while its content is the same. An inline
 * `:options="{ ... }"` is a new object on every parent render, and the composable it's passed to would rebuild its
 * instance every time.
 *
 * @param options - Reads the prop, e.g. `() => props.options`. `undefined` gives `{}`.
 */
export function useStableOptions<T extends object>(options: () => T | undefined): ComputedRef<T> {
  return useStableBinding(() => options() ?? ({} as T))
}

/**
 * A prop kept as the same value while `isSameBinding` says it's unchanged: the `useStableOptions` guard for any value,
 * e.g. a timeline position, where an inline `:position="stagger(80)"` is a new function on every parent render.
 *
 * @param value - Reads the prop, e.g. `() => props.position`.
 */
export function useStableBinding<T>(value: () => T): ComputedRef<T> {
  let initialized = false
  return computed<T>(previous => {
    const next = value()
    if (initialized && isSameBinding(next, previous)) return previous as T
    initialized = true
    return next
  })
}
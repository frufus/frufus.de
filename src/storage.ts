/*
 * The page's localStorage, or nothing.
 *
 * Reading `localStorage` itself can throw — a browser that blocks site data
 * raises a SecurityError on the property access, before any getItem — and a
 * default parameter is evaluated outside the try that guards the call it
 * belongs to. Every store goes through here so that case is an empty store,
 * not a page that never mounts.
 */
export function localStore(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

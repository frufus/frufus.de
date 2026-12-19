/*
 * Whether this browser can give us a WebGL context at all.
 *
 * Asked on a throwaway canvas. three.js logs an error of its own before
 * throwing when a context cannot be created, so letting it find out leaves a
 * red line in the console of every visitor without WebGL — for a case the page
 * handles perfectly. The probe gets its own canvas because an element can only
 * ever hold one context, and releases it rather than holding one of the
 * browser's few slots.
 *
 * Shared with the motion switch, which has nothing to switch without it.
 */
export function webglAvailable(): boolean {
  try {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2') ?? probe.getContext('webgl')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

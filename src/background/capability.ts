/*
 * Whether this browser can give us what the simulation needs: a WebGL 2 context
 * that can draw into floating-point textures, where the water is kept.
 *
 * Asked on a throwaway canvas, which releases its context rather than holding
 * one of the browser's few slots.
 *
 * Shared with the motion switch, which has nothing to switch without it.
 */
export function webglAvailable(): boolean {
  try {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2')
    if (!gl) return false
    const draws = gl.getExtension('EXT_color_buffer_float') !== null
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return draws
  } catch {
    return false
  }
}

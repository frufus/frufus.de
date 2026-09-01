export const baseVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

export const clearShader = `
  uniform float u_value;
  void main() {
    gl_FragColor = vec4(u_value);
  }
`;

export const copyShader = `
  uniform sampler2D u_texture;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(u_texture, vUv);
  }
`;

// Velocity is stored in UV-units per second (screen height ~ 1.0), so drop
// speeds and gravity are independent of the simulation grid resolution.
// Plain semi-Lagrangian step; also used as the building block for the
// MacCormack scheme below (which runs it forward and backward).
export const advectionShader = `
  uniform sampler2D u_velocity;
  uniform sampler2D u_source; // Quantity to advect (density or velocity)
  uniform float u_dt;
  uniform float u_dissipation;

  varying vec2 vUv;

  void main() {
    vec2 coord = vUv - u_dt * texture2D(u_velocity, vUv).xy;
    vec4 result = texture2D(u_source, coord);
    float decay = 1.0 + u_dissipation * u_dt;
    gl_FragColor = result / decay;
  }
`;

// MacCormack error correction: phi1 is the forward advection, phi2 the
// result advected back again. Half the round-trip error is subtracted, then
// the result is clamped to the neighborhood of the backtraced sample so no
// new extrema appear. Compared to plain semi-Lagrangian advection this keeps
// thin ink filaments sharp for many seconds instead of smearing per frame.
export const maccormackShader = `
  uniform sampler2D u_phi;      // original field
  uniform sampler2D u_phi1;     // forward advected
  uniform sampler2D u_phi2;     // forward+backward advected
  uniform sampler2D u_velocity;
  uniform vec2 u_texelSize;     // dye grid texel
  uniform float u_dt;
  uniform float u_dissipation;
  uniform float u_clearRate;

  varying vec2 vUv;

  void main() {
    vec4 result = texture2D(u_phi1, vUv)
                + 0.5 * (texture2D(u_phi, vUv) - texture2D(u_phi2, vUv));

    vec2 coord = vUv - u_dt * texture2D(u_velocity, vUv).xy;
    vec4 C = texture2D(u_phi, coord);
    vec4 L = texture2D(u_phi, coord - vec2(u_texelSize.x, 0.0));
    vec4 R = texture2D(u_phi, coord + vec2(u_texelSize.x, 0.0));
    vec4 B = texture2D(u_phi, coord - vec2(0.0, u_texelSize.y));
    vec4 T = texture2D(u_phi, coord + vec2(0.0, u_texelSize.y));

    vec4 mn = min(C, min(min(L, R), min(B, T)));
    vec4 mx = max(C, max(max(L, R), max(B, T)));
    result = clamp(result, mn, mx);

    // Proportional decay dilutes; the linear term eats faint residue away
    // completely. Without it, every old drop lingers as a uniformly pale,
    // frozen copy of itself and the scene reads as stacked flat layers.
    float decay = 1.0 + u_dissipation * u_dt;
    result = max(result / decay - u_clearRate * u_dt, vec4(0.0));
    gl_FragColor = result;
  }
`;

export const divergenceShader = `
  uniform sampler2D u_velocity;
  uniform vec2 u_texelSize;

  varying vec2 vUv;

  void main() {
    float L = texture2D(u_velocity, vUv - vec2(u_texelSize.x, 0.0)).x;
    float R = texture2D(u_velocity, vUv + vec2(u_texelSize.x, 0.0)).x;
    float T = texture2D(u_velocity, vUv + vec2(0.0, u_texelSize.y)).y;
    float B = texture2D(u_velocity, vUv - vec2(0.0, u_texelSize.y)).y;

    float div = 0.5 * (R - L + T - B);
    gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
  }
`;

export const curlShader = `
  uniform sampler2D u_velocity;
  uniform vec2 u_texelSize;

  varying vec2 vUv;

  void main() {
    float L = texture2D(u_velocity, vUv - vec2(u_texelSize.x, 0.0)).y;
    float R = texture2D(u_velocity, vUv + vec2(u_texelSize.x, 0.0)).y;
    float T = texture2D(u_velocity, vUv + vec2(0.0, u_texelSize.y)).x;
    float B = texture2D(u_velocity, vUv - vec2(0.0, u_texelSize.y)).x;

    float vorticity = R - L - T + B;
    gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
  }
`;

export const vorticityShader = `
  uniform sampler2D u_velocity;
  uniform sampler2D u_curl;
  uniform float u_curlStrength;
  uniform float u_dt;
  uniform vec2 u_texelSize;

  varying vec2 vUv;

  void main() {
    // Wide stencil: respond to larger-scale vorticity structures so the
    // confinement feeds a few big swirls instead of grid-scale ripples
    // fringing every edge with tiny curls.
    vec2 wide = u_texelSize * 3.0;

    float L = texture2D(u_curl, vUv - vec2(wide.x, 0.0)).x;
    float R = texture2D(u_curl, vUv + vec2(wide.x, 0.0)).x;
    float T = texture2D(u_curl, vUv + vec2(0.0, wide.y)).x;
    float B = texture2D(u_curl, vUv - vec2(0.0, wide.y)).x;
    float C = texture2D(u_curl, vUv).x;

    vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
    force /= length(force) + 0.0001;
    force *= u_curlStrength * C;
    force.y *= -1.0;

    vec2 velocity = texture2D(u_velocity, vUv).xy;
    velocity += force * u_dt;
    velocity = clamp(velocity, vec2(-3.0), vec2(3.0));
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

// Body forces acting on the ink-laden fluid: gravity (ink is denser than
// water, producing the sinking plume + mushroom vortex rings) plus a gentle
// lateral current that makes plumes lean and drift instead of falling
// perfectly straight.
export const buoyancyShader = `
  uniform sampler2D u_velocity;
  uniform sampler2D u_density;
  uniform vec2 u_force; // (lateral current, -gravity) in UV-units/s²
  uniform float u_dt;

  varying vec2 vUv;

  void main() {
    vec2 velocity = texture2D(u_velocity, vUv).xy;
    float d = clamp(texture2D(u_density, vUv).x, 0.0, 2.0);
    velocity += u_force * d * u_dt;
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

export const pressureShader = `
  uniform sampler2D u_pressure;
  uniform sampler2D u_divergence;
  uniform vec2 u_texelSize;

  varying vec2 vUv;

  void main() {
    float L = texture2D(u_pressure, vUv - vec2(u_texelSize.x, 0.0)).x;
    float R = texture2D(u_pressure, vUv + vec2(u_texelSize.x, 0.0)).x;
    float T = texture2D(u_pressure, vUv + vec2(0.0, u_texelSize.y)).x;
    float B = texture2D(u_pressure, vUv - vec2(0.0, u_texelSize.y)).x;
    float divergence = texture2D(u_divergence, vUv).x;

    float pressure = (L + R + B + T - divergence) * 0.25;
    gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
  }
`;

export const gradientSubtractShader = `
  uniform sampler2D u_pressure;
  uniform sampler2D u_velocity;
  uniform vec2 u_texelSize;

  varying vec2 vUv;

  void main() {
    float L = texture2D(u_pressure, vUv - vec2(u_texelSize.x, 0.0)).x;
    float R = texture2D(u_pressure, vUv + vec2(u_texelSize.x, 0.0)).x;
    float T = texture2D(u_pressure, vUv + vec2(0.0, u_texelSize.y)).x;
    float B = texture2D(u_pressure, vUv - vec2(0.0, u_texelSize.y)).x;

    vec2 velocity = texture2D(u_velocity, vUv).xy;
    velocity.xy -= vec2(R - L, T - B);
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

export const splatShader = `
  uniform sampler2D u_target;
  uniform float u_aspectRatio;
  uniform vec3 u_color;
  uniform vec2 u_point;
  uniform float u_radius;

  varying vec2 vUv;

  void main() {
    vec2 p = vUv - u_point.xy;
    p.x *= u_aspectRatio;
    vec3 splat = exp(-dot(p, p) / u_radius) * u_color;
    vec3 base = texture2D(u_target, vUv).xyz;
    gl_FragColor = vec4(base + splat, 1.0);
  }
`;

// Beer-Lambert absorption with a hard tone curve: real ink forms thin folded
// membranes - edge-on they read as deep black lines, face-on as translucent
// veils, with almost nothing in between. Faint residue is cut away and steep
// density gradients (membrane edges) are darkened extra.
//
// The two ink colours arrive as uniforms rather than as literals, because on
// this page the background is a consumer of the design system's tokens like any
// other surface: --fds-ink-subtle for the diluted veil, --fds-ink for the dense
// core. Both are LINEAR sRGB - three.js converts to sRGB on output - and both
// are rewritten when the appearance changes, which is what makes the ink
// invert with the water instead of disappearing into it.
export const displayShaderFragment = `
  uniform sampler2D u_texture;
  uniform vec2 u_texelSize; // dye grid texel
  uniform vec3 u_ink_thin;  // <- --fds-ink-subtle
  uniform vec3 u_ink_core;  // <- --fds-ink
  varying vec2 vUv;

  void main() {
    float density = texture2D(u_texture, vUv).x;

    // Cut the faint fog floor so the water reads clean white
    float d = max(density - 0.015, 0.0);
    if (d < 0.0005) discard;

    // Membrane-edge shading: darken where the density gradient is steep,
    // mimicking ink sheets seen edge-on
    float L = texture2D(u_texture, vUv - vec2(u_texelSize.x, 0.0)).x;
    float R = texture2D(u_texture, vUv + vec2(u_texelSize.x, 0.0)).x;
    float B = texture2D(u_texture, vUv - vec2(0.0, u_texelSize.y)).x;
    float T = texture2D(u_texture, vUv + vec2(0.0, u_texelSize.y)).x;
    float edge = length(vec2(R - L, T - B));

    float opticalDepth = d * 7.0 + edge * 3.0;
    float alpha = 1.0 - exp(-opticalDepth);

    vec3 inkColor = mix(u_ink_thin, u_ink_core, smoothstep(0.15, 0.85, alpha));

    gl_FragColor = vec4(inkColor, alpha);
  }
`;

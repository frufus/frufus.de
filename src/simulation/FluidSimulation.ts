import * as THREE from 'three';
import * as Shaders from './shaders';

// Aspect-corrected grid size: the short side gets `baseRes` texels so plumes
// stay round instead of being stretched across a widescreen viewport.
function getResolution(baseRes: number, aspect: number) {
  if (aspect >= 1) {
    return { w: Math.round(baseRes * aspect), h: baseRes };
  }
  return { w: baseRes, h: Math.round(baseRes / aspect) };
}

export class FluidSimulation {
  width: number;
  height: number;
  renderer: THREE.WebGLRenderer;

  // FBOs (Ping-Pong buffers for reading/writing)
  velocity: DoubleFBO;
  density: DoubleFBO;
  divergence: THREE.WebGLRenderTarget;
  curl: THREE.WebGLRenderTarget;
  pressure: DoubleFBO;
  dyeTemp1: THREE.WebGLRenderTarget; // MacCormack forward pass
  dyeTemp2: THREE.WebGLRenderTarget; // MacCormack backward pass

  // Materials
  advectionMat: THREE.ShaderMaterial;
  maccormackMat: THREE.ShaderMaterial;
  divergenceMat: THREE.ShaderMaterial;
  curlMat: THREE.ShaderMaterial;
  vorticityMat: THREE.ShaderMaterial;
  buoyancyMat: THREE.ShaderMaterial;
  pressureMat: THREE.ShaderMaterial;
  gradientSubtractMat: THREE.ShaderMaterial;
  splatMat: THREE.ShaderMaterial;
  displayMat: THREE.ShaderMaterial;
  clearMat: THREE.ShaderMaterial;

  quad: THREE.Mesh;
  camera: THREE.Camera;
  scene: THREE.Scene;

  // Tunables (velocity lives in UV-units/second, screen height ~ 1.0)
  velocityDissipation = 1.1; // water drag: the entering drop must decelerate
  densityDissipation = 0.22; // proportional dilution of the ink
  inkClearRate = 0.035; // linear fade (density/s): dissolves faint residue completely
  curlStrength = 5.5;
  gravity = 0.18; // ink is denser than water -> gentle continued sinking
  wind = 0.0; // lateral current (UV/s² per unit density); set per frame by the host
  pressureIterations = 40;

  constructor(
    renderer: THREE.WebGLRenderer,
    width: number,
    height: number,
    simRes = 256,
    dyeRes = 1024
  ) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;

    const aspect = width / height;
    const sim = getResolution(simRes, aspect);
    const dye = getResolution(dyeRes, aspect);

    // Floating point textures are required for fluid data (velocity can be negative)
    const options: THREE.RenderTargetOptions = {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping
    };

    // Physics runs on a coarse grid, dye on a fine one. The bilinear lookup of
    // the smooth coarse velocity field is what produces silky, sharp ink veils.
    this.velocity = new DoubleFBO(sim.w, sim.h, options);
    this.pressure = new DoubleFBO(sim.w, sim.h, options);
    this.divergence = new THREE.WebGLRenderTarget(sim.w, sim.h, options);
    this.curl = new THREE.WebGLRenderTarget(sim.w, sim.h, options);
    this.density = new DoubleFBO(dye.w, dye.h, options);
    this.dyeTemp1 = new THREE.WebGLRenderTarget(dye.w, dye.h, options);
    this.dyeTemp2 = new THREE.WebGLRenderTarget(dye.w, dye.h, options);

    // --- Init Geometry & Scene ---
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene.add(this.quad);

    const simTexel = new THREE.Vector2(1.0 / sim.w, 1.0 / sim.h);
    const dyeTexel = new THREE.Vector2(1.0 / dye.w, 1.0 / dye.h);

    this.advectionMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.advectionShader,
      uniforms: {
        u_velocity: { value: null },
        u_source: { value: null },
        u_dt: { value: 0.016 },
        u_dissipation: { value: this.velocityDissipation }
      }
    });

    this.maccormackMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.maccormackShader,
      uniforms: {
        u_phi: { value: null },
        u_phi1: { value: null },
        u_phi2: { value: null },
        u_velocity: { value: null },
        u_texelSize: { value: dyeTexel.clone() },
        u_dt: { value: 0.016 },
        u_dissipation: { value: this.densityDissipation },
        u_clearRate: { value: this.inkClearRate }
      }
    });

    this.divergenceMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.divergenceShader,
      uniforms: {
        u_velocity: { value: null },
        u_texelSize: { value: simTexel.clone() }
      }
    });

    this.curlMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.curlShader,
      uniforms: {
        u_velocity: { value: null },
        u_texelSize: { value: simTexel.clone() }
      }
    });

    this.vorticityMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.vorticityShader,
      uniforms: {
        u_velocity: { value: null },
        u_curl: { value: null },
        u_curlStrength: { value: this.curlStrength },
        u_dt: { value: 0.016 },
        u_texelSize: { value: simTexel.clone() }
      }
    });

    this.buoyancyMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.buoyancyShader,
      uniforms: {
        u_velocity: { value: null },
        u_density: { value: null },
        u_force: { value: new THREE.Vector2(0, -this.gravity) },
        u_dt: { value: 0.016 }
      }
    });

    this.pressureMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.pressureShader,
      uniforms: {
        u_pressure: { value: null },
        u_divergence: { value: null },
        u_texelSize: { value: simTexel.clone() }
      }
    });

    this.gradientSubtractMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.gradientSubtractShader,
      uniforms: {
        u_pressure: { value: null },
        u_velocity: { value: null },
        u_texelSize: { value: simTexel.clone() }
      }
    });

    this.splatMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.splatShader,
      uniforms: {
        u_target: { value: null },
        u_aspectRatio: { value: aspect },
        u_color: { value: new THREE.Vector3() },
        u_point: { value: new THREE.Vector2() },
        u_radius: { value: 0.001 }
      }
    });

    this.displayMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.displayShaderFragment,
      uniforms: {
        u_texture: { value: null },
        u_texelSize: { value: dyeTexel.clone() },
        // Written by setInkColours() before the first frame and again on every
        // appearance change. They start black so a simulation that somehow
        // rendered before being told its colours would be visibly wrong rather
        // than plausibly wrong.
        u_ink_thin: { value: new THREE.Vector3(0, 0, 0) },
        u_ink_core: { value: new THREE.Vector3(0, 0, 0) }
      },
      transparent: true
    });

    this.clearMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.baseVertexShader,
      fragmentShader: Shaders.clearShader,
      uniforms: { u_value: { value: 0.0 } }
    });
  }

  /**
   * Point the display shader at the appearance's ink colours.
   *
   * Called once before the first frame and again whenever the appearance
   * changes — never per frame, because the values come from a computed style
   * and reading one forces a style recalculation.
   *
   * Both are linear sRGB: three.js writes the fragment through its output
   * colour-space conversion, so a value in encoded sRGB would come out washed.
   */
  setInkColours(thin: readonly number[], core: readonly number[]) {
    this.displayMat.uniforms.u_ink_thin.value.set(thin[0], thin[1], thin[2]);
    this.displayMat.uniforms.u_ink_core.value.set(core[0], core[1], core[2]);
  }

  step(dt: number) {
    // 1. Vorticity confinement (re-energize small swirls lost to the coarse grid)
    this.curlMat.uniforms.u_velocity.value = this.velocity.read.texture;
    this.render(this.curl, this.curlMat);

    this.vorticityMat.uniforms.u_velocity.value = this.velocity.read.texture;
    this.vorticityMat.uniforms.u_curl.value = this.curl.texture;
    this.vorticityMat.uniforms.u_dt.value = dt;
    this.render(this.velocity.write, this.vorticityMat);
    this.velocity.swap();

    // 2. Body forces: dense ink sinks and rides the lateral current
    this.buoyancyMat.uniforms.u_velocity.value = this.velocity.read.texture;
    this.buoyancyMat.uniforms.u_density.value = this.density.read.texture;
    this.buoyancyMat.uniforms.u_force.value.set(this.wind, -this.gravity);
    this.buoyancyMat.uniforms.u_dt.value = dt;
    this.render(this.velocity.write, this.buoyancyMat);
    this.velocity.swap();

    // 3. Divergence
    this.divergenceMat.uniforms.u_velocity.value = this.velocity.read.texture;
    this.render(this.divergence, this.divergenceMat);

    // 4. Pressure (Jacobi iteration)
    this.clear(this.pressure.write, 0.0);
    this.pressure.swap();

    this.pressureMat.uniforms.u_divergence.value = this.divergence.texture;
    for (let i = 0; i < this.pressureIterations; i++) {
      this.pressureMat.uniforms.u_pressure.value = this.pressure.read.texture;
      this.render(this.pressure.write, this.pressureMat);
      this.pressure.swap();
    }

    // 5. Subtract gradient (enforce incompressibility)
    this.gradientSubtractMat.uniforms.u_pressure.value = this.pressure.read.texture;
    this.gradientSubtractMat.uniforms.u_velocity.value = this.velocity.read.texture;
    this.render(this.velocity.write, this.gradientSubtractMat);
    this.velocity.swap();

    // 6. Advect velocity (semi-Lagrangian; the smooth field doesn't need more)
    this.advectionMat.uniforms.u_dt.value = dt;
    this.advectionMat.uniforms.u_dissipation.value = this.velocityDissipation;
    this.advect(this.velocity, this.velocity);

    // 7. Advect dye with MacCormack (keeps filaments sharp):
    //    forward, backward, then error-corrected combine.
    const vel = this.velocity.read.texture;
    this.advectionMat.uniforms.u_velocity.value = vel;
    this.advectionMat.uniforms.u_dissipation.value = 0.0;

    this.advectionMat.uniforms.u_source.value = this.density.read.texture;
    this.advectionMat.uniforms.u_dt.value = dt;
    this.render(this.dyeTemp1, this.advectionMat);

    this.advectionMat.uniforms.u_source.value = this.dyeTemp1.texture;
    this.advectionMat.uniforms.u_dt.value = -dt;
    this.render(this.dyeTemp2, this.advectionMat);

    this.maccormackMat.uniforms.u_phi.value = this.density.read.texture;
    this.maccormackMat.uniforms.u_phi1.value = this.dyeTemp1.texture;
    this.maccormackMat.uniforms.u_phi2.value = this.dyeTemp2.texture;
    this.maccormackMat.uniforms.u_velocity.value = vel;
    this.maccormackMat.uniforms.u_dt.value = dt;
    this.maccormackMat.uniforms.u_dissipation.value = this.densityDissipation;
    this.maccormackMat.uniforms.u_clearRate.value = this.inkClearRate;
    this.render(this.density.write, this.maccormackMat);
    this.density.swap();
  }

  splat(x: number, y: number, dx: number, dy: number, color: THREE.Vector3, rad: number = 0.001) {
    // Add velocity
    this.splatMat.uniforms.u_target.value = this.velocity.read.texture;
    this.splatMat.uniforms.u_point.value.set(x, y);
    this.splatMat.uniforms.u_color.value.set(dx, dy, 0.0);
    this.splatMat.uniforms.u_radius.value = rad;
    this.render(this.velocity.write, this.splatMat);
    this.velocity.swap();

    // Add density (ink)
    this.splatMat.uniforms.u_target.value = this.density.read.texture;
    this.splatMat.uniforms.u_color.value.copy(color);
    this.splatMat.uniforms.u_radius.value = rad;
    this.render(this.density.write, this.splatMat);
    this.density.swap();
  }

  clear(target: THREE.WebGLRenderTarget, value: number) {
    this.clearMat.uniforms.u_value.value = value;
    this.render(target, this.clearMat);
  }

  advect(target: DoubleFBO, velocity: DoubleFBO) {
    this.advectionMat.uniforms.u_velocity.value = velocity.read.texture;
    this.advectionMat.uniforms.u_source.value = target.read.texture;
    this.render(target.write, this.advectionMat);
    target.swap();
  }

  // Note: deliberately does NOT reset the render target to null between
  // passes - bouncing back to the default framebuffer dozens of times per
  // frame is expensive. The caller resets it once before the final display.
  render(target: THREE.WebGLRenderTarget, material: THREE.ShaderMaterial) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }
}

class DoubleFBO {
  read: THREE.WebGLRenderTarget;
  write: THREE.WebGLRenderTarget;

  constructor(width: number, height: number, options: THREE.RenderTargetOptions) {
    this.read = new THREE.WebGLRenderTarget(width, height, options);
    this.write = new THREE.WebGLRenderTarget(width, height, options);
  }

  swap() {
    const temp = this.read;
    this.read = this.write;
    this.write = temp;
  }
}

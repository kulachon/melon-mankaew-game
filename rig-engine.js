import { imageURL } from "./resources.js";
import { costumeSurface } from "./costume-mesh.js";

const smooth = t => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
// WebGL2 2D Mesh Deformation + 2.5D Live2D-Style Physics Engine

export class RigEngine {
  constructor(glCanvas, overlayCanvas, config) {
    this.glCanvas = glCanvas;
    this.overlayCanvas = overlayCanvas;
    this.ctx2d = overlayCanvas.getContext("2d");
    this.config = config;

    this.gl = glCanvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      antialias: true,
    });
    if (!this.gl) {
      throw new Error("WebGL2 is not supported in this browser.");
    }

    this.cols = 16;
    this.rows = 20;
    this.layers = [];
    this.textures = new Map();
    this.outfitCache = new Map();
    this.faceSprites = {};

    // Live appearance customization (makeup, hair color, dress color theme)
    this.appearance = {
      hairTint: null,
      hairStrength: 0,
      outfitTint: null,
      outfitStrength: 0,
      outfitSparkle: 0,
      eyeColor: null,
      makeupBlush: null,
      lipstick: null,
    };

    // Offscreen 2D canvas for dynamic facial features (eyes, brows, mouth, blush)
    this.faceCanvas = document.createElement("canvas");
    this.faceCanvas.width = 768;
    this.faceCanvas.height = 768;
    this.faceCtx = this.faceCanvas.getContext("2d");
    this.faceTexture = null;

    // Camera / View
    this.zoom = 1.0;
    this.panX = 0;
    this.panY = 0;
    this.showMesh = false;
    this.lastView = { cw: 1, ch: 1, dpr: 1, baseW: 1, baseH: 1, offX: 0, offY: 0 };

    // Soft floor contact shadow texture (drawn behind character at feetY)
    this.shadowCanvas = document.createElement("canvas");
    this.shadowCanvas.width = 128;
    this.shadowCanvas.height = 64;
    const sctx = this.shadowCanvas.getContext("2d");
    const sgrad = sctx.createRadialGradient(64, 32, 4, 64, 32, 60);
    sgrad.addColorStop(0, "rgba(0, 0, 0, 0.45)");
    sgrad.addColorStop(0.6, "rgba(0, 0, 0, 0.18)");
    sgrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 128, 64);
    this.shadowTexture = null;
    this.shadowMesh = null;

    // 2nd-order spring-damper physics state
    this.physics = {
      hairX: 0,
      hairVX: 0,
      hairY: 0,
      hairVY: 0,
      skirtX: 0,
      skirtVX: 0,
      hatX: 0,
      hatVX: 0,
      prevHeadX: 0,
      prevHeadZ: 0,
    };

    this._initGL();
  }

  _initGL() {
    const gl = this.gl;
    const vsSource = `#version 300 es
      in vec2 a_pos;
      in vec2 a_uv;
      uniform vec2 u_resolution;
      uniform vec2 u_scale;
      uniform vec2 u_offset;
      out vec2 v_uv;
      void main() {
        vec2 world = a_pos * u_scale + u_offset;
        vec2 clip = (world / u_resolution) * 2.0 - 1.0;
        gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
        v_uv = a_uv;
      }
    `;

    const fsSource = `#version 300 es
      precision highp float;
      in vec2 v_uv;
      uniform sampler2D u_tex;
      uniform int u_recolorMode;
      uniform vec3 u_tintColor;
      uniform float u_tintStrength;
      uniform float u_sparkle;
      uniform float u_time;
      out vec4 outColor;
      void main() {
        vec4 c = texture(u_tex, v_uv, -0.55);
        if (c.a < 0.01) {
          outColor = vec4(0.0);
          return;
        }
        c.rgb /= c.a;
        float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
        if (u_recolorMode == 1 && u_tintStrength > 0.001) {
          // Hair recolor: preserve dark ink outlines & specular highlights
          float inkMask = smoothstep(0.08, 0.22, lum);
          float hiMask = smoothstep(0.68, 0.92, lum);
          vec3 target = u_tintColor * (0.45 + 1.35 * lum);
          vec3 tinted = mix(c.rgb, clamp(target, 0.0, 1.0), u_tintStrength * inkMask * (1.0 - 0.55 * hiMask));
          outColor = vec4(tinted, c.a);
          return;
        }
        if (u_recolorMode == 2 && u_tintStrength > 0.001) {
          // Outfit theme: skip warm neck skin & dark ink outlines
          bool isSkin = (c.r > c.g) && (c.g > c.b) && ((c.r - c.b) > 0.12) && (c.r > 0.58);
          float inkMask = smoothstep(0.07, 0.20, lum);
          if (!isSkin) {
            vec3 tinted = mix(c.rgb, clamp(u_tintColor * (0.48 + 0.72 * lum), 0.0, 1.0), u_tintStrength * inkMask);
            if (u_sparkle > 0.01) {
              vec2 cell = floor(v_uv * 48.0);
              float rnd = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
              vec2 d = abs(fract(v_uv * 48.0) - .5);
              float star = 1.0 - smoothstep(.12, .43, max(d.x,d.y) + min(d.x,d.y) * 3.2);
              float tw = star * step(0.80, rnd) * (0.5 + 0.5 * sin(u_time * 4.5 + rnd * 20.0));
              tinted += vec3(1.0, 0.95, 1.0) * tw * u_sparkle * 0.55 * inkMask;
            }
            outColor = vec4(tinted, c.a);
            return;
          }
        }
        outColor = c;
      }
    `;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(s));
      }
      return s;
    };

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSource));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSource));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog));
    }

    this.program = prog;
    this.locPos = gl.getAttribLocation(prog, "a_pos");
    this.locUv = gl.getAttribLocation(prog, "a_uv");
    this.uResolution = gl.getUniformLocation(prog, "u_resolution");
    this.uScale = gl.getUniformLocation(prog, "u_scale");
    this.uOffset = gl.getUniformLocation(prog, "u_offset");
    this.uTex = gl.getUniformLocation(prog, "u_tex");
    this.uRecolorMode = gl.getUniformLocation(prog, "u_recolorMode");
    this.uTintColor = gl.getUniformLocation(prog, "u_tintColor");
    this.uTintStrength = gl.getUniformLocation(prog, "u_tintStrength");
    this.uSparkle = gl.getUniformLocation(prog, "u_sparkle");
    this.uTime = gl.getUniformLocation(prog, "u_time");

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  async switchConfig(newConfig) {
    const gl = this.gl;
    for (const layer of this.layers) {
      if (layer.mesh?.vao) gl.deleteVertexArray(layer.mesh.vao);
      for (const buf of [layer.mesh.posBuf, layer.mesh.uvBuf, layer.mesh.idxBuf]) gl.deleteBuffer(buf);
      const tex = this.textures.get(layer.id);
      if (tex && tex !== this.faceTexture && layer.id !== "body_base") gl.deleteTexture(tex);
    }
    this.layers = [];
    this.textures.clear();
    for (const tex of this.outfitCache.values()) gl.deleteTexture(tex);
    this.outfitCache.clear();
    this.pendingOutfit = null;
    this.config = newConfig;
    await this.loadAssets();
  }

  async setBodyOutfit(url) {
    const bodyLayer = this.layers.find((l) => l.id === "body_base");
    if (!bodyLayer) return;
    const targetUrl = url || bodyLayer.file;
    if (!targetUrl) return;
    this.pendingOutfit = targetUrl;
    if (this.outfitCache.has(targetUrl)) {
      this.textures.set("body_base", this.outfitCache.get(targetUrl));
      return;
    }
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error(`Failed to load outfit ${targetUrl}`));
      im.src = imageURL(targetUrl);
    });
    if (targetUrl !== this.pendingOutfit || !this.layers.includes(bodyLayer)) return;
    const tex = this.outfitCache.get(targetUrl) || this._createTexture(costumeSurface("body_base", img, this.melon, targetUrl));
    this.outfitCache.set(targetUrl, tex);
    this.textures.set("body_base", tex);
  }

  async loadAssets() {
    const loadImg = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${src}`));
        img.src = imageURL(src);
      });

    const bp = this.config.basePath || "assets/parts";
    const spriteFiles = {
      irisL: `${bp}/eye_iris_l.png`,
      irisR: `${bp}/eye_iris_r.png`,
      lashesL: `${bp}/eye_lashes_l.png`,
      lashesR: `${bp}/eye_lashes_r.png`,
      closedL: `${bp}/eye_closed_l.png`,
      closedR: `${bp}/eye_closed_r.png`,
      browL: `${bp}/brow_l.png`,
      browR: `${bp}/brow_r.png`,
      mouthSmile: `${bp}/mouth_smile.png`,
    };

    const entries = await Promise.all(
      Object.entries(spriteFiles).map(async ([k, src]) => [k, await loadImg(src)])
    );
    this.faceSprites = Object.fromEntries(entries);

    if (!this.faceTexture) this.faceTexture = this._createTexture(this.faceCanvas);
    if (!this.shadowTexture) this.shadowTexture = this._createTexture(this.shadowCanvas);
    if (!this.shadowMesh) this.shadowMesh = this._buildQuadMesh();

    this.melon = this.config.height === 1152;
    const original = this.melon ? null : await loadImg(bp + "/_body_full_unsplit_backup.png");
    const images = await Promise.all(this.config.layers.map(l => l.file && loadImg(l.file)));
    for (const [index, layerCfg] of this.config.layers.entries()) {
      let tex = this.faceTexture;
      if (layerCfg.file) {
        const surface = costumeSurface(layerCfg.id, images[index], this.melon, layerCfg.file, original);
        tex = this._createTexture(surface);
        if (layerCfg.id === "body_base") this.outfitCache.set(layerCfg.file, tex);
      }
      this.textures.set(layerCfg.id, tex);
      const rows = layerCfg.id === "body_base" ? 40 : layerCfg.id.startsWith("arm_") ? 46 : layerCfg.id.startsWith("leg_") ? 30 : this.rows;
      const cols = layerCfg.id.startsWith("arm_") ? 24 : layerCfg.id.startsWith("leg_") ? 14 : layerCfg.id === "body_base" ? 32 : this.cols;
      this.layers.push({
        ...layerCfg,
        visible: true,
        mesh: this._buildMesh(layerCfg, rows, cols),
      });
    }
  }

  _createTexture(source) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  }

  _buildQuadMesh() {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 8 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locPos);
    gl.vertexAttribPointer(this.locPos, 2, gl.FLOAT, false, 0, 0);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(this.locUv);
    gl.vertexAttribPointer(this.locUv, 2, gl.FLOAT, false, 0, 0);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 1, 3, 2]), gl.STATIC_DRAW);

    gl.bindVertexArray(null);
    return { vao, posBuf, positions: new Float32Array(8) };
  }

  _buildMesh(layerCfg, rows = this.rows, cols = this.cols) {
    const gl = this.gl;
    const [bx0, by0, bx1, by1] = layerCfg.bbox;
    // Slight padding around bbox so deformation never clips edges
    const pad = layerCfg.id === "body_base" ? 0.045 : layerCfg.id.startsWith("arm_") ? 0.025 : 0.015;
    const x0 = Math.max(0, bx0 - pad);
    const y0 = Math.max(0, by0 - pad);
    const x1 = Math.min(1, bx1 + pad);
    const y1 = Math.min(1, by1 + pad);

    const numVerts = (cols + 1) * (rows + 1);
    const restX = new Float32Array(numVerts);
    const restY = new Float32Array(numVerts);
    const defX = new Float32Array(numVerts);
    const defY = new Float32Array(numVerts);
    const uvs = new Float32Array(numVerts * 2);
    const positions = new Float32Array(numVerts * 2);

    const isFaceFeatures = layerCfg.id === "face_features";
    const [fx0, fy0, fx1, fy1] = this.config.headBBox;

    let idx = 0;
    for (let r = 0; r <= rows; r++) {
      const ty = r / rows;
      const ny = y0 + (y1 - y0) * ty;
      for (let c = 0; c <= cols; c++) {
        const tx = c / cols;
        const nx = x0 + (x1 - x0) * tx;
        restX[idx] = nx;
        restY[idx] = ny;
        defX[idx] = nx;
        defY[idx] = ny;

        if (isFaceFeatures) {
          // Map face_features offscreen canvas [0..1] onto headBBox
          uvs[idx * 2] = (nx - fx0) / Math.max(fx1 - fx0, 0.001);
          uvs[idx * 2 + 1] = (ny - fy0) / Math.max(fy1 - fy0, 0.001);
        } else {
          uvs[idx * 2] = nx;
          uvs[idx * 2 + 1] = ny;
        }
        idx++;
      }
    }

    const indices = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = r * (cols + 1) + c;
        const i1 = i0 + 1;
        const i2 = i0 + (cols + 1);
        const i3 = i2 + 1;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, positions.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locPos);
    gl.vertexAttribPointer(this.locPos, 2, gl.FLOAT, false, 0, 0);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(this.locUv);
    gl.vertexAttribPointer(this.locUv, 2, gl.FLOAT, false, 0, 0);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    gl.bindVertexArray(null);

    return {
      cols,
      rows,
      x0,
      y0,
      x1,
      y1,
      numVerts,
      restX,
      restY,
      defX,
      defY,
      positions,
      indices: new Uint16Array(indices),
      vao, uvBuf, idxBuf,
      posBuf,
    };
  }

  stepPhysics(dt, params) {
    const p = this.physics;
    const clampedDt = Math.min(dt, 0.05);
    const strength = params.physicsStrength;
    const sway = params.hairSway;
    const wind = params.windForce;

    // Head angular acceleration impulse
    const dHeadX = (params.headX - p.prevHeadX) / Math.max(clampedDt, 0.004);
    const dHeadZ = (params.headZ - p.prevHeadZ) / Math.max(clampedDt, 0.004);
    p.prevHeadX = params.headX;
    p.prevHeadZ = params.headZ;

    // Spring-damper helper
    const integrate = (pos, vel, target, stiffness, damping) => {
      const force = (target - pos) * stiffness - vel * damping;
      const newVel = vel + force * clampedDt;
      const newPos = pos + newVel * clampedDt;
      return [newPos, newVel];
    };

    const hairTargetX =
      (wind * 0.032 - params.headZ * 0.0007 - dHeadX * 0.00004 - dHeadZ * 0.00005) *
      strength *
      sway;
    const hairTargetY = (Math.abs(wind) * 0.006 + params.breath * 0.003) * strength;

    [p.hairX, p.hairVX] = integrate(p.hairX, p.hairVX, hairTargetX, 110, 8.5);
    [p.hairY, p.hairVY] = integrate(p.hairY, p.hairVY, hairTargetY, 130, 10.0);

    const hatTargetX =
      (wind * 0.025 - params.headZ * 0.0005 - dHeadZ * 0.00004) * strength * sway;
    [p.hatX, p.hatVX] = integrate(p.hatX, p.hatVX, hatTargetX, 95, 7.5);

    const skirtTargetX =
      (wind * 0.022 - params.bodyX * 0.0008 - dHeadX * 0.00002) * strength;
    [p.skirtX, p.skirtVX] = integrate(p.skirtX, p.skirtVX, skirtTargetX, 75, 7.0);
  }

  _renderFaceFeatures(params) {
    const ctx = this.faceCtx;
    const cw = this.faceCanvas.width;
    const ch = this.faceCanvas.height;
    ctx.clearRect(0, 0, cw, ch);

    const [fx0, fy0, fx1, fy1] = this.config.headBBox;
    const fw = Math.max(fx1 - fx0, 0.001);
    const fh = Math.max(fy1 - fy0, 0.001);

    const toFaceX = (nx) => ((nx - fx0) / fw) * cw;
    const toFaceY = (ny) => ((ny - fy0) / fh) * ch;
    const toFaceW = (nw) => (nw / fw) * cw;
    const toFaceH = (nh) => (nh / fh) * ch;
    const drawRectSprite = (img, rect, dx = 0, dy = 0, scaleY = 1, anchorY = 0.5, rot = 0) => {
      if (!img || !rect) return;
      const sx = toFaceX(rect[0]) + dx;
      const sy = toFaceY(rect[1]) + dy;
      const sw = toFaceW(rect[2] - rect[0]);
      const sh = toFaceH(rect[3] - rect[1]);
      const cx = sx + sw * 0.5;
      const cy = sy + sh * anchorY;
      ctx.save();
      ctx.translate(cx, cy);
      if (rot) ctx.rotate(rot);
      ctx.scale(1, scaleY);
      ctx.drawImage(img, -sw * 0.5, -sh * anchorY, sw, sh);
      ctx.restore();
    };

    const lm = this.config.landmarks;
    const sp = this.faceSprites;

    // 1. Soft Cheek Blush (+ Makeup Blush / Glitter)
    const mb = this.appearance.makeupBlush;
    const blushAmt = Math.max(params.blush, mb ? 0.85 : 0);
    if (blushAmt > 0.01) {
      const blushRGB = mb?.cheekColor || "255, 112, 142";
      for (const side of [lm.blushL, lm.blushR]) {
        const bx = toFaceX(side.cx);
        const by = toFaceY(side.cy);
        const rx = toFaceW(side.rx) * 1.25;
        const ry = toFaceH(side.ry) * 1.35;
        const grad = ctx.createRadialGradient(bx, by, 0, bx, by, rx);
        grad.addColorStop(0, `rgba(${blushRGB}, ${0.46 * blushAmt})`);
        grad.addColorStop(1, `rgba(${blushRGB}, 0)`);
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (mb?.glitter) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 248, 195, 0.92)";
        for (const side of [lm.blushL, lm.blushR]) {
          const bx = toFaceX(side.cx);
          const by = toFaceY(side.cy);
          for (const [ox, oy, r] of [[-12, -3, 2.4], [10, 4, 2.0], [2, -7, 1.8]]) {
            ctx.beginPath();
            ctx.arc(bx + ox, by + oy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      if (params.blush > 0.52) {
        const lineAlpha = Math.min(1, (params.blush - 0.52) / 0.45) * 0.5;
        ctx.save();
        ctx.strokeStyle = `rgba(235, 88, 120, ${lineAlpha})`;
        ctx.lineWidth = 2.0;
        ctx.lineCap = "round";
        for (const side of [lm.blushL, lm.blushR]) {
          const bx = toFaceX(side.cx);
          const by = toFaceY(side.cy);
          for (const ox of [-14, 0, 14]) {
            ctx.beginPath();
            ctx.moveTo(bx + ox - 4, by + 6);
            ctx.lineTo(bx + ox + 4, by - 6);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // 2. Eyes (Real painted irises + real hand-drawn eyelashes + real closed arcs)
    const drawEye = (eyeCfg, irisImg, lashImg, closedImg, openAmount) => {
      const gazeLidDrop = Math.max(0, params.eyeGazeY) * 0.14;
      const clampedOpen = Math.max(0.0, Math.min(1.2, openAmount * (1 - gazeLidDrop)));
      if (clampedOpen <= 0.14) {
        const smileSquint = params.mouthForm > 0.55 ? -0.9 : 1.0;
        drawRectSprite(closedImg, eyeCfg.closedRect, 0, 0, smileSquint, 0.5, 0);
        return;
      }

      const cx = toFaceX(eyeCfg.cx);
      const cy = toFaceY(eyeCfg.cy);
      const rx = toFaceW(eyeCfg.rx);
      const ry = toFaceH(eyeCfg.ry);
      const openRy = ry * clampedOpen;
      const clipCy = cy + ry * (1 - clampedOpen) * 0.42;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, clipCy, rx * 0.98, openRy * 1.03, 0, 0, Math.PI * 2);
      ctx.clip();

      // Clean warm-white sclera
      ctx.fillStyle = "#fdf9f7";
      ctx.fillRect(cx - rx - 6, cy - ry - 6, rx * 2 + 12, ry * 2 + 12);

      // Real painted iris at natural scale, shifted smoothly with gaze (including downward!)
      if (irisImg) {
        const iw = toFaceW(eyeCfg.irisRx) * 2.05;
        const ih = toFaceH(eyeCfg.irisRy) * 2.05;
        const maxShiftX = Math.max(rx * 0.28, rx - iw * 0.35);
        const maxShiftY = Math.max(openRy * 0.30, openRy - ih * 0.34);
        const gx = params.eyeGazeX * maxShiftX * 0.85;
        const gy = params.eyeGazeY * maxShiftY * 0.92;
        const ix = cx - iw * 0.5 + gx;
        const iy = cy - ih * 0.5 + gy;
        ctx.drawImage(irisImg, ix, iy, iw, ih);

        // Contact lens / Eye Color tint
        const ec = this.appearance.eyeColor;
        if (ec) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(cx + gx, cy + gy, iw * 0.42, ih * 0.42, 0, 0, Math.PI * 2);
          ctx.clip();
          ctx.globalCompositeOperation = "color";
          ctx.fillStyle = ec.color;
          ctx.globalAlpha = ec.alpha ?? 0.82;
          ctx.fillRect(ix, iy, iw, ih);
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = ec.color;
          ctx.fillRect(ix, iy + ih * 0.35, iw, ih * 0.55);
          ctx.restore();
          // Tiny star catchlight
          ctx.save();
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.beginPath();
          ctx.arc(cx + gx + iw * 0.16, cy + gy + ih * 0.14, Math.max(2.2, iw * 0.055), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Soft upper eyelid shadow
      const shadowGrad = ctx.createLinearGradient(cx, clipCy - openRy, cx, clipCy - openRy * 0.15);
      shadowGrad.addColorStop(0, "rgba(75, 45, 55, 0.22)");
      shadowGrad.addColorStop(1, "rgba(75, 45, 55, 0)");
      ctx.fillStyle = shadowGrad;
      ctx.fillRect(cx - rx, clipCy - openRy, rx * 2, openRy * 0.85);
      ctx.restore();

      // Eyeshadow arc above upper eyelash
      if (mb?.shadowColor) {
        ctx.save();
        ctx.strokeStyle = mb.shadowColor;
        ctx.lineWidth = Math.max(6, ry * 0.22);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.ellipse(cx, clipCy - openRy * 0.12, rx * 0.96, openRy * 0.98, 0, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
      }

      // Real hand-drawn eyelashes & eyelid crease anchored near lower-middle
      const lashScaleY = 0.25 + 0.75 * Math.min(1.12, clampedOpen);
      drawRectSprite(lashImg, eyeCfg.lashRect, 0, ry * (1 - clampedOpen) * 0.18, lashScaleY, 0.72, 0);
    };

    drawEye(lm.eyeL, sp.irisL, sp.lashesL, sp.closedL, params.eyeOpenL);
    drawEye(lm.eyeR, sp.irisR, sp.lashesR, sp.closedR, params.eyeOpenR);

    // 3. Real hand-drawn Eyebrows
    const browDy = -params.browHeight * 14;
    const browTilt = params.browHeight < -0.15 ? -0.14 * (-params.browHeight) : params.browHeight > 0.25 ? 0.08 * params.browHeight : 0;
    drawRectSprite(sp.browL, lm.browL.rect, 0, browDy, 1, 0.5, -browTilt);
    drawRectSprite(sp.browR, lm.browR.rect, 0, browDy, 1, 0.5, browTilt);

    // 4. Mouth (Real painted smile + optional Lipstick tint & gloss)
    const mx = toFaceX(lm.mouth.cx);
    const my = toFaceY(lm.mouth.cy);
    const mw = toFaceW(lm.mouth.w) * 0.48;
    const open = params.mouthOpen;
    const form = params.mouthForm;
    const lip = this.appearance.lipstick;

    if (open < 0.08 && form >= 0.15) {
      if (lip) {
        ctx.save();
        ctx.strokeStyle = lip.color;
        ctx.lineWidth = 7.5;
        ctx.lineCap = "round";
        ctx.globalAlpha = 0.62;
        ctx.beginPath();
        ctx.moveTo(mx - mw * 0.85, my - 1.5);
        ctx.quadraticCurveTo(mx, my + 5.5, mx + mw * 0.85, my - 1.5);
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.ellipse(mx + mw * 0.2, my + 1.5, 3.2, 1.6, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawRectSprite(sp.mouthSmile, lm.mouth.rect, 0, 0, 1, 0.5, 0);
    } else {
      ctx.save();
      ctx.strokeStyle = lip ? lip.outline : "#5a332b";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (open < 0.08) {
        ctx.lineWidth = lip ? 5.4 : 4.6;
        const curve = form * 7.5;
        ctx.beginPath();
        ctx.moveTo(mx - mw, my - curve * 0.3);
        ctx.quadraticCurveTo(mx, my + curve, mx + mw, my - curve * 0.3);
        ctx.stroke();
      } else {
        const mouthW = mw * (form < -0.25 ? 0.55 : 0.95);
        const mouthH = Math.max(9, open * 70);
        ctx.fillStyle = lip ? lip.fill : "#b84a5a";
        ctx.lineWidth = lip ? 5.2 : 4.6;
        ctx.beginPath();
        if (form < -0.25) {
          ctx.ellipse(mx, my + mouthH * 0.22, mouthW, mouthH * 0.62, 0, 0, Math.PI * 2);
        } else {
          ctx.moveTo(mx - mouthW, my - 2);
          ctx.quadraticCurveTo(mx, my + form * 3.5, mx + mouthW, my - 2);
          ctx.quadraticCurveTo(mx, my + mouthH * 1.4, mx - mouthW, my - 2);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();

        if (mouthH > 7) {
          ctx.save();
          ctx.clip();
          ctx.fillStyle = "#f29aa7";
          ctx.beginPath();
          ctx.ellipse(mx, my + mouthH * 0.85, mouthW * 0.72, mouthH * 0.44, 0, 0, Math.PI * 2);
          ctx.fill();
          if (form > 0.2) {
            ctx.fillStyle = "#fff9f8";
            ctx.fillRect(mx - mouthW, my - 4, mouthW * 2, 6);
          }
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Upload updated face features texture
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.faceTexture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.faceCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  _deformLayer(layer, params) {
    const mesh = layer.mesh;
    const { numVerts, restX, restY, defX, defY } = mesh;
    const [pivotX, pivotY] = this.config.headPivot;
    const feetY = this.config.feetY || 0.95;

    const hx = (params.headX / 30) * 0.022;
    const hy = (params.headY / 30) * 0.015;
    const hzRad = (params.headZ * Math.PI) / 180;
    const cosZ = Math.cos(hzRad);
    const sinZ = Math.sin(hzRad);
    const bx = (params.bodyX / 15) * 0.018;
    const breathLift = -params.breath * 0.0045;
    const bowDip = (params.bowBend || 0) * 0.018;
    const jumpOffset = -(params.jumpOffset || 0);
    const squash = params.jumpSquash || 0;
    const aspect = this.config.width / this.config.height;

    const isBody = layer.id === "body_base";
    const isArmL = layer.id === "arm_l";
    const isArmR = layer.id === "arm_r";
    const isLegL = layer.id === "leg_l";
    const isLegR = layer.id === "leg_r";
    const isHair = layer.id === "bangs_hair" || layer.id === "back_hair";
    const isHat = layer.id === "hat_fascinator";

    const left = isArmL || isLegL;
    const sign = left ? 1 : -1;
    const height = this.config.height;
    const [skirtTop, hem] = this.config.skirtBand || [0.41, 0.774];
    const [ax, ay] = left ? this.config.armPivotL : this.config.armPivotR;
    const [hipX, hipY] = left ? this.config.legPivotL : this.config.legPivotR;
    const [ex, ey] = this.config.elbow || (this.melon ? [260, 550] : [301, 576]);
    const elbowX = left ? ex : this.config.width - ex;
    const shoulder = sign * (left ? params.armAngleL || 0 : params.armAngleR || 0) * Math.PI / 180;
    const flex = sign * (left ? params.armBendL || 0 : params.armBendR || 0) * 0.84;
    const leg = (left ? params.legAngleL || 0 : params.legAngleR || 0) * Math.PI / 180;
    const lift = left ? params.legLiftL || 0 : params.legLiftR || 0;
    const torsoAt = y => Math.pow(Math.min(1, Math.max(0, (feetY-y)/(feetY-.25))), 1.35);
    const bob = breathLift + bowDip;
    const drift = (x, weight) => (bx + (x-.5) * params.breath * .003) * weight;
    const shoulderWeight = torsoAt(ay);

    for (let i = 0; i < numVerts; i++) {
      let x = restX[i];
      let y = restY[i];

      if (isBody) {
        const weight = torsoAt(y);
        // A small amount of fabric follows the upper arm near the cuff.
        const side = x < .5 ? 1 : -1;
        const [px, py] = side > 0 ? this.config.armPivotL : this.config.armPivotR;
        const angle = (side > 0 ? params.armAngleL : params.armAngleR) || 0;
        const sleeve = smooth((Math.abs(x-.5) - (this.melon ? .112 : .096)) / .06)
          * smooth((y-py)*height/80 + 1) * smooth(1 - (y-py)*height/75);
        const sway = smooth((y-skirtTop)/(hem-skirtTop));
        x += drift(x, weight) + this.physics.skirtX * sway * .68;
        y += bob * weight + side*(x-px)*aspect * angle * .005 * sleeve;
      } else if (isArmL || isArmR) {
        // Bend at the elbow first, then rotate the chain in pixel space.
        // The weight ramp keeps the upper cap tucked under the moving sleeve.
        const u = x * this.config.width, v = y * height;
        const joint = (v-ey)*.9 - sign*(u-elbowX)*.4;
        const bend = flex * smooth(.5 + joint/100);
        const dx = (u-elbowX)*Math.cos(bend) - (v-ey)*Math.sin(bend) + elbowX - ax*this.config.width;
        const dy = (u-elbowX)*Math.sin(bend) + (v-ey)*Math.cos(bend) + ey - ay*height;
        // Shoulder weight must use the rest pose. A lifted hand can pass
        // above the elbow and must never inherit the shoulder's pin weight.
        const turn = shoulder * smooth((v - ay*height + 24)/48);
        x = ax + (dx*Math.cos(turn)-dy*Math.sin(turn))/this.config.width + drift(ax, shoulderWeight);
        y = ay + (dx*Math.sin(turn)+dy*Math.cos(turn))/height + bob*shoulderWeight;
      } else if (isLegL || isLegR) {
        // Share the skirt's displacement down through the hem. Keep the
        // supporting foot planted while the other foot swings and lifts.
        const lower = smooth((y-hem)/(feetY-hem));
        const swing = smooth((y-hem+.032)/.071);
        const dx = (x-hipX)*aspect, dy = y-Math.max(hipY,hem-.006);
        const slide = drift(x,torsoAt(y)) + this.physics.skirtX*.68*(1-lower);
        x += slide + ((Math.cos(leg)-1)*dx - Math.sin(leg)*dy)*swing/aspect;
        y += bob*torsoAt(y) + ((Math.cos(leg)-1)*dy + Math.sin(leg)*dx)*swing - lift*lower;
      } else {
        // Head-attached layers: rotate around headPivot + 2.5D depth parallax
        const dx = (x - pivotX) * aspect;
        const dy = y - pivotY;
        const rx = dx * cosZ - dy * sinZ;
        const ry = dx * sinZ + dy * cosZ;
        x = pivotX + rx / aspect;
        y = pivotY + ry;

        const depth = layer.depth;
        x += hx * depth + bx * 0.95;
        y += hy * depth + breathLift * 0.9 + bowDip * 0.95;

        const turnScale = 1 - Math.abs(params.headX / 30) * 0.05;
        x = pivotX + (x - pivotX) * turnScale;

        if (isHair) {
          const [bx0, by0, bx1, by1] = layer.bbox;
          const tipWeight = Math.pow(Math.max(0, (restY[i] - by0) / Math.max(by1 - by0, 0.01)), 1.5);
          x += this.physics.hairX * tipWeight;
          y += this.physics.hairY * tipWeight;
        } else if (isHat) {
          const [bx0, by0, bx1, by1] = layer.bbox;
          const centerDist = Math.abs(restY[i] - (by0 + 0.05)) / Math.max(by1 - by0, 0.01);
          const featherWeight = Math.pow(Math.min(1, centerDist * 1.15), 1.3);
          x += this.physics.hatX * featherWeight;
        }
      }

      // Apply full-body jump squash-and-stretch + vertical hop
      if (squash !== 0) {
        x = 0.5 + (x - 0.5) * (1 + squash * 0.04);
        y = feetY - (feetY - y) * (1 - squash * 0.035);
      }
      y += jumpOffset;

      defX[i] = x;
      defY[i] = y;
    }
  }

  render(params) {
    const gl = this.gl;
    const dpr = Math.min(2,window.devicePixelRatio || 1);
    const cw = Math.floor(this.glCanvas.clientWidth * dpr);
    const ch = Math.floor(this.glCanvas.clientHeight * dpr);

    if (this.glCanvas.width !== cw || this.glCanvas.height !== ch) {
      this.glCanvas.width = cw;
      this.glCanvas.height = ch;
      this.overlayCanvas.width = cw;
      this.overlayCanvas.height = ch;
    }

    this._renderFaceFeatures(params);

    // Compute model fit scale & offset in canvas pixels
    const modelAspect = this.config.width / this.config.height;
    const fit = Math.min(ch * (this.fitHeight || .94), cw / (modelAspect * .98));
    const baseH = fit * this.zoom;
    const baseW = baseH * modelAspect;
    const offX = (cw - baseW) * 0.5 + this.panX * dpr;
    const focus = this.focusFace ? (0.5 - (this.config.headBBox[1] + this.config.headBBox[3]) / 2) * baseH - ch*.04 : 0;
    const offY = (ch - baseH) * 0.5 + this.panY * dpr + (this.stageShift || 0) * ch + focus;
    this.lastView = { cw, ch, dpr, baseW, baseH, offX, offY };

    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.uniform2f(this.uResolution, cw, ch);
    gl.uniform2f(this.uScale, baseW, baseH);
    gl.uniform2f(this.uOffset, offX, offY);
    gl.uniform1i(this.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);

    // Draw soft studio floor contact shadow behind the feet
    if (this.shadowMesh && this.shadowTexture) {
      gl.uniform1i(this.uRecolorMode, 0);
      gl.uniform1f(this.uTintStrength, 0.0);
      gl.uniform1f(this.uSparkle, 0.0);
      const feetY = this.config.feetY || 0.95;
      const jumpScale = Math.max(0.55, 1 - (params.jumpOffset || 0) * 5.5);
      const sw = 0.22 * jumpScale;
      const sh = 0.024 * jumpScale;
      const sx0 = 0.5 - sw;
      const sx1 = 0.5 + sw;
      const sy0 = feetY - sh * 0.35;
      const sy1 = feetY + sh * 0.95;
      const sm = this.shadowMesh;
      sm.positions.set([sx0, sy0, sx1, sy0, sx0, sy1, sx1, sy1]);
      gl.bindVertexArray(sm.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, sm.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sm.positions);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTexture);
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    }

    const nowSec = performance.now() * 0.001;
    gl.uniform1f(this.uTime, nowSec);

    for (const layer of this.layers) {
      if (!layer.visible) continue;
      this._deformLayer(layer, params);

      const m = layer.mesh;
      for (let i = 0; i < m.numVerts; i++) {
        m.positions[i * 2] = m.defX[i];
        m.positions[i * 2 + 1] = m.defY[i];
      }

      // Per-layer recolor uniforms (hair & outfit color themes)
      if ((layer.id === "back_hair" || layer.id === "bangs_hair") && this.appearance.hairTint) {
        gl.uniform1i(this.uRecolorMode, 1);
        gl.uniform3fv(this.uTintColor, this.appearance.hairTint);
        gl.uniform1f(this.uTintStrength, this.appearance.hairStrength || 0.85);
        gl.uniform1f(this.uSparkle, 0.0);
      } else if (layer.id === "body_base" && this.appearance.outfitTint) {
        gl.uniform1i(this.uRecolorMode, 2);
        gl.uniform3fv(this.uTintColor, this.appearance.outfitTint);
        gl.uniform1f(this.uTintStrength, this.appearance.outfitStrength || 0.72);
        gl.uniform1f(this.uSparkle, this.appearance.outfitSparkle || 0.0);
      } else {
        gl.uniform1i(this.uRecolorMode, 0);
        gl.uniform1f(this.uTintStrength, 0.0);
        gl.uniform1f(this.uSparkle, 0.0);
      }

      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.positions);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.get(layer.id));
      gl.drawElements(gl.TRIANGLES, m.indices.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);

    // Overlay: Live Deformed Triangle Mesh Wireframe
    const ctx = this.ctx2d;
    ctx.clearRect(0, 0, cw, ch);
    if (this.showMesh) {
      ctx.save();
      ctx.lineWidth = Math.max(1, dpr * 0.75);
      const meshLayers = new Set(["body_base", "leg_l", "leg_r", "arm_l", "arm_r", "face_base", "bangs_hair", "hat_fascinator"]);
      for (const layer of this.layers) {
        if (!layer.visible || !meshLayers.has(layer.id)) continue;
        const m = layer.mesh;
        const isHead = layer.id !== "body_base";
        ctx.strokeStyle = isHead ? "rgba(34, 211, 238, 0.28)" : "rgba(244, 114, 182, 0.24)";
        ctx.beginPath();
        for (let i = 0; i < m.indices.length; i += 3) {
          const a = m.indices[i];
          const b = m.indices[i + 1];
          const c = m.indices[i + 2];
          const ax = m.defX[a] * baseW + offX;
          const ay = m.defY[a] * baseH + offY;
          const bx = m.defX[b] * baseW + offX;
          const by = m.defY[b] * baseH + offY;
          const cx = m.defX[c] * baseW + offX;
          const cy = m.defY[c] * baseH + offY;
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.lineTo(cx, cy);
          ctx.closePath();
        }
        ctx.stroke();
      }

      // Draw head pivot marker
      const [px, py] = this.config.headPivot;
      const sx = px * baseW + offX;
      const sy = py * baseH + offY;
      ctx.fillStyle = "#22d3ee";
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  getAnchorTransform(params) {
    const { baseW, baseH, offX, offY } = this.lastView;
    const [pivotX, pivotY] = this.config.headPivot;
    const [fx0, fy0, fx1, fy1] = this.config.headBBox;
    const feetY = this.config.feetY || 0.95;
    const aspect = this.config.width / this.config.height;

    const hx = (params.headX / 30) * 0.022;
    const hy = (params.headY / 30) * 0.015;
    const hzRad = (params.headZ * Math.PI) / 180;
    const cosZ = Math.cos(hzRad);
    const sinZ = Math.sin(hzRad);
    const bx = (params.bodyX / 15) * 0.018;
    const breathLift = -params.breath * 0.0045;
    const bowDip = (params.bowBend || 0) * 0.018;
    const jumpOffset = -(params.jumpOffset || 0);
    const squash = params.jumpSquash || 0;

    const mapHeadPoint = (nx, ny, depth = 0.55) => {
      const dx = (nx - pivotX) * aspect;
      const dy = ny - pivotY;
      let x = pivotX + (dx * cosZ - dy * sinZ) / aspect;
      let y = pivotY + (dx * sinZ + dy * cosZ);
      x += hx * depth + bx * 0.95;
      y += hy * depth + breathLift * 0.9 + bowDip * 0.95;
      const turnScale = 1 - Math.abs(params.headX / 30) * 0.05;
      x = pivotX + (x - pivotX) * turnScale;
      if (squash !== 0) {
        x = 0.5 + (x - 0.5) * (1 + squash * 0.04);
        y = feetY - (feetY - y) * (1 - squash * 0.035);
      }
      y += jumpOffset;
      return { x: x * baseW + offX, y: y * baseH + offY };
    };

    const mapBodyPoint = (nx, ny) => {
      const groundWeight = Math.max(0, Math.min(1, (feetY - ny) / Math.max(feetY - 0.25, 0.1)));
      const torsoWeight = Math.pow(groundWeight, 1.35);
      let x = nx + bx * torsoWeight;
      let y = ny + breathLift * torsoWeight + bowDip * torsoWeight;
      if (squash !== 0) {
        x = 0.5 + (x - 0.5) * (1 + squash * 0.04);
        y = feetY - (feetY - y) * (1 - squash * 0.035);
      }
      y += jumpOffset;
      return { x: x * baseW + offX, y: y * baseH + offY };
    };

    const lm = this.config.landmarks;
    const headCx = (fx0 + fx1) * 0.5;
    const headCy = (fy0 + fy1) * 0.5;

    return {
      headCenter: mapHeadPoint(headCx, headCy, 0.5),
      headTop: mapHeadPoint(headCx, fy0, 0.55),
      headWidth: (fx1 - fx0) * baseW,
      headHeight: (fy1 - fy0) * baseH,
      headAngleRad: hzRad,
      eyeL: mapHeadPoint(lm.eyeL.cx, lm.eyeL.cy, 0.45),
      eyeR: mapHeadPoint(lm.eyeR.cx, lm.eyeR.cy, 0.45),
      blushL: mapHeadPoint(lm.blushL.cx, lm.blushL.cy, 0.42),
      blushR: mapHeadPoint(lm.blushR.cx, lm.blushR.cy, 0.42),
      backCenter: mapBodyPoint(0.5, (this.config.armPivotL?.[1] || 0.36) + 0.04),
      torsoWidth: baseW * 0.28,
      feetCenter: { x: 0.5 * baseW + offX, y: feetY * baseH + offY },
      modelWidth: baseW,
      modelHeight: baseH,
      jumpOffsetPx: -jumpOffset * baseH,
    };
  }
}

import { loadRig } from "./resources.js";
import { RigEngine } from "./rig-engine.js";

const SLIDER_SCHEMA = [
  {
    group: "Head & Body",
    items: [
      { key: "headX", label: "Head Angle X", min: -30, max: 30, step: 0.1, def: 0 },
      { key: "headY", label: "Head Angle Y", min: -30, max: 30, step: 0.1, def: 0 },
      { key: "headZ", label: "Head Angle Z", min: -30, max: 30, step: 0.1, def: 0 },
      { key: "bodyX", label: "Body Angle X", min: -15, max: 15, step: 0.1, def: 0 },
      { key: "breath", label: "Breath", min: 0, max: 1, step: 0.01, def: 0.5 },
    ],
  },
  {
    group: "Eyes & Face",
    items: [
      { key: "eyeOpenL", label: "Eye Open L", min: 0, max: 1.2, step: 0.01, def: 1 },
      { key: "eyeOpenR", label: "Eye Open R", min: 0, max: 1.2, step: 0.01, def: 1 },
      { key: "eyeGazeX", label: "Eye Gaze X", min: -1, max: 1, step: 0.01, def: 0 },
      { key: "eyeGazeY", label: "Eye Gaze Y", min: -1, max: 1, step: 0.01, def: 0 },
      { key: "mouthOpen", label: "Mouth Open", min: 0, max: 1, step: 0.01, def: 0 },
      { key: "mouthForm", label: "Mouth Form", min: -1, max: 1, step: 0.01, def: 0.5 },
      { key: "browHeight", label: "Brow Height", min: -1, max: 1, step: 0.01, def: 0 },
      { key: "blush", label: "Blush", min: 0, max: 1, step: 0.01, def: 0.15 },
    ],
  },
  {
    group: "Arms & Legs",
    items: [
      { key: "armAngleL", label: "Left Arm", min: -15, max: 45, step: 0.5, def: 0 },
      { key: "armAngleR", label: "Right Arm", min: -15, max: 45, step: 0.5, def: 0 },
      { key: "armBend", label: "Arm Wave Bend", min: -1, max: 1, step: 0.01, def: 0 },
      { key: "walkStride", label: "Walk Stride", min: -1, max: 1, step: 0.01, def: 0 },
    ],
  },
  {
    group: "Physics",
    items: [
      { key: "physicsStrength", label: "Physics Strength", min: 0, max: 2, step: 0.01, def: 1 },
      { key: "windForce", label: "Wind Force", min: -1, max: 1, step: 0.01, def: 0 },
      { key: "hairSway", label: "Hair Sway", min: 0, max: 2, step: 0.01, def: 1 },
    ],
  },
];

const EXPRESSIONS = {
  normal: { eyeOpenL: 1, eyeOpenR: 1, mouthOpen: 0, mouthForm: 0.5, browHeight: 0, blush: 0.15 },
  pout: { eyeOpenL: 0.78, eyeOpenR: 0.78, mouthOpen: 0, mouthForm: -0.75, browHeight: -0.55, blush: 0.55 },
  blush: { eyeOpenL: 0.92, eyeOpenR: 0.92, mouthOpen: 0.12, mouthForm: 0.7, browHeight: 0.25, blush: 1.0 },
  wink: { eyeOpenL: 1.0, eyeOpenR: 0.0, mouthOpen: 0.18, mouthForm: 0.85, browHeight: 0.2, blush: 0.45 },
  surprised: { eyeOpenL: 1.18, eyeOpenR: 1.18, mouthOpen: 0.82, mouthForm: -0.5, browHeight: 0.85, blush: 0.2 },
  closed: { eyeOpenL: 0.0, eyeOpenR: 0.0, mouthOpen: 0, mouthForm: 0.65, browHeight: 0.15, blush: 0.35 },
  happy: { eyeOpenL: 0.0, eyeOpenR: 0.0, mouthOpen: 0.65, mouthForm: 1.0, browHeight: 0.4, blush: 0.65 },
};

const CHARACTERS = {
  kuromi: "assets/kuromi/parts/rig_config.json",
  floral: "assets/parts/rig_config.json",
};

async function main() {
  const config = await loadRig(CHARACTERS.kuromi);

  const glCanvas = document.getElementById("gl-canvas");
  const overlayCanvas = document.getElementById("overlay-canvas");
  const engine = new RigEngine(glCanvas, overlayCanvas, config);
  await engine.loadAssets();
  engine.fitHeight = .855;
  engine.stageShift = -.036;

  document.getElementById("loading-overlay").classList.add("hidden");

  // Live parameters & target parameters for smooth interpolation
  const params = {};
  const targetParams = {};
  const sliderEls = new Map();

  for (const grp of SLIDER_SCHEMA) {
    for (const item of grp.items) {
      params[item.key] = item.def;
      targetParams[item.key] = item.def;
    }
  }

  // Build Right Panel Sliders
  const slidersContainer = document.getElementById("sliders-container");
  for (const grp of SLIDER_SCHEMA) {
    const grpEl = document.createElement("div");
    grpEl.className = "slider-group";
    grpEl.innerHTML = `<div class="slider-group-title">${grp.group}</div>`;

    for (const item of grp.items) {
      const row = document.createElement("div");
      row.className = "slider-item";
      const valSpan = document.createElement("span");
      valSpan.className = "slider-val";
      valSpan.textContent = item.def.toFixed(item.step < 0.1 ? 2 : 1);

      const labelRow = document.createElement("div");
      labelRow.className = "slider-label-row";
      labelRow.innerHTML = `<span>${item.label}</span>`;
      labelRow.appendChild(valSpan);

      const input = document.createElement("input");
      input.type = "range";
      input.min = item.min;
      input.max = item.max;
      input.step = item.step;
      input.value = item.def;

      input.addEventListener("input", () => {
        const v = parseFloat(input.value);
        targetParams[item.key] = v;
        params[item.key] = v;
        valSpan.textContent = v.toFixed(item.step < 0.1 ? 2 : 1);
      });

      row.addEventListener("dblclick", () => {
        targetParams[item.key] = item.def;
        params[item.key] = item.def;
        input.value = item.def;
        valSpan.textContent = item.def.toFixed(item.step < 0.1 ? 2 : 1);
      });

      row.appendChild(labelRow);
      row.appendChild(input);
      grpEl.appendChild(row);
      sliderEls.set(item.key, { input, valSpan, step: item.step });
    }
    slidersContainer.appendChild(grpEl);
  }

  // Build Layers List
  const layersList = document.getElementById("layers-list");
  const renderLayersList = () => {
    layersList.innerHTML = "";
    for (const layer of engine.layers) {
      const label = document.createElement("label");
      label.className = "layer-row";
      label.innerHTML = `<span>${layer.label}</span>`;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = true;
      cb.addEventListener("change", () => {
        layer.visible = cb.checked;
      });
      label.appendChild(cb);
      layersList.appendChild(label);
    }
  };
  renderLayersList();

  // Character Switcher
  const loadingOverlay = document.getElementById("loading-overlay");
  document.querySelectorAll(".char-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const charKey = btn.dataset.char;
      if (!CHARACTERS[charKey] || btn.classList.contains("active")) return;
      document.querySelectorAll(".char-btn").forEach(b=>b.disabled=true);
      document.querySelectorAll(".char-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      loadingOverlay.classList.remove("hidden");
      try {
        const nextCfg = await loadRig(CHARACTERS[charKey]);
        await engine.switchConfig(nextCfg);
        renderLayersList();
        engine.panX = 0;
        engine.panY = 0;
        setZoom(1.0);
      } finally {
        document.querySelectorAll(".char-btn").forEach(b=>b.disabled=false);
        loadingOverlay.classList.add("hidden");
      }
    });
  });

  // Top Bar Controls
  let mouseTracking = true;
  let autoBlink = true;
  let activeMotion = null;
  let motionTime = 0;
  const joints = {};
  let pointerX = 0;
  let pointerY = 0;

  const btnMesh = document.getElementById("btn-show-mesh");
  btnMesh.addEventListener("click", () => {
    engine.showMesh = !engine.showMesh;
    btnMesh.classList.toggle("active", engine.showMesh);
    btnMesh.setAttribute("aria-pressed", String(engine.showMesh));
  });

  const btnTrack = document.getElementById("btn-mouse-track");
  btnTrack.addEventListener("click", () => {
    mouseTracking = !mouseTracking;
    btnTrack.classList.toggle("active", mouseTracking);
    btnTrack.setAttribute("aria-pressed", String(mouseTracking));
    if (!mouseTracking) {
      targetParams.headX = 0;
      targetParams.headY = 0;
      targetParams.eyeGazeX = 0;
      targetParams.eyeGazeY = 0;
    }
  });

  const btnBlink = document.getElementById("btn-auto-blink");
  btnBlink.addEventListener("click", () => {
    autoBlink = !autoBlink;
    btnBlink.classList.toggle("active", autoBlink);
    btnBlink.setAttribute("aria-pressed", String(autoBlink));
  });

  document.getElementById("btn-reset-pose").addEventListener("click", () => {
    activeMotion = null;
    document.querySelectorAll(".motion-btn").forEach((b) => b.classList.remove("active"));
    for (const grp of SLIDER_SCHEMA) {
      for (const item of grp.items) {
        targetParams[item.key] = item.def;
      }
    }
    document.querySelectorAll("[data-expr]").forEach((b) => b.classList.remove("active"));
    document.querySelector('[data-expr="normal"]').classList.add("active");
  });

  document.getElementById("btn-snapshot").addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = `live2d-rig-snapshot-${Date.now()}.png`;
    link.href = glCanvas.toDataURL("image/png");
    link.click();
  });

  // Expression Presets
  document.querySelectorAll("[data-expr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-expr]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const preset = EXPRESSIONS[btn.dataset.expr];
      if (preset) {
        Object.assign(targetParams, preset);
      }
    });
  });

  // Motion Presets
  const resetPoseTargets = () => {
    for (const grp of SLIDER_SCHEMA) {
      for (const item of grp.items) {
        targetParams[item.key] = item.def;
      }
    }
  };

  document.querySelectorAll(".motion-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.motion;
      if (activeMotion === m) {
        activeMotion = null;
        btn.classList.remove("active");
        resetPoseTargets();
      } else {
        resetPoseTargets();
        activeMotion = m;
        motionTime = 0;
        document.querySelectorAll(".motion-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
      }
    });
  });

  // Viewport Interaction: Pointer tracking + Pan/Zoom + Background Switcher
  const viewport = document.getElementById("viewport");
  let dragging = false;
  let dragLastX = 0;
  let dragLastY = 0;

  window.addEventListener("pointermove", (e) => {
    const rect = viewport.getBoundingClientRect();
    const insideViewport =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (insideViewport || dragging) {
      pointerX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      pointerY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    }
    if (dragging) {
      engine.panX += e.clientX - dragLastX;
      engine.panY += e.clientY - dragLastY;
      dragLastX = e.clientX;
      dragLastY = e.clientY;
    }
  });

  viewport.addEventListener("pointerdown", (e) => {
    dragging = true;
    dragLastX = e.clientX;
    dragLastY = e.clientY;
  });
  window.addEventListener("pointerup", () => {
    dragging = false;
  });

  const zoomReadout = document.getElementById("zoom-readout");
  const setZoom = (z) => {
    engine.zoom = Math.max(0.5, Math.min(2.6, z));
    zoomReadout.textContent = `${Math.round(engine.zoom * 100)}%`;
  };
  viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    setZoom(engine.zoom * (e.deltaY < 0 ? 1.08 : 0.92));
  }, { passive: false });
  document.getElementById("btn-zoom-in").addEventListener("click", () => setZoom(engine.zoom * 1.15));
  document.getElementById("btn-zoom-out").addEventListener("click", () => setZoom(engine.zoom * 0.85));
  document.getElementById("btn-zoom-reset").addEventListener("click", () => {
    engine.panX = 0;
    engine.panY = 0;
    setZoom(1.0);
  });
  document.getElementById("btn-zoom-face").addEventListener("click", () => {
    const prevZoom = engine.zoom;
    setZoom(2.15);
    engine.panX = 0;
    const [, fy0, , fy1] = engine.config.headBBox || [0.39, 0.10, 0.61, 0.26];
    const headCy = (fy0 + fy1) * 0.5;
    engine.panY = engine.lastView.baseH * 2.15 / prevZoom / engine.lastView.dpr * (0.5 - headCy);
  });

  document.querySelectorAll(".bg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".bg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      viewport.className = `viewport bg-${btn.dataset.bg}`;
    });
  });

  // Main Animation Loop
  let lastTs = performance.now();
  let blinkTimer = 2.8;
  let blinkPhase = -1;
  let fpsFrames = 0;
  let fpsTimer = 0;
  const fpsBadge = document.getElementById("fps-badge");

  function frame(now) {
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    const t = now / 1000;

    // FPS counter
    fpsFrames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      fpsBadge.textContent = `${Math.round(fpsFrames / fpsTimer)} FPS`;
      fpsFrames = 0;
      fpsTimer = 0;
    }

    // Idle breathing
    targetParams.breath = 0.5 + 0.5 * Math.sin(t * 2.1);

    // Mouse tracking
    if (mouseTracking && !dragging) {
      targetParams.headX = pointerX * 18;
      targetParams.headY = pointerY * 14;
      targetParams.headZ = pointerX * -6;
      targetParams.bodyX = pointerX * 5;
      targetParams.eyeGazeX = pointerX * 0.85;
      targetParams.eyeGazeY = pointerY * 0.75;
    }

    // Procedural Motions
    let jumpOffset = 0;
    let jumpSquash = 0;
    let bowBend = 0;
    let armBendL = targetParams.armBend;
    let armBendR = targetParams.armBend;
    let legAngleL = Math.max(0,targetParams.walkStride) * 11;
    let legAngleR = Math.min(0,targetParams.walkStride) * 11;
    let legLiftL = Math.max(0, targetParams.walkStride) * 0.012;
    let legLiftR = Math.max(0, -targetParams.walkStride) * 0.012;

    if (activeMotion) {
      motionTime += dt;
      if (activeMotion === "wave") {
        const s = Math.sin(motionTime * 3.2);
        targetParams.headZ = 10 * s;
        targetParams.headY = -4 + s * 4;
        targetParams.bodyX = 4 * s;
        targetParams.armAngleL = 4 + Math.sin(motionTime * 4.5) * 4;
        targetParams.armAngleR = (engine.melon ? 32 : 41) + Math.sin(motionTime * 4.5 + 0.6) * 5;
        armBendR = (engine.melon ? 1.32 : 1.46) + Math.sin(motionTime * 8.5) * .4;
        targetParams.mouthOpen = 0.25;
        targetParams.mouthForm = 0.92;
        targetParams.blush = 0.45;
      } else if (activeMotion === "cheer") {
        const s = Math.sin(motionTime * 5.8);
        const hop = Math.max(0, s);
        jumpOffset = hop * 0.048;
        jumpSquash = s < 0 ? -s * 0.5 : -hop * 0.32;
        targetParams.armAngleL = 10 + hop * 20;
        targetParams.armAngleR = 10 + hop * 20;
        armBendL = hop * .62;
        armBendR = hop * .62;
        targetParams.headY = -hop * 10;
        targetParams.headZ = Math.sin(motionTime * 2.9) * 7;
        targetParams.eyeOpenL = 0;
        targetParams.eyeOpenR = 0;
        targetParams.mouthOpen = 0.65;
        targetParams.mouthForm = 1.0;
        targetParams.blush = 0.7;
      } else if (activeMotion === "dance") {
        const s = Math.sin(motionTime * 3.8);
        const c = Math.cos(motionTime * 3.8);
        targetParams.bodyX = s * 10;
        jumpSquash = Math.abs(c)*.23;
        targetParams.armAngleL = 12 + s * 14;
        targetParams.armAngleR = 12 - s * 14;
        armBendL = c * 0.3;
        armBendR = -c * 0.3;
        legAngleL = Math.max(0,s)*10;
        legAngleR = Math.min(0,s)*10;
        legLiftL = Math.max(0, s) * 0.015;
        legLiftR = Math.max(0, -s) * 0.015;
        targetParams.headZ = -s * 11;
        targetParams.headY = -Math.abs(s) * 6;
        targetParams.mouthOpen = 0.35;
        targetParams.mouthForm = 0.95;
        targetParams.blush = 0.5;
      } else if (activeMotion === "walk") {
        const s = Math.sin(motionTime * 5.2);
        legAngleL = Math.max(0,s)*11;
        legAngleR = Math.min(0,s)*11;
        legLiftL = Math.max(0, s) * 0.016;
        legLiftR = Math.max(0, -s) * 0.016;
        targetParams.armAngleL = 8 - s * 15;
        targetParams.armAngleR = 8 + s * 15;
        targetParams.bodyX = s * 3;
        jumpSquash = .2*Math.abs(s);
        targetParams.headY = Math.abs(s) * -4;
      } else if (activeMotion === "bow") {
        const p = 0.5 + 0.5 * Math.sin(motionTime * 2.4 - Math.PI * 0.5);
        bowBend = p * 1.1;
        targetParams.headY = 18 * p;
        targetParams.armAngleL = 22 * p;
        targetParams.armAngleR = 22 * p;
        targetParams.eyeOpenL = 1 - p * 0.95;
        targetParams.eyeOpenR = 1 - p * 0.95;
        targetParams.mouthForm = 0.8;
        targetParams.blush = 0.4;
      } else if (activeMotion === "shy") {
        const s = Math.sin(motionTime * 2.2);
        targetParams.armAngleL = -12;
        targetParams.armAngleR = -12;
        targetParams.headZ = -11 + s * 2.5;
        targetParams.headY = 6;
        targetParams.bodyX = s * 5;
        targetParams.eyeGazeX = s * 0.65;
        targetParams.browHeight = 0.25;
        targetParams.blush = 0.95;
      } else if (activeMotion === "look") {
        const s = Math.sin(motionTime * 1.9);
        targetParams.headX = s * 24;
        targetParams.eyeGazeX = s * 0.9;
        targetParams.headZ = -s * 6;
        targetParams.bodyX = s * 5;
      } else if (activeMotion === "nod") {
        targetParams.headY = Math.sin(motionTime * 6.0) * 18;
      } else if (activeMotion === "tilt") {
        targetParams.headZ = Math.sin(motionTime * 2.5) * 18;
      } else if (activeMotion === "talk") {
        targetParams.mouthOpen = 0.42 + 0.38 * Math.sin(motionTime * 14) * Math.cos(motionTime * 5.7);
      } else if (activeMotion === "wind") {
        targetParams.windForce = 0.75 + 0.25 * Math.sin(motionTime * 4.2);
      } else if (activeMotion === "jump") {
        const s = Math.sin(motionTime * 4.8);
        const hop = Math.max(0, s);
        jumpOffset = hop * 0.055;
        jumpSquash = s < 0 ? -s * 0.65 : -hop * 0.35;
        targetParams.armAngleL = 8 + hop * 22;
        targetParams.armAngleR = 8 + hop * 22;
        targetParams.headY = -hop * 12;
        targetParams.breath = hop;
      }
    }

    // Auto Blink
    let blinkMult = 1.0;
    if (autoBlink) {
      blinkTimer -= dt;
      if (blinkTimer <= 0 && blinkPhase < 0) {
        blinkPhase = 0;
      }
      if (blinkPhase >= 0) {
        blinkPhase += dt / 0.16;
        if (blinkPhase >= 1) {
          blinkPhase = -1;
          blinkTimer = 2.4 + Math.random() * 2.8;
        } else {
          blinkMult = Math.abs(1 - blinkPhase * 2);
        }
      }
    }

    // Smooth parameter interpolation + sync UI sliders
    const lerp = 1 - Math.exp(-12 * dt);
    for (const key of Object.keys(params)) {
      params[key] += (targetParams[key] - params[key]) * lerp;
      const el = sliderEls.get(key);
      if (el && document.activeElement !== el.input) {
        el.input.value = params[key];
        el.valSpan.textContent = params[key].toFixed(el.step < 0.1 ? 2 : 1);
      }
    }

    const renderParams = {
      ...params,
      eyeOpenL: params.eyeOpenL * blinkMult,
      eyeOpenR: params.eyeOpenR * blinkMult,
      jumpOffset,
      jumpSquash,
      bowBend,
      armBendL,
      armBendR,
      legAngleL,
      legAngleR,
      legLiftL,
      legLiftR,
    };

    for (const key of ["armBendL","armBendR","legAngleL","legAngleR","legLiftL","legLiftR","jumpOffset","jumpSquash","bowBend"]) {
      const prev = joints[key] || 0;
      renderParams[key] = joints[key] = prev + (renderParams[key] - prev) * lerp;
    }
    engine.stepPhysics(dt, renderParams);
    engine.render(renderParams);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
  const el = document.getElementById("loading-overlay");
  el.innerHTML = `<p style="color:#f87171;">Error: ${err.message}</p>`;
});

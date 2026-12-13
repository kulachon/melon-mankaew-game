import { setupBank, pointsForQuestion } from "./question-bank.js";
import { imageURL, loadRig } from "./resources.js";
import { RigEngine } from "./rig-engine.js";
import { soundFX } from "./sound-fx.js";
import {
  WARDROBE_ITEMS,
  CATEGORY_TABS,
  renderScene,
  renderBackAccessories,
  renderFrontAccessories,
} from "./game-accessories.js";

const CHARACTERS = {
  kuromi: "assets/kuromi/parts/rig_config.json",
  floral: "assets/parts/rig_config.json",
};

const SAVE_KEY = "math_dressup_save_v1";

const DEFAULT_EQUIP = {
  outfit: "outfit_default",
  outfitColor: "ocol_default",
  hair: "hair_default",
  eye: "eye_default",
  blush: "blush_default",
  lip: "lip_default",
  head: "head_none",
  face: "face_none",
  wings: "wings_none",
  prop: "prop_none",
  bg: "bedroom",
};

const DEFAULT_SAVE = {
  stars: 30,
  unlocked: [
    "outfit_default", "ocol_default", "hair_default",
    "eye_default", "blush_default", "lip_default",
    "head_none", "face_none", "wings_none", "prop_none", "bedroom",
  ],
  equipped: {
    kuromi: { ...DEFAULT_EQUIP },
    floral: { ...DEFAULT_EQUIP },
  },
  activeChar: "kuromi",
};

const EXPRESSIONS = {
  normal: { eyeOpenL: 1, eyeOpenR: 1, mouthOpen: 0, mouthForm: 0.5, browHeight: 0, blush: 0.15 },
  happy: { eyeOpenL: 0, eyeOpenR: 0, mouthOpen: 0.65, mouthForm: 1.0, browHeight: 0.35, blush: 0.65 },
  wink: { eyeOpenL: 1.0, eyeOpenR: 0, mouthOpen: 0.2, mouthForm: 0.85, browHeight: 0.2, blush: 0.45 },
  blush: { eyeOpenL: 0.92, eyeOpenR: 0.92, mouthOpen: 0.1, mouthForm: 0.7, browHeight: 0.2, blush: 1.0 },
  pout: { eyeOpenL: 0.78, eyeOpenR: 0.78, mouthOpen: 0, mouthForm: -0.75, browHeight: -0.55, blush: 0.55 },
  surprised: { eyeOpenL: 1.15, eyeOpenR: 1.15, mouthOpen: 0.8, mouthForm: -0.5, browHeight: 0.8, blush: 0.25 },
};

const PRAISE_LINES = [
  "เก่งมากเลยค่า! 🎉",
  "สุดยอดไปเลย! ⭐",
  "ว้าว ตอบถูกเป๊ะเลย! 💖",
  "เก่งจังเลย สะสมดาวเพิ่มแล้ว! ✨",
  "ปรบมือให้เลยค่า! 👏",
];

const ENCOURAGE_LINES = [
  "ไม่เป็นไรน้า ลองคิดใหม่อีกที! 💪",
  "เกือบถูกแล้ว สู้ๆ ค่า! 🌟",
  "ค่อยๆ คิดนะ หนูทำได้แน่นอน! 💕",
];

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Grade 3-4 Math Question Generator
export function generateQuestion(topic, level) {
  const actualTopic = topic === "mix" ? pick(["add", "sub", "mul", "div"]) : topic;
  let prompt = "";
  let answer = 0;
  let isWord = false;

  if (level === 3 && Math.random() < 0.35) {
    // Fun Thai Grade 3-4 word problems
    isWord = true;
    const name = pick(["น้องเมล่อน", "น้องมันแกว", "เมล่อน", "มันแกว"]);
    if (actualTopic === "add") {
      const a = randInt(35, 180);
      const b = randInt(25, 140);
      answer = a + b;
      prompt = `${name}มีสติกเกอร์ ${a} ดวง เพื่อนให้อีก ${b} ดวง รวมมีทั้งหมดกี่ดวง?`;
    } else if (actualTopic === "sub") {
      const a = randInt(85, 250);
      const b = randInt(18, a - 15);
      answer = a - b;
      prompt = `${name}มีลูกอม ${a} เม็ด แบ่งให้เพื่อน ${b} เม็ด เหลือกี่เม็ด?`;
    } else if (actualTopic === "mul") {
      const a = randInt(4, 12);
      const b = randInt(3, 9);
      answer = a * b;
      prompt = `${name}จัดดอกไม้ ${a} แจกัน แจกันละ ${b} ดอก มีดอกไม้ทั้งหมดกี่ดอก?`;
    } else {
      const b = randInt(3, 9);
      const ans = randInt(4, 15);
      const a = b * ans;
      answer = ans;
      prompt = `มีคุกกี้ ${a} ชิ้น แบ่งใส่กล่อง ${b} กล่องเท่าๆ กัน ได้กล่องละกี่ชิ้น?`;
    }
  } else {
    if (actualTopic === "add") {
      const [lo, hi] = level === 1 ? [12, 55] : level === 2 ? [35, 280] : [120, 580];
      const a = randInt(lo, hi);
      const b = randInt(lo, hi);
      answer = a + b;
      prompt = `${a} + ${b} = ?`;
    } else if (actualTopic === "sub") {
      const [lo, hi] = level === 1 ? [25, 95] : level === 2 ? [80, 380] : [200, 920];
      const a = randInt(lo, hi);
      const b = randInt(Math.max(8, Math.floor(lo * 0.4)), a - 5);
      answer = a - b;
      prompt = `${a} − ${b} = ?`;
    } else if (actualTopic === "mul") {
      if (level === 1) {
        const a = randInt(2, 9);
        const b = randInt(2, 9);
        answer = a * b;
        prompt = `${a} × ${b} = ?`;
      } else if (level === 2) {
        const a = randInt(3, 12);
        const b = randInt(4, 12);
        answer = a * b;
        prompt = `${a} × ${b} = ?`;
      } else {
        const a = randInt(12, 34);
        const b = randInt(3, 9);
        answer = a * b;
        prompt = `${a} × ${b} = ?`;
      }
    } else {
      const b = level === 1 ? randInt(2, 9) : randInt(3, 12);
      const ans = level === 1 ? randInt(2, 9) : level === 2 ? randInt(3, 12) : randInt(6, 18);
      const a = b * ans;
      answer = ans;
      prompt = `${a} ÷ ${b} = ?`;
    }
  }

  // Generate 3 unique plausible distractors
  const set = new Set([answer]);
  const deltas = [-10, 10, -2, 2, -1, 1, -3, 3, -5, 5, -20, 20];
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard++;
    const cand = answer + pick(deltas);
    if (cand > 0 && !set.has(cand)) set.add(cand);
  }
  for (let delta = 1; set.size < 4; delta++) set.add(answer + delta);

  const choices = Array.from(set).sort(() => Math.random() - 0.5);
  return { prompt, answer, choices, isWord };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    const unlockedSet = new Set([...DEFAULT_SAVE.unlocked, ...(parsed.unlocked || [])]);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      unlocked: Array.from(unlockedSet),
      equipped: {
        kuromi: { ...DEFAULT_EQUIP, ...(parsed.equipped?.kuromi || {}) },
        floral: { ...DEFAULT_EQUIP, ...(parsed.equipped?.floral || {}) },
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

const starIcon = '<svg class="star" aria-hidden="true"><use href="#star"/></svg>';

async function drawPortrait(button) {
  const cfg = await loadRig(CHARACTERS[button.dataset.char]);
  const canvas = button.querySelector("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const bp = cfg.basePath || "assets/parts";
  const names = ["back_hair","face_base","eye_iris_l","eye_iris_r","eye_lashes_l","eye_lashes_r","mouth_smile","bangs_hair"];
  if (!cfg.basePath) names.push("glasses");
  const pics = await Promise.all(names.map(async n => {
    const pic = new Image();
    pic.src = imageURL(bp + "/" + n + ".png");
    await pic.decode();
    return pic;
  }));
  const lm = cfg.landmarks;
  const iris = e => [e.cx-e.irisRx,e.cy-e.irisRy,e.cx+e.irisRx,e.cy+e.irisRy];
  const rects = [null,null,iris(lm.eyeL),iris(lm.eyeR),lm.eyeL.lashRect,lm.eyeR.lashRect,lm.mouth.rect];
  const size = cfg.basePath ? 269 : 274;
  ctx.scale(96/size,96/size);
  ctx.translate(-432+size/2,cfg.basePath?-73:-91);
  pics.forEach((pic,i)=>{
    const [l,t,r,b] = rects[i] || [0,0,1,1];
    ctx.drawImage(pic,l*cfg.width,t*cfg.height,(r-l)*cfg.width,(b-t)*cfg.height);
  });
}

async function main() {
  const save = loadSave();
  document.querySelectorAll(".char-pill").forEach(drawPortrait);
  const persist = () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }
    catch { document.querySelector(".star-pill").title = "เบราว์เซอร์ปิดการบันทึก ดาวจะอยู่จนกว่าจะปิดหน้านี้"; }
  };

  const bgCanvas = document.getElementById("bg-canvas");
  const backAccCanvas = document.getElementById("back-acc-canvas");
  const glCanvas = document.getElementById("gl-canvas");
  const frontAccCanvas = document.getElementById("front-acc-canvas");
  const bgCtx = bgCanvas.getContext("2d");
  const backCtx = backAccCanvas.getContext("2d");
  const frontCtx = frontAccCanvas.getContext("2d");
  const stageEl = document.getElementById("stage");

  const initCfg = await loadRig(CHARACTERS[save.activeChar]);
  const engine = new RigEngine(glCanvas, document.createElement("canvas"), initCfg);
  await engine.loadAssets();
  const framed = () => {
    const height = stageEl.clientHeight;
    const mobile = getComputedStyle(stageEl.querySelector(".stage-tools")).flexDirection === "column";
    const padding = mobile ? 0 : 60;
    engine.fitHeight = Math.min(.93, (height-padding)/height * .95);
    engine.stageShift = padding/height*.5;
  };

  const findItem = (id) => WARDROBE_ITEMS.find((it) => it.id === id);
  const applyAppearance = async () => {
    const eq = save.equipped[save.activeChar];
    const outfitIt = findItem(eq.outfit);
    const ocolIt = findItem(eq.outfitColor);
    const hairIt = findItem(eq.hair);
    const eyeIt = findItem(eq.eye);
    const blushIt = findItem(eq.blush);
    const lipIt = findItem(eq.lip);

    engine.appearance = {
      hairTint: hairIt?.tint || null,
      hairStrength: hairIt?.strength || 0,
      outfitTint: ocolIt?.tint || null,
      outfitStrength: ocolIt?.strength || 0,
      outfitSparkle: ocolIt?.sparkle || 0,
      eyeColor: eyeIt?.eyeColor || null,
      makeupBlush: blushIt?.makeupBlush || null,
      lipstick: lipIt?.lipstick || null,
    };

    const bp = engine.config.basePath || "assets/parts";
    const outfitUrl = outfitIt?.fileSuffix ? `${bp}/${outfitIt.fileSuffix}` : null;
    await engine.setBodyOutfit(outfitUrl);
    const hat = engine.layers.find(l=>l.id==="hat_fascinator");
    if (hat) hat.visible = eq.head === "head_none";
    const specs = engine.layers.find(l=>l.id==="glasses");
    if (specs) specs.visible = !eq.face.endsWith("_glasses");
  };
  await applyAppearance();
  document.getElementById("stage-loading").classList.add("hidden");

  // Rig Animation State
  const params = {
    headX: 0, headY: 0, headZ: 0, bodyX: 0, breath: 0.5,
    eyeOpenL: 1, eyeOpenR: 1, eyeGazeX: 0, eyeGazeY: 0,
    mouthOpen: 0, mouthForm: 0.5, browHeight: 0, blush: 0.15,
    armAngleL: 0, armAngleR: 0,
    armBendL:0, armBendR:0, legAngleL:0, legAngleR:0, legLiftL:0, legLiftR:0,
    jumpOffset:0, jumpSquash:0, bowBend:0,
    physicsStrength: 1, windForce: 0, hairSway: 1,
  };
  const targetParams = { ...params };
  let expression = EXPRESSIONS.normal;
  let activeMotion = null;
  let motionTimer = 0;
  let motionElapsed = 0;
  const confetti = [];

  const speechEl = document.getElementById("speech-bubble");
  const say = (text) => {
    speechEl.textContent = text;
    speechEl.classList.remove("pop");
    void speechEl.offsetWidth;
    speechEl.classList.add("pop");
  };

  const triggerMotion = (name, duration = 2.0) => {
    document.querySelectorAll("[data-pose]").forEach(b=>b.classList.toggle("active",b.dataset.pose===name));
    Object.assign(targetParams, expression);
    activeMotion = name;
    motionElapsed = 0;
    motionTimer = duration;
  };

  const spawnConfetti = () => {
    const w = frontAccCanvas.width;
    const h = frontAccCanvas.height;
    const cols = ["#ff6b9d", "#ffd166", "#a2d2ff", "#c77dff", "#72efdd"];
    for (let i = 0; i < 48; i++) {
      confetti.push({
        x: w * 0.5 + (Math.random() - 0.5) * w * 0.4,
        y: h * 0.35 + (Math.random() - 0.5) * h * 0.2,
        vx: (Math.random() - 0.5) * 320,
        vy: -140 - Math.random() * 260,
        size: 8 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 8,
        color: pick(cols),
        life: 1.0,
      });
    }
  };

  // UI Elements
  const starCountEl = document.getElementById("star-count");
  const updateStarsUI = () => {
    starCountEl.textContent = save.stars;
    if (starCountEl.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      starCountEl.animate([{transform:"scale(1)"},{transform:"scale(1.22) rotate(-5deg)"},{transform:"scale(1)"}],{duration:390});
    }
  };
  updateStarsUI();

  // Mode Tabs (Quiz vs Wardrobe)
  const tabQuiz = document.getElementById("tab-quiz");
  const tabWardrobe = document.getElementById("tab-wardrobe");
  const panelQuiz = document.getElementById("panel-quiz");
  const panelWardrobe = document.getElementById("panel-wardrobe");

  const switchMode = (mode) => {
    soundFX.playPop();
    const isQuiz = mode === "quiz";
    tabQuiz.setAttribute("aria-pressed", String(isQuiz));
    tabWardrobe.setAttribute("aria-pressed", String(!isQuiz));
    if (isQuiz && faceZoomed) applyFaceZoom(false);
    tabQuiz.classList.toggle("active", isQuiz);
    tabWardrobe.classList.toggle("active", !isQuiz);
    panelQuiz.classList.toggle("hidden", !isQuiz);
    panelWardrobe.classList.toggle("hidden", isQuiz);
    if (!isQuiz) renderWardrobe();
    if (!isQuiz && activeCat === "makeup" && !faceZoomed) applyFaceZoom(true);
  };
  tabQuiz.addEventListener("click", () => switchMode("quiz"));
  tabWardrobe.addEventListener("click", () => switchMode("wardrobe"));

  // Character Switcher
  document.querySelectorAll(".char-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.char === save.activeChar);
    btn.addEventListener("click", async () => {
      const ck = btn.dataset.char;
      if (ck === save.activeChar) return;
      soundFX.playPop();
      document.querySelectorAll(".char-pill").forEach(b=>b.disabled=true);
      save.activeChar = ck;
      persist();
      document.querySelectorAll(".char-pill").forEach((b) => b.classList.toggle("active", b.dataset.char === ck));
      document.getElementById("stage-loading").classList.remove("hidden");
      await engine.switchConfig(await loadRig(CHARACTERS[ck]));
      await applyAppearance();
      document.querySelectorAll(".char-pill").forEach(b=>b.disabled=false);
      if (faceZoomed) applyFaceZoom(true);
      document.getElementById("stage-loading").classList.add("hidden");
      triggerMotion("wave", 1.8);
      say(ck === "kuromi" ? "น้องเมล่อนมาแล้วค่า! 🖤" : "น้องมันแกวมาแล้วค่า! 🌸");
      renderWardrobe();
    });
  });

  // Sound Mute Toggle
  const btnSound = document.getElementById("btn-sound");
  btnSound.addEventListener("click", () => {
    soundFX.muted = !soundFX.muted;
    btnSound.querySelector("use").setAttribute("href",soundFX.muted ? "#mute" : "#speaker");
    btnSound.setAttribute("aria-pressed",String(soundFX.muted));
  });

  // Stage Pose Buttons, Face Zoom & Photo
  let faceZoomed = false;
  const btnZoomFace = document.getElementById("btn-zoom-face");
  const applyFaceZoom = (on) => {
    faceZoomed = on;
    stageEl.classList.toggle("closeup", on);
    btnZoomFace.title = on ? "เต็มตัว" : "ซูมหน้า";
    btnZoomFace.querySelector("use").setAttribute("href",on ? "#wide" : "#lens");
    if (on) {
      engine.zoom = 2.52;
      engine.panX = 0;
      engine.focusFace = true;
    } else {
      engine.focusFace = false;
      engine.zoom = 1.0;
      engine.panX = 0;
      engine.panY = 0;
    }
  };
  framed();
  new ResizeObserver(framed).observe(stageEl);
  btnZoomFace.addEventListener("click", () => {
    soundFX.playPop();
    applyFaceZoom(!faceZoomed);
  });

  document.querySelectorAll("[data-pose]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFX.playPop();
      const pose = btn.dataset.pose;
      triggerMotion(pose, 2.4);
      if (pose === "cheer") spawnConfetti();
    });
  });

  document.getElementById("btn-photo").addEventListener("click", () => {
    soundFX.playEquip();
    const w = bgCanvas.width;
    const h = bgCanvas.height;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const octx = out.getContext("2d");
    octx.drawImage(bgCanvas, 0, 0);
    octx.drawImage(backAccCanvas, 0, 0);
    octx.drawImage(glCanvas, 0, 0);
    octx.drawImage(frontAccCanvas, 0, 0);
    const link = document.createElement("a");
    const charTag = save.activeChar === "kuromi" ? "melon" : "mankaew";
    link.download = `${charTag}-${Date.now()}.png`;
    link.href = out.toDataURL("image/png");
    link.click();
    say("แชะ! เซฟรูปสวยๆ เก็บไว้แล้วค่า 📸✨");
  });

  // QUIZ LOGIC
  let topic = "mix";
  let level = 1;
  let roundIdx = 0;
  let roundCorrect = 0;
  let streak = 0;
  let currentQ = null;
  let roundLocked = false;
  let advanceTimer;
  let nextCustom = null;
  const bankDialog = setupBank((name, draw) => {
    nextCustom = draw;
    document.getElementById("quiz-name").textContent = name;
    document.querySelector(".level-select").hidden = true;
    document.getElementById("bank-open").classList.add("playing");
    document.querySelectorAll("#topic-pills button").forEach(b => b.classList.remove("active"));
    say("เลือก บวก ลบ คูณ หาร หรือ รวม เพื่อกลับไปเล่นคณิต");
    restartQuiz();
  });
  function restartQuiz() {
    clearTimeout(advanceTimer);
    streak = roundIdx = roundCorrect = 0;
    loadNextQuestion();
  }

  const roundStarsEl = document.getElementById("round-stars");
  const comboBadgeEl = document.getElementById("combo-badge");
  const qNumberEl = document.getElementById("q-number");
  const qRewardEl = document.getElementById("q-reward");
  const qPromptEl = document.getElementById("q-prompt");
  const qFeedbackEl = document.getElementById("q-feedback");
  const choicesGridEl = document.getElementById("choices-grid");
  const questionBoxEl = document.getElementById("question-box");
  const victoryBoxEl = document.getElementById("victory-box");
  const victorySummaryEl = document.getElementById("victory-summary");
  const giftResultEl = document.getElementById("gift-result");
  const btnOpenGift = document.getElementById("btn-open-gift");

  const renderRoundStars = () => {
    roundStarsEl.innerHTML = "";
    roundStarsEl.style.setProperty("--progress",Math.min(100,roundIdx*25)+"%");
    for (let i = 0; i < 5; i++) {
      const s = document.createElement("span");
      s.className = "round-star" + (i < roundIdx ? " done" : i === roundIdx ? " current" : "");
      s.innerHTML = starIcon;
      roundStarsEl.appendChild(s);
    }
    if (streak >= 2) {
      comboBadgeEl.textContent = `🔥 ถูกติดกัน ${streak} ข้อ`;
      comboBadgeEl.classList.remove("hidden");
    } else {
      comboBadgeEl.classList.add("hidden");
    }
  };

  const loadNextQuestion = () => {
    roundLocked = false;
    questionBoxEl.classList.remove("hidden");
    choicesGridEl.classList.remove("hidden");
    victoryBoxEl.classList.add("hidden");

    currentQ = nextCustom ? nextCustom() : generateQuestion(topic, level);
    const questionLevel = currentQ.level ?? level;
    questionBoxEl.classList.toggle("custom-question",!!nextCustom);
    choicesGridEl.classList.toggle("custom-choices",!!nextCustom);
    qNumberEl.textContent = `ข้อที่ ${roundIdx + 1} / 5`;
    qRewardEl.innerHTML = `+${pointsForQuestion(questionLevel,streak)} ${starIcon}`;
    qPromptEl.textContent = currentQ.prompt;
    if (!currentQ.custom && !currentQ.isWord) {
      const [a,op,b] = currentQ.prompt.split(" ");
      qPromptEl.innerHTML = a+" <em>"+op+"</em> "+b+" = <em>?</em>";
    }
    qPromptEl.classList.toggle("word-problem", currentQ.isWord);
    qPromptEl.scrollTop = 0;
    qFeedbackEl.textContent = "";
    qFeedbackEl.className = "q-feedback";
    renderRoundStars();

    choicesGridEl.innerHTML = "";
    for (const val of currentQ.choices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.dataset.key = choicesGridEl.children.length + 1;
      if (currentQ.custom) {
        const label = document.createElement("span");
        label.textContent = val;
        if (val.length > 18) label.className = "long-choice";
        btn.append(label);
      } else btn.textContent = val;
      btn.addEventListener("click", () => handleAnswer(val, btn, questionLevel));
      choicesGridEl.appendChild(btn);
    }
  };

  window.addEventListener("keydown", e => {
    if (bankDialog.open || !/^[1-4]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.tagName==="SELECT" || panelQuiz.classList.contains("hidden")) return;
    choicesGridEl.children[Number(e.key)-1]?.click();
  });
  const showVictory = () => {
    renderRoundStars();
    soundFX.playVictory();
    spawnConfetti();
    triggerMotion("cheer", 3.2);
    questionBoxEl.classList.add("hidden");
    choicesGridEl.classList.add("hidden");
    victoryBoxEl.classList.remove("hidden");
    giftResultEl.classList.add("hidden");
    btnOpenGift.disabled = false;
    btnOpenGift.classList.remove("hidden");
    const bonus = 15;
    save.stars += bonus;
    persist();
    updateStarsUI();
    victorySummaryEl.textContent = `ตอบถูก ${roundCorrect}/5 ข้อ! รับโบนัสผ่านด่านอีก +${bonus} ⭐`;
    say("เย้!! ผ่านด่านเก่งมากๆ เลยค่า 🎁🎉");
  };

  const handleAnswer = (val, btn, questionLevel) => {
    if (roundLocked) return;
    if (val === currentQ.answer) {
      roundLocked = true;
      btn.classList.add("correct");
      const totalGain = pointsForQuestion(questionLevel,streak);
      streak++;
      roundCorrect++;
      save.stars += totalGain;
      persist();
      updateStarsUI();
      soundFX.playCorrect(streak);
      qFeedbackEl.textContent = `ถูกต้อง! เก่งมากเลย +${totalGain} ⭐`;
      qFeedbackEl.className = "q-feedback good";
      say(pick(PRAISE_LINES));
      triggerMotion(streak >= 3 ? "cheer" : "jump", 1.5);
      const star = roundStarsEl.children[roundIdx];
      if (star) {
        star.className = "round-star done";
        star.animate?.([{transform:"scale(1)"},{transform:"scale(1.5) rotate(18deg)"},{transform:"scale(1)"}],450);
      }
      if (streak >= 3) spawnConfetti();

      advanceTimer = setTimeout(() => {
        roundIdx++;
        if (roundIdx >= 5) {
          showVictory();
        } else {
          loadNextQuestion();
        }
      }, 950);
    } else {
      btn.classList.add("wrong");
      btn.disabled = true;
      streak = 0;
      renderRoundStars();
      qRewardEl.innerHTML = `+${pointsForQuestion(questionLevel,0)} ${starIcon}`;
      soundFX.playWrong();
      qFeedbackEl.textContent = "ยังไม่ใช่จ้า ลองเลือกใหม่อีกทีนะ!";
      qFeedbackEl.className = "q-feedback retry";
      say(pick(ENCOURAGE_LINES));
      Object.assign(targetParams, EXPRESSIONS.pout);
      setTimeout(() => { if (!activeMotion) Object.assign(targetParams, expression); }, 1000);
    }
  };

  btnOpenGift.addEventListener("click", async () => {
    if (btnOpenGift.disabled) return;
    btnOpenGift.disabled = true;
    soundFX.playGift();
    spawnConfetti();
    btnOpenGift.classList.add("hidden");
    const locked = WARDROBE_ITEMS.filter((it) => it.price > 0 && !save.unlocked.includes(it.id));
    if (locked.length > 0) {
      const prize = pick(locked);
      save.unlocked.push(prize.id);
      save.equipped[save.activeChar][prize.slot] = prize.id;
      persist();
      await applyAppearance();
      giftResultEl.textContent = `ว้าว! ได้รับ "${prize.icon} ${prize.name}" ฟรี และใส่ให้แล้ว!`;
      say(`ได้ของขวัญ "${prize.name}" น่ารักสุดๆ! 💖`);
    } else {
      save.stars += 25;
      persist();
      updateStarsUI();
      giftResultEl.textContent = "ของครบทุกชิ้นแล้ว! รับโบนัสพิเศษ +25 ⭐";
    }
    giftResultEl.classList.remove("hidden");
  });

  document.getElementById("btn-go-wardrobe").addEventListener("click", () => switchMode("wardrobe"));
  document.getElementById("btn-next-round").addEventListener("click", () => {
    soundFX.playPop();
    restartQuiz();
  });

  document.querySelectorAll("#topic-pills .filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFX.playPop();
      nextCustom = null;
      document.getElementById("quiz-name").textContent = "ภารกิจเก็บดาว";
      document.querySelector(".level-select").hidden = false;
      document.getElementById("bank-open").classList.remove("playing");
      topic = btn.dataset.topic;
      document.querySelectorAll("#topic-pills .filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
      restartQuiz();
    });
  });

  document.getElementById("level-pills").addEventListener("change", e => {
    soundFX.playPop();
    level = Number(e.target.value);
    restartQuiz();
  });

  // WARDROBE LOGIC
  let activeCat = "outfit";
  const categoryTabsEl = document.getElementById("category-tabs");
  const wardrobeGridEl = document.getElementById("wardrobe-grid");

  const renderWardrobe = () => {
    categoryTabsEl.innerHTML = "";
    for (const cat of CATEGORY_TABS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cat-tab" + (cat.id === activeCat ? " active" : "");
      b.textContent = cat.label;
      b.addEventListener("click", () => {
        soundFX.playPop();
        activeCat = cat.id;
        wardrobeGridEl.scrollTop = 0;
        if (cat.id === "makeup" && !faceZoomed) applyFaceZoom(true);
        else if (faceZoomed && !["hair","head","face"].includes(cat.id)) applyFaceZoom(false);
        renderWardrobe();
      });
      categoryTabsEl.appendChild(b);
    }

    wardrobeGridEl.innerHTML = "";
    const curEquipped = save.equipped[save.activeChar];

    const sections =
      activeCat === "outfit"
        ? [
            { title: "ชุดแฟชั่น", slot: "outfit" },
            { title: "🎨 ย้อมโทนสีชุด", slot: "outfitColor" },
          ]
        : activeCat === "makeup"
          ? [
              { title: "👁️ สีตา / คอนแทคเลนส์", slot: "eye" },
              { title: "🌸 อายแชโดว์ & ปัดแก้ม", slot: "blush" },
              { title: "💋 ลิปสติก & กลอส", slot: "lip" },
            ]
          : [{ title: null, slot: activeCat }];

    for (const sec of sections) {
      if (sec.title) {
        const hdr = document.createElement("div");
        hdr.className = "wardrobe-section-title";
        hdr.textContent = sec.title;
        wardrobeGridEl.appendChild(hdr);
      }
      const items = WARDROBE_ITEMS.filter((it) => it.slot === sec.slot);
      for (const item of items) {
        const isUnlocked = save.unlocked.includes(item.id);
        const isEquipped = curEquipped[item.slot] === item.id;
        const canAfford = save.stars >= item.price;

        const card = document.createElement("button");
        card.type = "button";
        card.className = "item-card" + (isEquipped ? " equipped" : "") + (!isUnlocked ? " locked" + (!canAfford ? " cant-afford" : "") : "");

        let badgeHtml = "";
        if (isEquipped) badgeHtml = `<span class="item-badge equipped">ใส่อยู่ ✓</span>`;
        else if (isUnlocked) badgeHtml = `<span class="item-badge owned">มีแล้ว</span>`;
        else badgeHtml = `<span class="item-badge price">🔒 ${item.price} ⭐</span>`;

        const swatchHtml = item.swatch ? `<span class="swatch-dot" style="background:${item.swatch}"></span>` : "";
        card.innerHTML = `<span class="item-icon">${item.icon}</span><span class="item-name">${swatchHtml}${item.name}</span>${badgeHtml}`;
        if (item.slot === "outfit") {
          const bp = engine.config.basePath || "assets/parts";
          card.querySelector(".item-icon").innerHTML = '<img alt="" class="outfit-thumb" src="'+imageURL(bp+'/'+(item.fileSuffix || "body_base.png"))+'">';
        } else if (item.slot === "bg") {
          const i = items.indexOf(item);
          const thumb = card.querySelector(".item-icon");
          thumb.className = "scene-thumb";
          thumb.textContent = "";
          thumb.style.backgroundImage = "url(" + imageURL("assets/scenes.png") + ")";
          thumb.style.backgroundPosition = (i%3)*50+"% "+(i<3 ? 13 : 87)+"%";
        }
        card.addEventListener("click", async () => {
          if (curEquipped !== save.equipped[save.activeChar] || isEquipped) return;
          if (!isUnlocked && (save.unlocked.includes(item.id) || save.stars < item.price && canAfford)) return;
          if (isUnlocked) {
            soundFX.playEquip();
            curEquipped[item.slot] = item.id;
            persist();
            await applyAppearance();
            renderWardrobe();
            triggerMotion("wave", 1.4);
            say(`เปลี่ยนเป็น "${item.name}" แล้วน่ารักจังเลย! ✨`);
          } else if (canAfford) {
            save.stars -= item.price;
            save.unlocked.push(item.id);
            curEquipped[item.slot] = item.id;
            persist();
            updateStarsUI();
            soundFX.playGift();
            spawnConfetti();
            await applyAppearance();
            renderWardrobe();
            triggerMotion("cheer", 2.0);
            say(`เย้! แลก "${item.name}" มาใส่แล้วค่า! 💖`);
          } else {
            soundFX.playWrong();
            say(`ขาดอีก ${item.price - save.stars} ⭐ น้า ไปทำแบบฝึกหัดเก็บแต้มกันเถอะ!`);
          }
        });
        wardrobeGridEl.appendChild(card);
      }
    }
  };

  document.querySelectorAll(".expr-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFX.playPop();
      document.querySelectorAll(".expr-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      expression = EXPRESSIONS[btn.dataset.expr] || EXPRESSIONS.normal;
      Object.assign(targetParams, expression);
    });
  });

  // Start first question
  loadNextQuestion();

  // Main Render Loop
  let lastTs = performance.now();
  let blinkTimer = 3.0;
  let blinkPhase = -1;
  let pointerX = 0;
  let pointerY = 0;

  window.addEventListener("pointermove", (e) => {
    const r = stageEl.getBoundingClientRect();
    const eyeCenterX = r.left + r.width * 0.5;
    const eyeCenterY = r.top + r.height * (faceZoomed ? .52 : .29);
    pointerX = Math.max(-1, Math.min(1, (e.clientX - eyeCenterX) / (r.width * 0.7)));
    pointerY = Math.max(-1, Math.min(1, (e.clientY - eyeCenterY) / (r.height * 0.55)));
  });

  function frame(now) {
    const dt = Math.min((now - lastTs) / 1000, 0.08);
    lastTs = now;
    const t = now / 1000;

    // Resize overlay canvases to match stage
    const dpr = Math.min(2,window.devicePixelRatio || 1);
    const cw = Math.floor(stageEl.clientWidth * dpr);
    const ch = Math.floor(stageEl.clientHeight * dpr);
    for (const c of [bgCanvas, backAccCanvas, frontAccCanvas]) {
      if (c.width !== cw || c.height !== ch) {
        c.width = cw;
        c.height = ch;
      }
    }

    // Idle breathing + gentle gaze tracking (including natural downward look)
    targetParams.breath = 0.5 + 0.5 * Math.sin(t * 2.1);
    targetParams.headX = pointerX * 15;
    targetParams.headY = pointerY * 12;
    targetParams.eyeGazeX = pointerX * 0.9;
    targetParams.eyeGazeY = pointerY * 0.95;
    targetParams.headZ = pointerX * -5;
    targetParams.bodyX = pointerX * 4;

    let jumpOffset = 0;
    let jumpSquash = 0;
    let bowBend = 0;
    let armBendL = 0;
    let armBendR = 0;
    let legAngleL = 0;
    let legAngleR = 0;
    let legLiftL = 0;
    let legLiftR = 0;

    if (activeMotion) {
      motionElapsed += dt;
      motionTimer -= dt;
      if (activeMotion === "wave") {
        // Relax the opposite arm while waving from the elbow.
        const s = Math.sin(motionElapsed * 3.2);
        targetParams.headZ = 10 * s;
        targetParams.headY = -4 + Math.sin(motionElapsed * 3.2) * 4;
        targetParams.bodyX = 4 * s;
        targetParams.armAngleL = 4 + Math.sin(motionElapsed * 4.5) * 4;
        targetParams.armAngleR = (engine.melon ? 32 : 41) + Math.sin(motionElapsed * 4.5 + 0.6) * 5;
        armBendR = (engine.melon ? 1.32 : 1.46) + Math.sin(motionElapsed * 8.5) * 0.40;
        targetParams.mouthOpen = 0.25;
        targetParams.mouthForm = 0.92;
        targetParams.blush = 0.45;
      } else if (activeMotion === "cheer") {
        // Joyful celebration: bouncy hops + happy closed-eye smile + natural sleeve-safe arm bounce
        const s = Math.sin(motionElapsed * 5.8);
        const hop = Math.max(0, s);
        jumpOffset = hop * 0.048;
        jumpSquash = s < 0 ? -s * 0.5 : -hop * 0.32;
        targetParams.armAngleL = 10 + hop * 20;
        targetParams.armAngleR = 10 + hop * 20;
        armBendL = hop * 0.62;
        armBendR = hop * 0.62;
        targetParams.headY = -hop * 10;
        targetParams.headZ = Math.sin(motionElapsed * 2.9) * 7;
        targetParams.eyeOpenL = 0;
        targetParams.eyeOpenR = 0;
        targetParams.mouthOpen = 0.65;
        targetParams.mouthForm = 1.0;
        targetParams.blush = 0.7;
      } else if (activeMotion === "dance") {
        // Cute idol sway & step: rhythmic hip/head groove + alternating steps + gentle arm sway
        const s = Math.sin(motionElapsed * 3.8);
        const c = Math.cos(motionElapsed * 3.8);
        targetParams.bodyX = s * 10;
        jumpSquash = Math.abs(c) * .23;
        targetParams.armAngleL = 12 + s * 14;
        targetParams.armAngleR = 12 - s * 14;
        armBendL = c * 0.3;
        armBendR = -c * 0.3;
        legAngleL = Math.max(0,s) * 10;
        legAngleR = Math.min(0,s) * 10;
        legLiftL = Math.max(0, s) * 0.015;
        legLiftR = Math.max(0, -s) * 0.015;
        targetParams.headZ = -s * 11;
        targetParams.headY = -Math.abs(s) * 6;
        targetParams.mouthOpen = 0.35;
        targetParams.mouthForm = 0.95;
        targetParams.blush = 0.5;
      } else if (activeMotion === "bow") {
        const p = 0.5 + 0.5 * Math.sin(motionElapsed * 2.6 - Math.PI * 0.5);
        bowBend = p * 1.1;
        targetParams.headY = 18 * p;
        targetParams.armAngleL = 16 * p;
        targetParams.armAngleR = 16 * p;
        targetParams.eyeOpenL = 1 - p * 0.95;
        targetParams.eyeOpenR = 1 - p * 0.95;
      } else if (activeMotion === "jump") {
        const hop = Math.max(0, Math.sin(motionElapsed * 5.2));
        jumpOffset = hop * 0.05;
        targetParams.armAngleL = 8 + hop * 22;
        targetParams.armAngleR = 8 + hop * 22;
        targetParams.mouthOpen = 0.5;
        targetParams.mouthForm = 1.0;
      }

      if (motionTimer <= 0) {
        activeMotion = null;
        document.querySelectorAll("[data-pose]").forEach(b=>b.classList.remove("active"));
        Object.assign(targetParams, expression, { armAngleL: 0, armAngleR: 0 });
      }
    }

    // Auto blink
    let blinkMult = 1;
    blinkTimer -= dt;
    if (blinkTimer <= 0 && blinkPhase < 0) blinkPhase = 0;
    if (blinkPhase >= 0) {
      blinkPhase += dt / 0.16;
      if (blinkPhase >= 1) {
        blinkPhase = -1;
        blinkTimer = 2.6 + Math.random() * 2.5;
      } else {
        blinkMult = Math.abs(1 - blinkPhase * 2);
      }
    }

    Object.assign(targetParams,{jumpOffset,jumpSquash,bowBend,armBendL,armBendR,legAngleL,legAngleR,legLiftL,legLiftR});
    const lerp = 1 - Math.exp(-15 * dt);
    for (const k of Object.keys(params)) {
      params[k] += (targetParams[k] - params[k]) * lerp;
    }

    const renderParams = {
      ...params,
      eyeOpenL: params.eyeOpenL * blinkMult,
      eyeOpenR: params.eyeOpenR * blinkMult,
    };

    const head = save.equipped[save.activeChar].head;
    const needsRoom = head === "bunny_ears" || head === "witch_hat";
    if (!faceZoomed) {
      engine.zoom += ((needsRoom ? .88 : 1) - engine.zoom) * lerp;
      engine.panY = (1-engine.zoom)*stageEl.clientHeight*.4;
    } else engine.panY = 0;
    engine.stepPhysics(dt, renderParams);
    engine.render(renderParams);

    const anchor = engine.getAnchorTransform(renderParams);
    const equipped = save.equipped[save.activeChar];

    renderScene(bgCtx, cw, ch, equipped.bg || "bedroom", t);
    backCtx.clearRect(0, 0, cw, ch);
    renderBackAccessories(backCtx, anchor, equipped, t);

    // Update & render confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const p = confetti[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 520 * dt;
      p.rot += p.vrot * dt;
      p.life -= dt * 0.65;
      if (p.life <= 0) confetti.splice(i, 1);
    }
    frontCtx.clearRect(0, 0, cw, ch);
    renderFrontAccessories(frontCtx, anchor, equipped, t, confetti);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
  document.getElementById("stage-loading").innerHTML = `<p style="color:#e11d48">เกิดข้อผิดพลาด: ${err.message}</p>`;
});

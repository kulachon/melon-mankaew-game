// Illustrated Pastel Scenes + Live-Tracked Dress-Up Accessories & Confetti

export const WARDROBE_ITEMS = [
  // Real Swappable Dresses (outfit)
  { id: "outfit_default", slot: "outfit", name: "ชุดต้นฉบับ", icon: "👗", price: 0, fileSuffix: null },
  { id: "outfit_princess", slot: "outfit", name: "ชุดเจ้าหญิงฟรุ้งฟริ้ง", icon: "👸", price: 400, fileSuffix: "outfit_princess.png" },
  { id: "outfit_sailor", slot: "outfit", name: "ชุดนักเรียนริบบิ้น", icon: "🎀", price: 450, fileSuffix: "outfit_sailor.png" },

  // Dress Color Themes (outfitColor)
  { id: "ocol_default", slot: "outfitColor", name: "สีเดิม", icon: "🎨", price: 0, tint: null, strength: 0, sparkle: 0 },
  { id: "ocol_sakura", slot: "outfitColor", name: "ชมพูซากุระ", icon: "🌸", price: 200, swatch: "#ff8fab", tint: [1.0, 0.56, 0.72], strength: 0.68, sparkle: 0 },
  { id: "ocol_sky", slot: "outfitColor", name: "ฟ้าเมฆใส", icon: "☁️", price: 200, swatch: "#7cc6fe", tint: [0.48, 0.78, 1.0], strength: 0.68, sparkle: 0 },
  { id: "ocol_mint", slot: "outfitColor", name: "มิ้นต์มาการอง", icon: "🍬", price: 250, swatch: "#72efdd", tint: [0.45, 0.94, 0.85], strength: 0.68, sparkle: 0 },
  { id: "ocol_lemon", slot: "outfitColor", name: "เลมอนสดใส", icon: "🍋", price: 250, swatch: "#ffe066", tint: [1.0, 0.88, 0.42], strength: 0.68, sparkle: 0 },
  { id: "ocol_galaxy", slot: "outfitColor", name: "ม่วงกาแล็กซีวิบวับ", icon: "🌌", price: 350, swatch: "#b388ff", tint: [0.72, 0.52, 1.0], strength: 0.74, sparkle: 1.0 },

  // Hair Colors (hair)
  { id: "hair_default", slot: "hair", name: "น้ำตาลธรรมชาติ", icon: "🤎", price: 0, tint: null, strength: 0 },
  { id: "hair_black", slot: "hair", name: "ดำขลับ", icon: "🖤", price: 150, swatch: "#26232b", tint: [0.16, 0.14, 0.19], strength: 0.82 },
  { id: "hair_blonde", slot: "hair", name: "ทองคาราเมล", icon: "💛", price: 200, swatch: "#f6c967", tint: [0.96, 0.78, 0.38], strength: 0.85 },
  { id: "hair_pink", slot: "hair", name: "ชมพูซากุระ", icon: "🩷", price: 250, swatch: "#ff8fb8", tint: [1.0, 0.55, 0.74], strength: 0.86 },
  { id: "hair_lavender", slot: "hair", name: "ม่วงลาเวนเดอร์", icon: "💜", price: 300, swatch: "#b892ff", tint: [0.72, 0.56, 1.0], strength: 0.86 },
  { id: "hair_blue", slot: "hair", name: "ฟ้าพาสเทล", icon: "🩵", price: 300, swatch: "#72c4ff", tint: [0.42, 0.76, 1.0], strength: 0.86 },

  // Makeup — Eye Colors (eye)
  { id: "eye_default", slot: "eye", name: "ตาเดิมธรรมชาติ", icon: "👁️", price: 0, eyeColor: null },
  { id: "eye_blue", slot: "eye", name: "ฟ้าคริสตัล", icon: "💎", price: 200, swatch: "#38bdf8", eyeColor: { color: "#38bdf8", alpha: 0.85 } },
  { id: "eye_pink", slot: "eye", name: "ชมพูซากุระ", icon: "🌸", price: 250, swatch: "#f472b6", eyeColor: { color: "#f472b6", alpha: 0.85 } },
  { id: "eye_violet", slot: "eye", name: "ม่วงลาเวนเดอร์", icon: "🔮", price: 250, swatch: "#a78bfa", eyeColor: { color: "#a78bfa", alpha: 0.85 } },
  { id: "eye_mint", slot: "eye", name: "เขียวมรกต", icon: "🌿", price: 250, swatch: "#34d399", eyeColor: { color: "#34d399", alpha: 0.85 } },
  { id: "eye_gold", slot: "eye", name: "ทองประกายดาว", icon: "🌟", price: 300, swatch: "#fbbf24", eyeColor: { color: "#fbbf24", alpha: 0.88 } },

  // Makeup — Eyeshadow & Blush (blush)
  { id: "blush_default", slot: "blush", name: "แก้มใสธรรมชาติ", icon: "🌷", price: 0, makeupBlush: null },
  { id: "blush_peach", slot: "blush", name: "พีชสดใส", icon: "🍑", price: 150, swatch: "#ff9e7d", makeupBlush: { cheekColor: "255, 138, 101", shadowColor: "rgba(255, 160, 122, 0.55)", glitter: false } },
  { id: "blush_dolly", slot: "blush", name: "ชมพูตุ๊กตา", icon: "🩰", price: 200, swatch: "#ff75a0", makeupBlush: { cheekColor: "255, 95, 148", shadowColor: "rgba(255, 128, 175, 0.58)", glitter: false } },
  { id: "blush_lilac", slot: "blush", name: "ม่วงนางฟ้า", icon: "🪻", price: 250, swatch: "#c084fc", makeupBlush: { cheekColor: "225, 130, 240", shadowColor: "rgba(192, 132, 252, 0.58)", glitter: false } },
  { id: "blush_glitter", slot: "blush", name: "เจ้าหญิงวิบวับ", icon: "✨", price: 300, swatch: "#ffd166", makeupBlush: { cheekColor: "255, 118, 165", shadowColor: "rgba(255, 196, 120, 0.62)", glitter: true } },

  // Makeup — Lipstick & Gloss (lip)
  { id: "lip_default", slot: "lip", name: "ปากใสธรรมชาติ", icon: "🙂", price: 0, lipstick: null },
  { id: "lip_strawberry", slot: "lip", name: "ชมพูสตรอว์เบอร์รี", icon: "🍓", price: 150, swatch: "#ff6b9d", lipstick: { color: "#ff6b9d", outline: "#b83260", fill: "#e64980" } },
  { id: "lip_coral", slot: "lip", name: "พีชส้มสดใส", icon: "🍊", price: 200, swatch: "#ff8c69", lipstick: { color: "#ff8c69", outline: "#b84a2c", fill: "#f97352" } },
  { id: "lip_cherry", slot: "lip", name: "แดงเชอร์รี", icon: "🍒", price: 250, swatch: "#ef4444", lipstick: { color: "#ef4444", outline: "#991b1b", fill: "#dc2626" } },
  { id: "lip_pearl", slot: "lip", name: "กลอสชมพูมุก", icon: "🫧", price: 250, swatch: "#f9a8d4", lipstick: { color: "#f9a8d4", outline: "#be4b87", fill: "#f472b6" } },

  // Headwear (head)
  { id: "head_none", slot: "head", name: "ไม่ใส่", icon: "🚫", price: 0 },
  { id: "big_bow", slot: "head", name: "โบว์ยักษ์สีชมพู", icon: "🎀", price: 150 },
  { id: "cat_ears", slot: "head", name: "หูแมวน่ารัก", icon: "🐱", price: 200 },
  { id: "crown", slot: "head", name: "มงกุฎเจ้าหญิง", icon: "👑", price: 250 },
  { id: "bunny_ears", slot: "head", name: "หูกระต่ายนุ่ม", icon: "🐰", price: 250 },
  { id: "flower_crown", slot: "head", name: "มงกุฎดอกไม้", icon: "🌸", price: 300 },
  { id: "witch_hat", slot: "head", name: "หมวกแม่มดคุโรมิ", icon: "🧙‍♀️", price: 400 },

  // Face / Glasses & Cheek Stickers (face)
  { id: "face_none", slot: "face", name: "ไม่ใส่", icon: "🚫", price: 0 },
  { id: "cheek_hearts", slot: "face", name: "แก้มหัวใจชมพู", icon: "💗", price: 150 },
  { id: "cheek_stars", slot: "face", name: "แก้มดาววิบวับ", icon: "✨", price: 150 },
  { id: "heart_glasses", slot: "face", name: "แว่นหัวใจชมพู", icon: "🩷", price: 200 },
  { id: "star_glasses", slot: "face", name: "แว่นดาวสุดเท่", icon: "⭐", price: 250 },

  // Wings & Back Aura (wings)
  { id: "wings_none", slot: "wings", name: "ไม่ใส่", icon: "🚫", price: 0 },
  { id: "fairy_wings", slot: "wings", name: "ปีกนางฟ้าพาสเทล", icon: "🦋", price: 350 },
  { id: "kuromi_wings", slot: "wings", name: "ปีกคุโรมิม่วงดำ", icon: "🦇", price: 350 },
  { id: "angel_wings", slot: "wings", name: "ปีกนางฟ้าสีขาว", icon: "🪽", price: 450 },
  { id: "rainbow_halo", slot: "wings", name: "รัศมีสายรุ้ง", icon: "🌈", price: 500 },

  // Props & Companions (prop)
  { id: "prop_none", slot: "prop", name: "ไม่ใส่", icon: "🚫", price: 0 },
  { id: "magic_wand", slot: "prop", name: "คทาเวทมนตร์ดาว", icon: "🪄", price: 200 },
  { id: "cupcake", slot: "prop", name: "คัพเค้กสายรุ้ง", icon: "🧁", price: 200 },
  { id: "balloons", slot: "prop", name: "ลูกโป่งหัวใจ", icon: "🎈", price: 250 },
  { id: "chibi_cat", slot: "prop", name: "น้องแมวลอยได้", icon: "🐈", price: 450 },

  // Backgrounds (bg)
  { id: "bedroom", slot: "bg", name: "ห้องนอนพาสเทล", icon: "🛏️", price: 0 },
  { id: "sakura", slot: "bg", name: "สวนดอกซากุระ", icon: "🌸", price: 200 },
  { id: "castle", slot: "bg", name: "ปราสาทเจ้าหญิง", icon: "🏰", price: 300 },
  { id: "starry", slot: "bg", name: "ท้องฟ้าดวงดาว", icon: "🌙", price: 300 },
  { id: "beach", slot: "bg", name: "ชายหาดสดใส", icon: "🏖️", price: 350 },
  { id: "park", slot: "bg", name: "สวนสนุกพาสเทล", icon: "🎡", price: 450 },
];

export const CATEGORY_TABS = [
  { id: "outfit", label: "👗 เปลี่ยนชุด" },
  { id: "makeup", label: "💄 แต่งหน้า" },
  { id: "hair", label: "💇‍♀️ สีผม" },
  { id: "head", label: "👑 หมวก" },
  { id: "face", label: "👓 แว่น/แก้ม" },
  { id: "wings", label: "🦋 ปีก" },
  { id: "prop", label: "🪄 ของวิเศษ" },
  { id: "bg", label: "🖼️ ฉากหลัง" },
];

function drawStarPath(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

function drawHeartPath(ctx, cx, cy, size) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.35);
  ctx.bezierCurveTo(cx - size * 0.95, cy - size * 0.35, cx - size * 0.45, cy - size * 1.05, cx, cy - size * 0.38);
  ctx.bezierCurveTo(cx + size * 0.45, cy - size * 1.05, cx + size * 0.95, cy - size * 0.35, cx, cy + size * 0.35);
  ctx.closePath();
}

function drawCloud(ctx, cx, cy, scale, alpha = 0.85) {
  ctx.save();
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 28 * scale, 0, Math.PI * 2);
  ctx.arc(cx - 26 * scale, cy + 8 * scale, 20 * scale, 0, Math.PI * 2);
  ctx.arc(cx + 26 * scale, cy + 8 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderScene(ctx, w, h, bgId, time) {
  ctx.clearRect(0, 0, w, h);

  if (bgId === "sakura") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#ffe4f2");
    g.addColorStop(0.65, "#fff5fa");
    g.addColorStop(1, "#d9f5d6");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    drawCloud(ctx, ((time * 12) % (w + 160)) - 80, h * 0.16, 1.1);
    drawCloud(ctx, ((time * 8 + w * 0.5) % (w + 160)) - 80, h * 0.25, 0.85);

    // Soft pastel hill
    ctx.fillStyle = "#b8ebb8";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.98, w * 0.72, h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Falling sakura petals
    ctx.fillStyle = "rgba(255, 155, 195, 0.85)";
    for (let i = 0; i < 18; i++) {
      const px = ((i * 97 + time * (26 + (i % 4) * 7) + Math.sin(time * 1.4 + i) * 28) % (w + 40)) - 20;
      const py = ((i * 73 + time * (38 + (i % 3) * 10)) % (h + 40)) - 20;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(time * 1.2 + i);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (bgId === "castle") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#cce6ff");
    g.addColorStop(0.62, "#f2e8ff");
    g.addColorStop(1, "#c8f0d8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    drawCloud(ctx, w * 0.2 + Math.sin(time * 0.3) * 14, h * 0.15, 1.15);
    drawCloud(ctx, w * 0.78 - Math.sin(time * 0.25) * 14, h * 0.22, 0.9);

    // Fairytale castle silhouette in background
    ctx.save();
    ctx.fillStyle = "rgba(248, 224, 255, 0.9)";
    ctx.strokeStyle = "rgba(186, 146, 220, 0.6)";
    ctx.lineWidth = 2;
    const baseY = h * 0.82;
    ctx.fillRect(w * 0.3, baseY - 120, w * 0.4, 120);
    for (const tx of [0.28, 0.48, 0.68]) {
      const tw = w * 0.08;
      const th = tx === 0.48 ? 190 : 145;
      ctx.fillRect(w * tx, baseY - th, tw, th);
      ctx.fillStyle = "#f48fb1";
      ctx.beginPath();
      ctx.moveTo(w * tx - 6, baseY - th);
      ctx.lineTo(w * tx + tw * 0.5, baseY - th - 48);
      ctx.lineTo(w * tx + tw + 6, baseY - th);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(248, 224, 255, 0.9)";
    }
    ctx.restore();

    ctx.fillStyle = "#b5e6c5";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.97, w * 0.75, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (bgId === "starry") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#1d1a42");
    g.addColorStop(0.6, "#3a2d6b");
    g.addColorStop(1, "#60438c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Crescent moon
    ctx.save();
    ctx.fillStyle = "#fff1a8";
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.16, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#241f4e";
    ctx.beginPath();
    ctx.arc(w * 0.82 + 12, h * 0.16 - 8, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Twinkling stars
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 139) % (w - 40)) + 20;
      const sy = ((i * 89) % (h * 0.72)) + 20;
      const tw = 0.45 + 0.55 * Math.sin(time * 2.5 + i * 1.3);
      ctx.fillStyle = `rgba(255, 244, 180, ${tw})`;
      drawStarPath(ctx, sx, sy, 4, 4 + (i % 3) * 2, 1.8);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.95, w * 0.68, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (bgId === "beach") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#9ee6ff");
    g.addColorStop(0.55, "#dff7ff");
    g.addColorStop(0.76, "#7ce0f5");
    g.addColorStop(0.82, "#ffe8b3");
    g.addColorStop(1, "#ffd994");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Smiling pastel sun
    ctx.fillStyle = "#ffe066";
    ctx.beginPath();
    ctx.arc(w * 0.18, h * 0.15, 34, 0, Math.PI * 2);
    ctx.fill();
    drawCloud(ctx, w * 0.65 + Math.sin(time * 0.4) * 12, h * 0.18, 1.0);

    // Gentle ocean wave line
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const wy = h * 0.76 + Math.sin(x * 0.03 + time * 2.5) * 4;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  } else if (bgId === "park") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#bfe8ff");
    g.addColorStop(0.65, "#fff2fa");
    g.addColorStop(1, "#c7f5c4");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Pastel Ferris Wheel
    const fx = w * 0.78;
    const fy = h * 0.42;
    const fr = Math.min(w, h) * 0.22;
    ctx.save();
    ctx.strokeStyle = "rgba(244, 143, 177, 0.7)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + time * 0.25;
      const gx = fx + Math.cos(a) * fr;
      const gy = fy + Math.sin(a) * fr;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.fillStyle = ["#ff9ebb", "#ffd166", "#9bf6ff", "#caffbf"][i % 4];
      ctx.beginPath();
      ctx.arc(gx, gy + 6, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = "#b8ebb8";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.97, w * 0.75, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Default: Pastel Bedroom
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#fdf0f7");
    g.addColorStop(0.74, "#f4e8ff");
    g.addColorStop(0.75, "#f7dcc8");
    g.addColorStop(1, "#eed0b8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Pastel wallpaper stripes
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    for (let x = 24; x < w; x += 48) {
      ctx.fillRect(x, 0, 16, h * 0.74);
    }

    // Soft pastel rug
    ctx.fillStyle = "rgba(244, 143, 177, 0.26)";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.87, w * 0.36, h * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderBackAccessories(ctx, anchor, equipped, time) {
  if (!anchor) return;
  const wingId = equipped.wings;
  if (!wingId || wingId === "wings_none") return;

  const { backCenter, torsoWidth } = anchor;
  const flap = Math.sin(time * 4.2) * 0.14;
  const span = Math.max(torsoWidth * 1.15, 75);

  ctx.save();
  ctx.translate(backCenter.x, backCenter.y);

  if (wingId === "rainbow_halo") {
    const colors = ["#ff8fab", "#ffb703", "#a7f3d0", "#90e0ef", "#cdb4db"];
    colors.forEach((c, idx) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 7;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(0, 10, span * 0.95 - idx * 8, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    });
    ctx.restore();
    return;
  }

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.rotate(flap);

    if (wingId === "fairy_wings") {
      const grad = ctx.createLinearGradient(0, -span * 0.6, span, span * 0.4);
      grad.addColorStop(0, "rgba(255, 182, 225, 0.78)");
      grad.addColorStop(0.5, "rgba(189, 224, 254, 0.74)");
      grad.addColorStop(1, "rgba(205, 180, 219, 0.78)");
      ctx.fillStyle = grad;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 2.5;
      // Upper wing
      ctx.beginPath();
      ctx.moveTo(10, -5);
      ctx.bezierCurveTo(span * 0.5, -span * 0.85, span * 1.15, -span * 0.45, span * 0.88, 12);
      ctx.quadraticCurveTo(span * 0.45, 22, 10, 6);
      ctx.fill();
      ctx.stroke();
      // Lower wing
      ctx.beginPath();
      ctx.moveTo(10, 8);
      ctx.bezierCurveTo(span * 0.75, 16, span * 0.82, span * 0.72, span * 0.25, span * 0.58);
      ctx.quadraticCurveTo(10, span * 0.35, 10, 8);
      ctx.fill();
      ctx.stroke();
    } else if (wingId === "kuromi_wings") {
      ctx.fillStyle = "#3b244a";
      ctx.strokeStyle = "#1c1026";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.quadraticCurveTo(span * 0.65, -span * 0.62, span * 0.95, -span * 0.12);
      ctx.quadraticCurveTo(span * 0.68, 4, span * 0.72, span * 0.28);
      ctx.quadraticCurveTo(span * 0.45, 14, span * 0.38, span * 0.34);
      ctx.quadraticCurveTo(span * 0.2, 16, 8, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (wingId === "angel_wings") {
      ctx.fillStyle = "rgba(255, 252, 255, 0.95)";
      ctx.strokeStyle = "#e2d4f0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -10);
      ctx.bezierCurveTo(span * 0.45, -span * 0.75, span * 1.12, -span * 0.5, span * 0.95, span * 0.15);
      ctx.quadraticCurveTo(span * 0.72, span * 0.3, span * 0.55, span * 0.22);
      ctx.quadraticCurveTo(span * 0.42, span * 0.4, span * 0.25, span * 0.3);
      ctx.quadraticCurveTo(12, span * 0.25, 8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function renderFrontAccessories(ctx, anchor, equipped, time, confetti = []) {
  if (anchor) {
    const { headTop, headWidth, headAngleRad, eyeL, eyeR, blushL, blushR, feetCenter, modelHeight } = anchor;

    // 1. Headwear locked to headTop + headAngleRad
    const headId = equipped.head;
    if (headId && headId !== "head_none") {
      ctx.save();
      ctx.translate(headTop.x, headTop.y);
      ctx.rotate(headAngleRad);
      const s = Math.max(headWidth * 0.0085, 0.65);
      ctx.scale(s, s);

      if (headId === "crown") {
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#c98a18";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-34, 8);
        ctx.lineTo(-40, -28);
        ctx.lineTo(-16, -12);
        ctx.lineTo(0, -38);
        ctx.lineTo(16, -12);
        ctx.lineTo(40, -28);
        ctx.lineTo(34, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gems
        for (const [gx, gy, col] of [[0, -14, "#ff5c8a"], [-22, -6, "#72efdd"], [22, -6, "#72efdd"]]) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (headId === "big_bow") {
        ctx.fillStyle = "#ff85b3";
        ctx.strokeStyle = "#b53c6e";
        ctx.lineWidth = 3;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(dir * 26, -34, dir * 56, -24, dir * 48, 8);
          ctx.bezierCurveTo(dir * 42, 22, dir * 16, 14, 0, 4);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = "#ffadd0";
        ctx.beginPath();
        ctx.arc(0, 2, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (headId === "cat_ears") {
        for (const dir of [-1, 1]) {
          ctx.fillStyle = "#46353a";
          ctx.strokeStyle = "#261b1e";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(dir * 22, 16);
          ctx.lineTo(dir * 44, -34);
          ctx.lineTo(dir * 62, 14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffa6c9";
          ctx.beginPath();
          ctx.moveTo(dir * 30, 11);
          ctx.lineTo(dir * 43, -20);
          ctx.lineTo(dir * 54, 10);
          ctx.closePath();
          ctx.fill();
        }
      } else if (headId === "bunny_ears") {
        for (const dir of [-1, 1]) {
          ctx.save();
          ctx.translate(dir * 26, 6);
          ctx.rotate(dir * 0.18);
          ctx.fillStyle = "#fff5f9";
          ctx.strokeStyle = "#d99ab5";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, -34, 14, 42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffb3cf";
          ctx.beginPath();
          ctx.ellipse(0, -32, 7, 28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (headId === "flower_crown") {
        const cols = ["#ff8fab", "#ffd166", "#cdb4db", "#ffafcc", "#a2d2ff"];
        for (let i = -2; i <= 2; i++) {
          const fx = i * 21;
          const fy = Math.abs(i) * 4 - 2;
          ctx.fillStyle = cols[(i + 2) % cols.length];
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#fff3b0";
          ctx.beginPath();
          ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (headId === "witch_hat") {
        ctx.fillStyle = "#2d1d3b";
        ctx.strokeStyle = "#160c1f";
        ctx.lineWidth = 3;
        // Brim
        ctx.beginPath();
        ctx.ellipse(0, 6, 54, 15, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Cone
        ctx.beginPath();
        ctx.moveTo(-28, 4);
        ctx.quadraticCurveTo(-8, -56, 22, -62);
        ctx.quadraticCurveTo(18, -24, 28, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Purple ribbon
        ctx.strokeStyle = "#c77dff";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-27, -1);
        ctx.lineTo(27, -1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Face Accessories (Glasses & Cheek Stickers)
    const faceId = equipped.face;
    if (faceId === "heart_glasses" || faceId === "star_glasses") {
      const midX = (eyeL.x + eyeR.x) * 0.5;
      const midY = (eyeL.y + eyeR.y) * 0.5;
      const eyeDist = Math.hypot(eyeR.x - eyeL.x, eyeR.y - eyeL.y);
      const r = eyeDist * 0.36;
      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(headAngleRad);
      ctx.lineWidth = Math.max(2.5, r * 0.16);
      if (faceId === "heart_glasses") {
        ctx.strokeStyle = "#ff5c93";
        ctx.fillStyle = "rgba(255, 160, 195, 0.22)";
        for (const ox of [-eyeDist * 0.5, eyeDist * 0.5]) {
          drawHeartPath(ctx, ox, r * 0.15, r * 1.25);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = "#f59e0b";
        ctx.fillStyle = "rgba(255, 228, 110, 0.22)";
        for (const ox of [-eyeDist * 0.5, eyeDist * 0.5]) {
          drawStarPath(ctx, ox, 0, 5, r * 1.15, r * 0.58);
          ctx.fill();
          ctx.stroke();
        }
      }
      // Bridge
      ctx.beginPath();
      ctx.moveTo(-eyeDist * 0.16, 0);
      ctx.lineTo(eyeDist * 0.16, 0);
      ctx.stroke();
      ctx.restore();
    } else if (faceId === "cheek_hearts" || faceId === "cheek_stars") {
      const sz = Math.max(headWidth * 0.065, 7);
      for (const pt of [blushL, blushR]) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(headAngleRad);
        if (faceId === "cheek_hearts") {
          ctx.fillStyle = "#ff6b9d";
          drawHeartPath(ctx, 0, 0, sz);
          ctx.fill();
        } else {
          ctx.fillStyle = "#ffd166";
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 1.5;
          drawStarPath(ctx, 0, 0, 5, sz, sz * 0.45);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 3. Floating Props & Companions
    const propId = equipped.prop;
    if (propId && propId !== "prop_none") {
      const px = feetCenter.x + headWidth * 1.18;
      const py = feetCenter.y - modelHeight * 0.44 + Math.sin(time * 2.6) * 8;
      ctx.save();
      ctx.translate(px, py);

      if (propId === "magic_wand") {
        ctx.rotate(-0.25 + Math.sin(time * 2.6) * 0.08);
        ctx.strokeStyle = "#c084fc";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 62);
        ctx.stroke();
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 2.5;
        drawStarPath(ctx, 0, -4, 5, 22, 10);
        ctx.fill();
        ctx.stroke();
      } else if (propId === "balloons") {
        const cols = ["#ff8fab", "#a2d2ff", "#cdb4db"];
        const offsets = [[-16, -24], [14, -18], [0, -38]];
        offsets.forEach(([ox, oy], i) => {
          ctx.strokeStyle = "rgba(120, 90, 140, 0.55)";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, 48);
          ctx.quadraticCurveTo(ox * 0.5, 16, ox, oy + 16);
          ctx.stroke();
          ctx.fillStyle = cols[i];
          ctx.beginPath();
          ctx.ellipse(ox, oy, 16, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.5)";
          ctx.beginPath();
          ctx.ellipse(ox - 5, oy - 7, 4, 6, -0.4, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (propId === "cupcake") {
        ctx.fillStyle = "#ffb3c6";
        ctx.beginPath();
        ctx.moveTo(-18, 8);
        ctx.lineTo(18, 8);
        ctx.lineTo(14, 30);
        ctx.lineTo(-14, 30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff0f6";
        ctx.beginPath();
        ctx.arc(0, 4, 19, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#ff4d6d";
        ctx.beginPath();
        ctx.arc(0, -14, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (propId === "chibi_cat") {
        // Adorable floating pastel kitty
        ctx.fillStyle = "#fff8fb";
        ctx.strokeStyle = "#8e6c88";
        ctx.lineWidth = 2.4;
        // Ears
        for (const d of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(d * 8, -14);
          ctx.lineTo(d * 20, -32);
          ctx.lineTo(d * 22, -6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Head
        ctx.beginPath();
        ctx.ellipse(0, 0, 24, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Eyes + nose
        ctx.fillStyle = "#3b2645";
        ctx.beginPath();
        ctx.arc(-8, -1, 3, 0, Math.PI * 2);
        ctx.arc(8, -1, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff8fab";
        ctx.beginPath();
        ctx.arc(0, 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 4. Celebration Confetti Particles
  for (const p of confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
    ctx.restore();
  }
}

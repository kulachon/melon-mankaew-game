// Texture coordinates are in the source artwork's pixel space (864 wide).
// Keep the painted layers intact. Only the regions that belong to each
// moving mesh are sampled, including underlap behind the collar and skirt.
export function costumeSurface(id, image, melon, file, unsplit) {
  if (!/^(body_base|arm_[lr]|leg_[lr])$/.test(id)) return image;
  const surface = document.createElement("canvas");
  surface.width = image.width;
  surface.height = image.height;
  const ctx = surface.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const right = id.endsWith("_r");
  const erase = path => {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fill(new Path2D(path));
    ctx.restore();
  };
  if (id === "body_base") {
    if (melon) {
      // Follow each scallop instead of carrying frozen strips of tights.
      const hem = file.endsWith("outfit_sailor.png")
        ? "M324 824 Q354 833 396 832 Q431 847 469 833 Q503 834 540 824"
        : file.endsWith("outfit_princess.png")
        ? "M328 824 Q338 840 386 835 Q406 834 421 839 L442 840 Q466 836 487 836 Q521 838 536 824"
        : "M327 819 Q354 851 421 834 Q431 832 441 835 Q504 853 535 819";
      erase(hem + " L545 866 H310 Z");
    } else if (unsplit) {
      // The original floral print extends past the arm cut at both sides.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(247, 790);
      ctx.lineTo(615, 790);
      ctx.lineTo(623, 865);
      ctx.lineTo(238, 865);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(unsplit, 0, 0);
      ctx.restore();
      erase("M517 503 L545 520 L545 529 L523 534 Z");
    }
  } else if (id.startsWith("leg_")) {
    // Exclude disconnected horizontal fragments of the painted hem.
    if (melon) {
      ctx.clearRect(0, 0, right ? 443 : 332, 863);
      ctx.clearRect(right ? 530 : 421, 0, 440, 863);
    } else {
      ctx.clearRect(0, 0, right ? 465 : 328, 1090);
      ctx.clearRect(right ? 535 : 398, 0, 470, 1090);
    }
  } else if (!melon) {
    // Rounded shoulder under the sleeveless collar. Feather into the original
    // art below the armpit while keeping the line on the outside of the arm.
    if (right) { ctx.translate(864,0); ctx.scale(-1,1); }
    ctx.clearRect(284,380,80,145);
    const cap = new Path2D("M292 525 C301 479 304 423 316 409 Q334 382 350 410 C363 440 353 483 341 525 Z");
    const skin = ctx.createLinearGradient(302,460,351,469);
    skin.addColorStop(0,"#ffdaa9");
    skin.addColorStop(.25,"#ffc497");
    skin.addColorStop(.78,"#ffc393");
    skin.addColorStop(1,"#d58d68");
    ctx.fillStyle = skin;
    ctx.fill(cap);
    ctx.lineWidth = 1.65;
    ctx.strokeStyle = "#693b32";
    ctx.stroke(new Path2D("M292 525 C301 479 304 423 316 409 Q334 382 350 410 C363 440 353 483 341 525"));
  }
  return surface;
}

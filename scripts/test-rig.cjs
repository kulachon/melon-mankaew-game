// Optional development check. Uses Playwright and a local Chromium installation.
const {chromium} = require("playwright");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

async function testRig() {
  const {RigEngine} = await import("./rig-engine.js");
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "width:480px;height:560px";
  document.body.append(canvas);
  const snapshot = document.createElement("canvas");
  snapshot.width = 480;
  snapshot.height = 560;
  const ctx = snapshot.getContext("2d", {willReadFrequently: true});
  const queue = new Int32Array(snapshot.width * snapshot.height);

  // Count substantial opaque islands. Decorative head layers are hidden so
  // the veil, earrings and hair cannot mask or mimic a disconnected limb.
  function islands() {
    ctx.clearRect(0,0,480,560);
    ctx.drawImage(canvas,0,0);
    const pixels = ctx.getImageData(0,0,480,560).data;
    const sizes = [];
    for (let k=0; k<queue.length; k++) {
      if (pixels[k*4+3] < 140) continue;
      let n=0, end=1;
      queue[0]=k;
      pixels[k*4+3]=0;
      while (n<end) {
        const v = queue[n++];
        for (const offset of [-480,480,-1,1]) {
          const j = v+offset;
          if (Math.abs(offset)===1 && Math.floor(j/480)!==Math.floor(v/480)) continue;
          if (pixels[4*j+3]>=140) {
            pixels[4*j+3]=0;
            queue[end++]=j;
          }
        }
      }
      if (end>60) sizes.push(end);
    }
    return sizes;
  }

  let engine, checks=0;
  const issues=[];
  for (const base of ["assets/kuromi/parts/","assets/parts/"]) {
    const config = await (await fetch(base+"rig_config.json")).json();
    if (!engine) {
      engine = new RigEngine(canvas, document.createElement("canvas"), config);
      await engine.loadAssets();
    } else await engine.switchConfig(config);

    for (const layer of engine.layers) layer.visible = /^(arm_[lr]|leg_[lr]|body_base)$/.test(layer.id);
    for (const file of ["body_base","outfit_princess","outfit_sailor"]) {
      await engine.setBodyOutfit(base+file+".png");
      for (let pose=0; pose<10; pose++) {
        const angle=[0,45,-15,45,30,4,26,15,12,40][pose];
        const bend=[0,1,-1,1.86,.6,-.25,.3,.2,.2,1.3][pose];
        const side=pose%2?1:-1;
        const params={
          headX:side*15, headY:6, headZ:side*10, bodyX:side*12, breath:.9,
          eyeOpenL:1, eyeOpenR:1, eyeGazeX:0, eyeGazeY:0, mouthOpen:.38,
          mouthForm:.9, browHeight:0, blush:.2,
          armAngleL:pose===3?4:angle, armAngleR:angle, armBendL:pose===3?0:bend, armBendR:bend,
          legAngleL:Math.max(0,side)*11, legAngleR:Math.min(0,side)*11,
          legLiftL:pose%2?.017:0, legLiftR:pose%2?0:.016,
          windForce:side*.75, hairSway:1, physicsStrength:1, jumpOffset:pose===4?.048:0
        };
        for (let i=0; i<15; i++) engine.stepPhysics(.016,params);
        engine.render(params);
        const sizes=islands();
        if (sizes.length!==1 || sizes[0]<30000) issues.push({base,file,pose,sizes});
        checks++;
      }
    }
  }
  return {checks,issues};
}

(async()=>{
  const browser = await chromium.launch({
    executablePath:process.env.CHROME_PATH,
    args:["--enable-unsafe-swiftshader"]
  });
  try {
    const page = await browser.newPage();
    await page.route("http://game.test/**", route=>{
      const name = new URL(route.request().url()).pathname.slice(1);
      if (!name) return route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"});
      const file=path.resolve(root,name);
      if (!file.startsWith(root+path.sep)) return route.abort();
      return route.fulfill({path:file});
    });
    await page.goto("http://game.test/");
    const result=await page.evaluate(testRig);
    console.log(JSON.stringify(result));
    if(result.issues.length) process.exitCode=1;
  } finally {
    await browser.close();
  }
})().catch(error=>{ console.error(error); process.exitCode=1; });

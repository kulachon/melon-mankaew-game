// Usage: node scripts/build-offline.cjs [output.html]
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root,name),"utf8");
const js = name => read(name+".js")
  .replace(/^import [^;]+;\s*/gm,"")
  .replace(/^export /gm,"");
const assets = {};
for (const dir of ["assets", "assets/parts", "assets/kuromi/parts"]) {
  for (const name of fs.readdirSync(path.join(root,dir))) {
    const file = dir + "/" + name;
    if (name === "rig_config.json") assets[file] = JSON.parse(read(file));
    if (!name.endsWith(".png") || name==="master_clean.png") continue;
    if (name.startsWith("_") && name!=="_body_full_unsplit_backup.png") continue;
    assets[file] = "data:image/png;base64," + fs.readFileSync(path.join(root,file)).toString("base64");
  }
}
const body = name => read(name+".html").split("<body>")[1].split("<script type=")[0]
  .replace('href="index.html"','href="#studio"')
  .replace('href="game.html"','href="#game"');
const out = [
  '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>แต่งตัวน้องคนเก่ง • เมล่อน &amp; มันแกว</title></head><body>',
  '<template id="game"><style>',read("game.css"),'</style>',body("game"),'</template>',
  '<template id="studio"><style>',read("styles.css"),'</style>',body("index"),'</template>',
  '<script type="module">',
  'const studio = location.hash === "#studio";',
  'const view = document.getElementById(studio ? "studio" : "game");',
  'document.body.replaceChildren(view.content.cloneNode(true));',
  'addEventListener("hashchange",()=>location.reload());',
  'globalThis.MKML_ASSETS='+JSON.stringify(assets)+';',
  js("resources"),js("costume-mesh"),js("rig-engine"),
  'if (studio) {',js("app"),'} else {',js("sound-fx"),js("game-accessories"),js("question-bank"),js("game"),'}',
  '</script></body></html>'
].join("\n");
const file = process.argv[2] || path.join(root,"MKML_Studio.html");
fs.writeFileSync(file,out);
console.log(file,Buffer.byteLength(out),"bytes");

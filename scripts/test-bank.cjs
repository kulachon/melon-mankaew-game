// Test the bundled game in a new, temporary browser profile.
const assert = require("node:assert/strict");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");
const fs = require("node:fs");
const root=path.resolve(__dirname,"..");
(async()=>{
  const {pointsForQuestion,bankCSV,parseBankCSV,makeDeck}=await import("../question-bank.js");
  const sample=fs.readFileSync(path.join(root,"MKML_Questions.csv"),"utf8");
  const rows=parseBankCSV(sample).added;
  assert.equal(rows.length,5);
  assert.deepEqual([1,2,3].map(l=>[0,1,2,5].map(n=>pointsForQuestion(l,n))),[[2,2,3,3],[3,3,4,4],[4,4,5,5]]);
  const special=[["A",2,'What is "red", in Thai?',"สีแดง","สีดำ","สีขาว","สีเขียว"]];
  assert.deepEqual(parseBankCSV(bankCSV(special)).added,special);
  assert.equal(parseBankCSV(sample,rows).skipped,5);
  assert.throws(()=>parseBankCSV(bankCSV([["A",1,"test","x","x","y","z"]])));
  const draw=makeDeck(rows.slice(0,2));
  for(let i=0;i<10;i++)assert.notEqual(draw().prompt,draw().prompt);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    page.on("dialog",d=>d.accept());
    const click=sel=>page.locator(sel).first().click();
    const text=sel=>page.locator(sel).textContent();
    const shot=async name=>{if(process.env.MKML_SHOTS) await page.screenshot({path:name+".png",fullPage:true})};
    const stars=async()=>Number(await text("#star-count"));
    const prize=async()=>Number((await text("#q-reward")).trim());
    await page.goto(pathToFileURL(path.join(root,"MKML_Studio.html")).href);
    await page.waitForSelector(".choice-btn");
    await shot("default-quiz");
    for(const l of [2,3,1]) {
      await page.selectOption("#level-pills",String(l));
      assert.equal(await prize(),l+1);
    }
    await click("#bank-open");
    await shot("bank-empty");
    const csv=path.join(root,"MKML_Questions.csv");
    await page.setInputFiles("#bank-file",csv);
    await page.waitForSelector("#bank-list button");
    await page.setInputFiles("#bank-file",csv);
    await page.waitForFunction(()=>document.querySelector("#bank-status").textContent.includes("ข้ามข้อซ้ำ 5"));
    await shot("bank-loaded");
    await click("#bank-play");
    const seen=new Set();
    let total=30;
    for (let i=0;i<5;i++){
      const prompt=await text("#q-prompt");
      const row=rows.find(r=>r[2]===prompt);
      assert.ok(row);
      seen.add(prompt);
      const buttons=page.locator(".choice-btn");
      const choices=await buttons.allTextContents();
      assert.equal(new Set(choices).size,4);
      const correct=choices.indexOf(row[3]);
      assert.ok(correct>=0);
      assert.equal(await prize(),row[1]+1+(i===2||i===4?1:0));
      if(i===2){
        await buttons.nth((correct+1)%4).click();
        assert.equal(await prize(),row[1]+1);
      }
      total+=row[1]+1+(i===4?1:0);
      await buttons.nth(correct).click();
      assert.equal(await stars(),total);
      await page.waitForTimeout(1080);
    }
    assert.equal(seen.size,5);
    assert.equal(await stars(),total+15);
    console.log("Five unique questions, retry, streak, round bonus OK",total+15);
    await click("[data-topic=add]");
    assert.equal(await prize(),2);
    await page.setViewportSize({width:390,height:844});
    await shot("phone-quiz");
    await click("#bank-open");
    await click("#bank-new");
    for(const [key,value] of Object.entries({group:"ภาษาอังกฤษ",prompt:"What is red?",answer:"สีแดง",wrong1:"สีชมพู",wrong2:"สีส้ม",wrong3:"สีเขียว"})){
      await page.fill('#bank-form [name="'+key+'"]',value);
    }
    await page.press("#bank-form textarea","1");
    assert.equal(await stars(),total+15);
    await shot("phone-form");
    await click("#bank-save");
    await click("#bank-list button");
    await page.fill("#bank-form textarea","Red แปลว่าอะไร");
    await click("#bank-save");
    const download=page.waitForEvent("download");
    await click("#bank-export");
    const file=await (await download).path();
    assert.equal(parseBankCSV(fs.readFileSync(file,"utf8")).added.length,6);
    await click("#bank-play");
    assert.equal(await text("#q-prompt"),"Red แปลว่าอะไร");
    await shot("phone-bank");
    await page.reload();
    await page.waitForSelector(".choice-btn");
    assert.equal(await stars(),total+15);
    await click("#bank-open");
    await page.selectOption("#bank-group","ภาษาอังกฤษ");
    assert.equal(await page.locator("#bank-list>div").count(),1);
    await click("#bank-list button:last-child");
    assert.equal(await page.locator("#bank-list>div").count(),5);
    assert.deepEqual(errors,[]);
    console.log("Import, create, edit, export, persistence and delete OK");
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

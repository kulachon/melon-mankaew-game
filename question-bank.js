// Local question sets, independent of the player's wardrobe and balance.
const BANK_KEY = "mkml_question_bank_v1";
const columns = ["ชุดข้อสอบ","ระดับ","คำถาม","คำตอบที่ถูก","ตัวเลือกผิด 1","ตัวเลือกผิด 2","ตัวเลือกผิด 3"];
const examples = [
  ["ทบทวนคณิต",1,"18 + 7 เท่ากับเท่าไร","25","24","26","27"],
  ["ทบทวนคณิต",1,"มีดินสอ 30 แท่ง แจกไป 12 แท่ง เหลือกี่แท่ง","18","17","22","20"],
  ["ทบทวนคณิต",2,"สมุดราคาเล่มละ 15 บาท ซื้อ 6 เล่ม ต้องจ่ายกี่บาท","90","60","75","105"],
  ["ทบทวนคณิต",2,"แบ่งส้ม 72 ผล ใส่ถุงเท่า ๆ กัน 8 ถุง ถุงละกี่ผล","9","6","7","8"],
  ["ทบทวนคณิต",3,"เมล่อนมีเงิน 150 บาท ซื้อขนม 3 ชิ้น ชิ้นละ 25 บาท เหลือเงินกี่บาท","75","65","85","125"],
];

export function pointsForQuestion(level, priorStreak) {
  return [0, 2, 3, 4][level] + (priorStreak >= 2 ? 1 : 0);
}

function shuffleBank(values) {
  const copy = values.slice();
  for (let i=copy.length-1; i>0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}

// A round has five questions. Exhaust a set before recycling it.
export function makeDeck(rows) {
  if (!rows.length) throw new Error("ชุดนี้ยังไม่มีข้อสอบ");
  let queue = [], previous;
  return () => {
    if (!queue.length) {
      queue = shuffleBank(rows);
      if (queue.length > 1 && queue.at(-1) === previous) queue.unshift(queue.pop());
    }
    previous = queue.pop();
    const [group,level,prompt,answer,...wrong] = previous;
    return {group, level, prompt, answer, choices:shuffleBank([answer,...wrong]), isWord:true, custom:true};
  };
}

const formula = /^[=+\-@\t\r]/;
export function bankCSV(rows = examples) {
  const escapeCell = value => {
    const s=String(value);
    // Escape spreadsheet formulas without changing numeric answers.
    const safe = (formula.test(s) && !/^-\d+(\.\d+)?$/.test(s)) || s.startsWith("'") ? "'"+s : s;
    return '"' + safe.replaceAll('"','""') + '"';
  };
  return "\ufeff" + [columns,...rows].map(r=>r.map(escapeCell).join(",")).join("\r\n") + "\r\n";
}

function normalizeRow(fields) {
  if (fields.length !== 7) throw new Error("ต้องมี 7 คอลัมน์ตามไฟล์ตัวอย่าง");
  const row = fields.map(v=>String(v).trim().replace(/\s+/g," "));
  if (row.some(v=>!v)) throw new Error("กรอกชื่อชุด ระดับ คำถาม และตัวเลือกให้ครบ");
  if (!/^[123]$/.test(row[1])) throw new Error("ระดับต้องเป็น 1, 2 หรือ 3");
  row[1] = Number(row[1]);
  if (row[0].length > 40 || row[2].length > 240 || row.slice(3).some(v=>v.length>60))
    throw new Error("ชื่อชุดไม่เกิน 40 ตัวอักษร คำถามไม่เกิน 240 และคำตอบไม่เกิน 60");
  if (new Set(row.slice(3)).size !== 4) throw new Error("ตัวเลือกทั้ง 4 ต้องไม่ซ้ำกัน");
  return row;
}

const bankKey = r => JSON.stringify([r[0],r[2]]);
export function parseBankCSV(text, existing = []) {
  const data = text.replace(/^\ufeff/,"").replace(/\r\n?/g,"\n");
  const records=[];
  let row=[], value="", quoted=false, closed=false;
  const delim = data.split("\n",1)[0].includes(";") ? ";" : ",";
  for (let i=0; i<=data.length; i++) {
    const c = data[i] ?? "\n";
    if (quoted) {
      if (c==='"' && data[i+1]==='"') { value+='"'; i++; }
      else if (c==='"') { quoted=false; closed=true; }
      else value+=c;
    } else if (c===delim || c==="\n") {
      row.push(/^'[=+\-@']/.test(value) ? value.slice(1) : value);
      closed=false; value="";
      if (c==="\n") {
        if (row.some(v=>v.trim())) records.push(row);
        row=[];
      }
    } else if (closed || (c==='"' && value)) {
      throw new Error("เครื่องหมายคำพูดผิดรูปแบบที่แถว "+(records.length+1));
    } else if (c==='"') quoted=true;
    else value+=c;
  }
  if (quoted) throw new Error("เครื่องหมายคำพูดในไฟล์ไม่ครบคู่");
  if (records.shift()?.map(s=>s.trim()).join("|") !== columns.join("|"))
    throw new Error("หัวตารางไม่ตรง กรุณาใช้ไฟล์ตัวอย่างแล้วบันทึกเป็น CSV UTF-8");
  if (!records.length) throw new Error("ยังไม่มีข้อสอบในไฟล์");
  const seen=new Map(existing.map(r=>[bankKey(r),r]));
  const added=[];
  let skipped=0;
  records.forEach((fields,i)=>{
    try {
      const item=normalizeRow(fields), key=bankKey(item);
      if (seen.has(key)) {
        if (JSON.stringify(item)!==JSON.stringify(seen.get(key))) throw new Error("คำถามนี้มีอยู่ในชุดแล้ว แต่ระดับหรือตัวเลือกต่างกัน กรุณาแก้ไขในคลัง");
        skipped++;
      } else {
        seen.set(key,item); added.push(item);
      }
    } catch(error) { throw new Error("แถว "+(i+2)+" • "+error.message); }
  });
  return {added,skipped};
}

export function setupBank(onPlay) {
  const el = id => document.getElementById(id);
  const dialog=el("bank-dialog"), group=el("bank-group"), form=el("bank-form");
  const status=el("bank-status"), list=el("bank-list"), play=el("bank-play");
  const fieldNames=["group","level","prompt","answer","wrong1","wrong2","wrong3"];
  const input = key => form.elements.namedItem(key);
  let rows=[], editing=-1, limit=30, readOnly=false;
  const tell = (msg,error=false)=>{
    status.textContent=msg;
    status.classList.toggle("error",error);
  };
  try {
    rows=JSON.parse(localStorage.getItem(BANK_KEY) || "[]").map(normalizeRow);
  } catch {
    readOnly=true;
    tell("เปิดคลังไม่ได้ กรุณาตรวจสิทธิ์บันทึกข้อมูลของเบราว์เซอร์",true);
  }
  const commit = next => {
    if (readOnly) throw new Error("เปิดคลังเดิมไม่ได้ จึงยังบันทึกทับไม่ได้");
    try { localStorage.setItem(BANK_KEY,JSON.stringify(next)); }
    catch { throw new Error("บันทึกไม่ได้ โปรดตรวจพื้นที่ว่างและสิทธิ์บันทึกของเบราว์เซอร์"); }
    rows=next;
  };
  const selected=()=>rows.filter(r=>r[0]===group.value);
  function resetForm() {
    editing=-1;
    form.reset();
    input("group").value=group.value || "ชุดของฉัน";
    el("bank-save").textContent="บันทึกข้อสอบ";
    el("bank-cancel").hidden=true;
  }
  function showForm(index=-1) {
    resetForm();
    editing=index;
    if (index>=0) {
      fieldNames.forEach((key,i)=>input(key).value=rows[index][i]);
      el("bank-save").textContent="บันทึกการแก้ไข";
    }
    el("bank-cancel").hidden=false;
    form.hidden=false;
    input("prompt").focus();
  }
  function refresh(preferred=group.value) {
    const groups = [...new Set(rows.map(r=>r[0]))];
    group.replaceChildren(...groups.map(name=>new Option(name,name)));
    if (groups.includes(preferred)) group.value=preferred;
    const items=selected();
    group.disabled=play.disabled=el("bank-export").disabled=!items.length;
    if (!items.length) group.add(new Option("ยังไม่มีชุดข้อสอบ",""));
    el("bank-count").textContent=items.length
      ? items.length+" ข้อในชุดนี้ • "+(items.length<5?"เล่นครบทุกข้อแล้วสุ่มซ้ำจนครบ 5 ข้อ":"สุ่มครั้งละ 5 ข้อ")
      : "เริ่มจากเพิ่มคำถาม หรือนำเข้าไฟล์ตัวอย่างเพื่อทดลองเล่น";
    list.replaceChildren();
    const fragment=document.createDocumentFragment();
    let n=0;
    for (let i=0; i<rows.length && n<limit; i++) {
      const item=rows[i];
      if(item[0]!==group.value) continue;
      const line=document.createElement("div"), label=document.createElement("div");
      const note=document.createElement("small");
      label.textContent=(++n)+". "+item[2];
      note.textContent="ระดับ "+item[1]+"  ·  เฉลย "+item[3];
      label.append(note);
      const edit=document.createElement("button"), remove=document.createElement("button");
      edit.textContent="แก้ไข"; remove.textContent="ลบ";
      edit.onclick=()=>showForm(i);
      remove.onclick=()=>{
        if (!confirm("ลบคำถามนี้ออกจากคลัง?\n"+item[2])) return;
        try {
          commit(rows.filter((_,j)=>j!==i));
          refresh(); tell("ลบข้อสอบแล้ว");
        } catch(e) { tell(e.message,true); }
      };
      line.append(label,edit,remove); fragment.append(line);
    }
    list.append(fragment);
    el("bank-more").hidden=items.length<=limit;
    form.hidden=!!items.length;
    resetForm();
    el("bank-new").hidden=!items.length;
  }
  el("bank-open").onclick=()=>{
    limit=30;
    if(!readOnly) tell("");
    refresh();
    dialog.showModal();
    dialog.scrollTop=0;
  };
  el("bank-close").onclick=()=>dialog.close();
  group.onchange=()=>{ limit=30; refresh(); tell(""); };
  el("bank-new").onclick=()=>showForm();
  el("bank-cancel").onclick=()=>{ resetForm(); form.hidden=true; tell(""); };
  el("bank-more").onclick=()=>{ limit+=30; refresh(); };
  form.onsubmit=e=>{
    e.preventDefault();
    try {
      const item=normalizeRow(fieldNames.map(key=>input(key).value));
      if (rows.some((r,i)=>i!==editing && bankKey(r)===bankKey(item))) throw new Error("มีคำถามนี้ในชุดแล้ว");
      const next=rows.slice();
      next[editing<0 ? next.length : editing]=item;
      commit(next);
      refresh(item[0]);
      tell("บันทึกแล้ว • "+item[0]+" มี "+selected().length+" ข้อ");
    } catch(error) { tell(error.message,true); status.scrollIntoView({block:"nearest"}); }
  };
  play.onclick=()=>{
    if (!selected().length) return;
    dialog.close();
    onPlay(group.value,makeDeck(selected()));
  };
  function download(name,data) {
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([data],{type:"text/csv;charset=utf-8"}));
    a.download=name; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  el("bank-template").onclick=()=>download("MKML_Questions.csv",bankCSV());
  el("bank-export").onclick=()=>download("MKML_Bank.csv",bankCSV(rows));
  const file=el("bank-file");
  el("bank-import").onclick=()=>file.click();
  file.onchange=async()=>{
    const source=file.files[0];
    if (!source) return;
    file.value="";
    try {
      const {added,skipped}=parseBankCSV(await source.text(),rows);
      if (added.length) { commit(rows.concat(added)); refresh(added[0][0]); }
      tell("เพิ่ม "+added.length+" ข้อ • ข้ามข้อซ้ำ "+skipped+" ข้อ");
    } catch(error) { tell("ไม่นำเข้าไฟล์นี้ • "+error.message,true); }
  };
  return dialog;
}

// Sổ Thắc Mắc – phần chạy chính. Không cần Claude, không cần máy chủ riêng.
import firebaseConfig from "./firebase-config.js";

const CATS = [
  ["lich-su","Lịch sử",18],["van-hoa","Văn hóa – Phong tục",330],["tam-linh","Tôn giáo – Tâm linh",45],
  ["dia-ly","Địa lý – Du lịch",165],["khoa-hoc","Khoa học – Tự nhiên",200],["suc-khoe","Sức khỏe – Y học",0],
  ["am-thuc","Ẩm thực – Nấu ăn",30],["ngoai-ngu","Ngôn ngữ – Ngoại ngữ",265],["tien-bac","Tiền bạc – Kinh tế",130],
  ["phap-luat","Pháp luật – Thủ tục",220],["cong-nghe","Công nghệ – Máy tính",190],["tam-ly","Tâm lý – Các mối quan hệ",300],
  ["nghe-thuat","Văn học – Nghệ thuật",282],["gia-dinh","Gia đình – Con cái",350],["nha-cua","Nhà cửa – Mẹo vặt",58],
  ["cong-viec","Công việc – Văn phòng",240],["khac","Khác",210]
];
const CAT = Object.fromEntries(CATS.map(([id,name,h]) => [id,{id,name,h}]));

// Từ khóa để tự xếp mục (viết không dấu).
const KEYS = {
  "lich-su":"lich su|trieu dai|nha nguyen|nha tran|nha ly|nha le|nha ho|vua|hoang de|chien tranh|khang chien|cach mang|the ky|co dai|trung dai|thoi bac thuoc|dien bien phu|ai la nguoi|nam bao nhieu|di tich|history|dynasty",
  "van-hoa":"van hoa|phong tuc|tap quan|tet|le hoi|truyen thong|cuoi hoi|dam cuoi|dam gio|ao dai|li xi|ly xi|ca dao|tuc ngu|culture|tradition",
  "tam-linh":"phat|chua|den tho|tho cung|cung ram|mung mot|ram|tam linh|ton giao|thien chua|cong giao|dao|phong thuy|tu vi|cung hoang dao|xem boi|ma quy|ong tao|than tai|ngay ram",
  "dia-ly":"dia ly|tinh nao|thanh pho|quoc gia|nuoc nao|thu do|nui|song|bien|dao|chau|khi hau|du lich|ban do|vinh|thac|sa mac",
  "khoa-hoc":"khoa hoc|vat ly|hoa hoc|sinh hoc|vu tru|hanh tinh|mat troi|mat trang|trai dat|dong dat|set|cau vong|nguyen tu|dong vat|thuc vat|khung long|ngoi sao|troi|nuoc soi|tu truong|tien hoa",
  "suc-khoe":"suc khoe|benh|thuoc|bac si|dau dau|dau bung|sot|ho|cam cum|vitamin|giam can|an kieng|giac ngu|mat ngu|tieu hoa|huyet ap|tieu duong|vac xin|vacxin|tiem|ung thu|da day|co the|mat|rang",
  "am-thuc":"nau|mon an|cach lam|banh|pho|che|bun|cong thuc|gia vi|nuoc mam|ca phe|tra sua|trai cay|an gi|thuc an|do an|am thuc|uop|chien|xao|luoc|hap",
  "ngoai-ngu":"tieng anh|tieng trung|tieng han|tieng nhat|tieng phap|tieng duc|ngu phap|tu vung|phat am|nghia la gi|dich|chu han|ielts|toeic|hsk|topik|jlpt|english|grammar|vocabulary|thi hien tai|qua khu",
  "tien-bac":"tien|lai suat|ngan hang|tiet kiem|dau tu|vang|chung khoan|co phieu|kinh te|lam phat|ty gia|ti gia|bao hiem nhan tho|vay|no|the tin dung|crypto|bitcoin",
  "phap-luat":"luat|phap luat|thu tuc|giay to|can cuoc|cccd|ho chieu|cong chung|hop dong|xu phat|phat nguoi|bang lai|so do|so hong|ho khau|tam tru|khai sinh|ket hon|ly hon|thua ke|toa an|nghi dinh",
  "cong-nghe":"may tinh|dien thoai|phan mem|ung dung|app|wifi|internet|excel|word|powerpoint|windows|android|iphone|mat khau|email|gmail|zalo|facebook|tri tue nhan tao|chatgpt|claude|virus|sac pin",
  "tam-ly":"tam ly|cam xuc|buon|lo au|stress|cang thang|tu tin|tinh cach|giao tiep|ban be|tinh yeu|nguoi yeu|chia tay|hanh vi|dong luc|thoi quen|tram cam",
  "nghe-thuat":"tho|truyen|tieu thuyet|sach|nhac|bai hat|ca si|phim|dien vien|hoi hoa|tranh|nha tho|nha van|tac gia|van hoc|kich|mua",
  "gia-dinh":"con cai|em be|tre em|tre so sinh|nuoi day|day con|bo me|ong ba|gia dinh|mang thai|co bau|me bau|hon nhan|vo chong|nha chong|thong gia",
  "nha-cua":"nha cua|don dep|giat|tay vet|vet ban|meo vat|sua chua|cay canh|trong cay|noi that|dien nuoc|bep|tu lanh|may giat|kien|gian|muoi",
  "cong-viec":"cong viec|van phong|sep|dong nghiep|luong|bhxh|bao hiem xa hoi|hoa don|phong van|xin viec|cv|ke toan|nhan su|cuoc hop|nghi phep|hop dong lao dong|thue tncn|thue thu nhap"
};
const KEY_RE = Object.fromEntries(Object.entries(KEYS).map(([k,v]) => [k, new RegExp(`(^|[^a-z0-9])(${v})(?=$|[^a-z0-9])`, "g")]));
const DAY = 86400000;
const LOCAL_KEY = "so-thac-mac-v1";

const S = { notes: [], view: "all", cat: null, q: "", revealed: false, reviewedToday: 0, user: null, cloudReady: false };
let cloud = null, installEvt = null;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fold = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D").toLowerCase();
const now = () => Date.now();
const newId = () => "n" + now().toString(36) + Math.random().toString(36).slice(2,7);
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.hidden=false; clearTimeout(toast._t); toast._t=setTimeout(()=>t.hidden=true,2800); }
function catChip(id){ const c=CAT[id]||CAT.khac; return `<span class="chip" style="--h:${c.h}">${esc(c.name)}</span>`; }
function isDue(n){ if(n.status!=="done"||!n.a) return false; if(!n.lastReviewed) return true; return now()-n.lastReviewed >= Math.pow(2, n.streak||0)*DAY; }
function guessCat(text){
  const t = " " + fold(text) + " "; let best="khac", score=0;
  for(const [k,re] of Object.entries(KEY_RE)){ const m = t.match(re); const s = m ? m.length : 0; if(s>score){ score=s; best=k; } }
  return best;
}

/* ---------- tìm kiếm không dấu + tô vàng ---------- */
function terms(){ return fold(S.q).split(/\s+/).filter(Boolean); }
function hl(text){
  const t = terms(); text = String(text ?? "");
  if(!t.length) return esc(text);
  let norm = "", map = [];
  for(let i=0;i<text.length;i++){ for(const ch of fold(text[i])){ norm += ch; map.push(i); } }
  const on = new Array(text.length).fill(false);
  for(const w of t){ let p = norm.indexOf(w); while(p>-1){ for(let k=p;k<p+w.length;k++) on[map[k]]=true; p = norm.indexOf(w,p+1);} }
  let out="", open=false;
  for(let i=0;i<text.length;i++){ if(on[i]&&!open){out+="<mark>";open=true;} if(!on[i]&&open){out+="</mark>";open=false;} out+=esc(text[i]); }
  return out + (open?"</mark>":"");
}
function matches(n){ const t=terms(); if(!t.length) return true; const hay = fold([n.q,n.a,(n.tags||[]).join(" "),(CAT[n.cat]||CAT.khac).name].join(" ")); return t.every(w=>hay.includes(w)); }

/* ---------- lưu trữ ---------- */
const readLocal = () => { try{ return JSON.parse(localStorage.getItem(LOCAL_KEY)||"[]"); }catch{ return []; } };
const writeLocal = a => { try{ localStorage.setItem(LOCAL_KEY, JSON.stringify(a)); }catch{} };
const useCloud = () => cloud && cloud.signedIn();

async function save(n){
  n.updated = now();
  const i = S.notes.findIndex(x=>x.id===n.id); if(i>-1) S.notes[i]=n; else S.notes.push(n);
  render();
  try{
    if(useCloud()) await cloud.put(n);
    else writeLocal(S.notes);
  }catch{ toast("Chưa lưu được lên kho, hãy kiểm tra mạng."); }
}
async function remove(id){
  S.notes = S.notes.filter(x=>x.id!==id); render();
  try{ if(useCloud()) await cloud.del(id); else writeLocal(S.notes); toast("Đã xóa ghi chú"); }
  catch{ toast("Chưa xóa được, hãy thử lại."); }
}

async function boot(){
  try{ const d=new Date(); const t=d.toLocaleDateString("vi-VN",{weekday:"long",day:"numeric",month:"long",year:"numeric"}); $("#today").textContent = t.charAt(0).toUpperCase()+t.slice(1); }catch{}
  S.notes = readLocal();
  render();
  if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
  if(!firebaseConfig || !firebaseConfig.apiKey){ setSync("Lưu trên máy này (chưa bật đồng bộ)"); renderAcct(); return; }
  setSync("Đang kết nối kho đồng bộ…");
  try{
    cloud = await import("./cloud.js").then(m => m.startCloud(firebaseConfig, {
      onUser: async u => {
        S.user = u; S.cloudReady = true; renderAcct();
        if(!u){ S.notes = readLocal(); setSync("Lưu trên máy này · đăng nhập để đồng bộ"); render(); return; }
        setSync("Đang tải ghi chú…");
        const local = readLocal();
        if(local.length){ for(const n of local){ try{ await cloud.put(n); }catch{} } writeLocal([]); toast(`Đã đưa ${local.length} ghi chú trên máy này vào tài khoản`); }
      },
      onNotes: (list, meta) => { S.notes = list; setSync(meta.fromCache ? "Đang ngoại tuyến · sẽ tự đồng bộ khi có mạng" : "Đã đồng bộ mọi máy"); render(); },
      onError: () => setSync("Không đọc được kho. Kiểm tra lại cài đặt Firebase.")
    }));
  }catch{ setSync("Không kết nối được kho đồng bộ, đang lưu trên máy này"); renderAcct(); }
}
function setSync(t){ $("#sync").textContent = t; }
function renderAcct(){
  const el = $("#acct");
  const inst = installEvt ? `<button class="btn small" id="install">Cài thành app</button>` : "";
  if(!cloud){ el.innerHTML = inst; return; }
  el.innerHTML = inst + (S.user
    ? `<span>${esc(S.user.email)}</span><button class="btn small ghost" id="signout">Đăng xuất</button>`
    : `<button class="btn small primary" id="signin">Đăng nhập Google để đồng bộ</button>`);
}

/* ---------- tra cứu miễn phí ---------- */
async function wikiLookup(q){
  const api = "https://vi.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=1&srsearch=" + encodeURIComponent(q);
  const s = await fetch(api).then(r=>r.json());
  const hit = s?.query?.search?.[0]; if(!hit) return null;
  const sum = await fetch("https://vi.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(hit.title.replace(/ /g,"_"))).then(r=>r.json());
  return { title: sum.title || hit.title, text: sum.extract || "", url: sum?.content_urls?.desktop?.page || ("https://vi.wikipedia.org/wiki/" + encodeURIComponent(hit.title)) };
}
const googleUrl = q => "https://www.google.com/search?q=" + encodeURIComponent(q);
const translateUrl = t => "https://translate.google.com/?sl=auto&tl=vi&op=translate&text=" + encodeURIComponent(t);

// Kiểm chính tả bằng LanguageTool (miễn phí, không cần tài khoản).
async function grammarCheck(text){
  const body = new URLSearchParams({ text: text.slice(0, 15000), language: "auto" });
  const r = await fetch("https://api.languagetool.org/v2/check", { method:"POST", body });
  if(r.status===429) throw new Error("busy");
  if(!r.ok) throw new Error("fail");
  const j = await r.json();
  const ms = (j.matches||[]).filter(m=>m.replacements?.length || m.message);
  let corrected = text;
  const changes = [];
  for(const m of [...ms].sort((a,b)=>b.offset-a.offset)){
    const from = text.substr(m.offset, m.length);
    const to = m.replacements?.[0]?.value;
    changes.unshift({ from, to: to ?? "", why: m.message });
    if(to!=null) corrected = corrected.slice(0,m.offset) + to + corrected.slice(m.offset+m.length);
  }
  return { language: j.language?.name || "", corrected, changes };
}

/* ---------- vẽ màn hình ---------- */
function render(){
  const list = S.notes.filter(matches);
  const byCat = {}; for(const n of list){ const c=CAT[n.cat]?n.cat:"khac"; byCat[c]=(byCat[c]||0)+1; }
  const todo = list.filter(n=>n.status!=="done").length, due = S.notes.filter(isDue).length;
  const tabs = [["all","Tất cả",list.length],["todo","Chưa tìm hiểu",todo],["review","Ôn lại",due],["lang","Kiểm ngoại ngữ",null]];
  $("#tabs").innerHTML = tabs.map(([v,l,n])=>`<button class="tab" data-view="${v}" aria-pressed="${S.view===v}">${l}${n!=null?` <span class="n">${n}</span>`:""}</button>`).join("");
  const isHome = S.view==="all" && !S.cat && !S.q;
  const showRail = !isHome && (S.view==="all"||S.view==="todo");
  $("#rail").hidden = !showRail;
  $("main .wrap").classList.toggle("single", !showRail);
  if(showRail){
    $("#rail").innerHTML = `<h2>Các mục</h2><button class="cat" data-cat="" aria-pressed="${!S.cat}"><span class="dot all"></span>Mọi mục<span class="n">${list.length}</span></button>` +
      CATS.map(([id,name,h])=>`<button class="cat" data-cat="${id}" aria-pressed="${S.cat===id}"><span class="dot" style="--h:${h}"></span>${esc(name)}<span class="n">${byCat[id]||""}</span></button>`).join("");
  }
  $("#fab").hidden = S.view==="lang"||S.view==="review";
  const f = $("#feed");
  if(S.view==="review") return renderReview(f);
  if(S.view==="lang") return renderLang(f);
  renderList(f, list);
}
const hasSpeech = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
function quickBox(){
  return `<div class="quick">
    <textarea id="quickq" rows="2" placeholder="Bạn đang thắc mắc điều gì? Gõ vào đây rồi bấm Enter để lưu ngay."></textarea>
    <div class="row"><span class="hint">Sổ tự xếp vào mục phù hợp, sửa lại sau cũng được.</span>
    ${hasSpeech?`<button class="btn mic" id="mic" type="button" data-on="false">Nói</button>`:""}
    <button class="btn primary" id="quicksave" type="button">Lưu thắc mắc</button></div></div>`;
}
const EXAMPLES = [
  {q:"Vì sao Tết Nguyên Đán lại có tục lì xì?",a:"Đồng tiền đựng trong bao đỏ mang ý chúc may mắn, bình an cho năm mới…",cat:"van-hoa",status:"done",tags:["Tết","phong tục"]},
  {q:"Khi nào dùng “much”, khi nào dùng “many”?",a:"",cat:"ngoai-ngu",status:"todo",tags:["tiếng Anh"]}
];
function noteCard(n, ex){
  const tags=(n.tags||[]).map(t=>`<span class="tag">#${hl(t)}</span>`).join(" ");
  const tagName = ex ? "div" : "button";
  return `<${tagName} class="note${ex?" example":""}" ${ex?"":`data-id="${n.id}"`}>
    <div class="q">${hl(n.q)}</div>
    ${n.a?`<div class="a">${hl(n.a)}</div>`:""}
    <div class="foot">${ex?'<span class="pill ex">Ví dụ</span>':""}${n.status==="done"?'<span class="pill done">Đã hiểu</span>':'<span class="pill todo">Chưa tìm hiểu</span>'}
    ${catChip(n.cat)} ${tags}</div></${tagName}>`;
}
function greeting(){
  const h = new Date().getHours();
  return h<11 ? "Chào buổi sáng" : h<13 ? "Chào buổi trưa" : h<18 ? "Chào buổi chiều" : "Chào buổi tối";
}
function spotlight(){
  const done = S.notes.filter(n=>n.status==="done" && n.a);
  if(!done.length) return null;
  const day = Math.floor(now()/DAY);
  return [...done].sort((a,b)=>String(a.id).localeCompare(String(b.id)))[day % done.length];
}
function renderHome(f){
  const byCat = {}; for(const n of S.notes){ const c=CAT[n.cat]?n.cat:"khac"; byCat[c]=(byCat[c]||0)+1; }
  const sp = spotlight();
  const recent = [...S.notes].sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,6);
  const todo = S.notes.filter(n=>n.status!=="done").length;
  const hello = `<div class="hello"><span class="eyebrow">${greeting()}</span>
    <h2>Hôm nay bạn đang thắc mắc điều gì?</h2>
    <p>${S.notes.length ? `Sổ đang giữ ${S.notes.length} điều bạn từng tò mò${todo?`, trong đó ${todo} câu còn chờ bạn tìm hiểu`:""}.` : "Ghi lại mọi câu hỏi chợt đến, để không bao giờ quên điều mình muốn biết."}</p></div>`;
  const spot = sp ? `<div class="section-title"><h2>Một điều đáng nhớ hôm nay</h2></div>
    <div class="spot"><span class="label">${esc((CAT[sp.cat]||CAT.khac).name)}</span><div class="q">${esc(sp.q)}</div><div class="a">${esc(sp.a)}</div>
    <div class="row"><button class="btn small" data-open="${sp.id}">Đọc đầy đủ</button></div></div>` : "";
  const shelfCats = CATS.filter(([id])=>id!=="khac" || byCat.khac);
  const shelf = `<div class="section-title"><h2>Kệ kiến thức</h2><span class="meta">${shelfCats.length} mục</span></div>
    <div class="shelf">${shelfCats.map(([id,name,h])=>`<button data-shelf="${id}" style="--h:${h}"><span class="name">${esc(name)}</span><span class="count">${byCat[id]?`${byCat[id]} ghi chú`:"Chưa có ghi chú"}</span></button>`).join("")}</div>`;
  const rec = S.notes.length
    ? `<div class="section-title"><h2>Mới ghi gần đây</h2><span class="meta">${S.notes.length} ghi chú</span></div>` + recent.map(n=>noteCard(n)).join("")
    : `<div class="section-title"><h2>Ví dụ để bạn hình dung</h2></div>` + EXAMPLES.map(n=>noteCard(n,true)).join("");
  f.innerHTML = hello + quickBox() + spot + rec + shelf + footer();
}
function renderList(f, list){
  if(S.view==="all" && !S.cat && !S.q) return renderHome(f);
  if(S.view==="todo") list = list.filter(n=>n.status!=="done");
  if(S.cat && !S.q) list = list.filter(n=>(CAT[n.cat]?n.cat:"khac")===S.cat);
  list = [...list].sort((a,b)=>(b.updated||0)-(a.updated||0));
  const title = S.q ? `Kết quả cho “${esc(S.q)}”` : S.view==="todo" ? "Chưa tìm hiểu" : S.cat ? esc(CAT[S.cat].name) : "Tất cả ghi chú";
  let body;
  if(!S.notes.length){
    body = `<div class="empty"><strong>Sổ còn trống.</strong> Gõ thắc mắc đầu tiên vào ô bên trên. Đây là hai ghi chú ví dụ để bạn hình dung, chúng sẽ biến mất khi bạn có ghi chú thật:</div>` + EXAMPLES.map(n=>noteCard(n,true)).join("");
  } else if(!list.length){
    body = `<div class="empty">${S.q?`Không tìm thấy ghi chú nào có “${esc(S.q)}”. Bấm <strong>+ Ghi thắc mắc</strong> để ghi câu này lại.`:"Mục này chưa có ghi chú nào."}</div>`;
  } else body = list.map(n=>noteCard(n)).join("");
  f.innerHTML = (S.q?"":quickBox()) + `<div class="feedhead"><h2>${title}</h2><span class="meta">${list.length} ghi chú</span></div>` + body + footer();
}
function footer(){
  return `<footer class="foot"><span>${S.notes.length} ghi chú · ${S.notes.filter(n=>n.status!=="done").length} chưa tìm hiểu</span>
  ${S.notes.length?`<button class="btn small ghost" id="export" type="button">Xuất file sao lưu</button>`:""}
  <button class="btn small ghost" id="import" type="button">Nhập file sao lưu</button></footer>`;
}

/* ---------- ôn lại ---------- */
function renderReview(f){
  const done = S.notes.filter(n=>n.status==="done"&&n.a);
  const due = done.filter(isDue).sort((a,b)=>(a.lastReviewed||0)-(b.lastReviewed||0));
  const head = `<div class="feedhead"><h2>Ôn lại cho nhớ</h2><span class="meta">${due.length} câu đến hạn · đã ôn ${S.reviewedToday} câu lần này</span></div>
  <p class="lede">Câu nào bạn nhớ được, lần ôn sau sẽ cách xa hơn (1, 2, 4, 8 ngày…). Câu nào quên thì sẽ hỏi lại sớm. Nhờ vậy nhớ lâu mà không phải đọc lại cả sổ.</p>`;
  if(!done.length){ f.innerHTML = head + `<div class="empty">Chưa có câu nào để ôn. Khi một thắc mắc đã có câu trả lời và được đánh dấu <strong>Đã hiểu</strong>, nó sẽ xuất hiện ở đây.</div>`; return; }
  if(!due.length){ f.innerHTML = head + `<div class="empty"><strong>Bạn đã ôn hết phần hôm nay.</strong> Quay lại vào ngày mai nhé.</div>`; return; }
  const n = due[0];
  f.innerHTML = head + `<div class="card"><div>${catChip(n.cat)}</div><div class="q">${esc(n.q)}</div>
    ${S.revealed?`<div class="a">${esc(n.a)}</div><div class="row"><button class="btn primary" data-rv="yes" data-id="${n.id}">Nhớ rồi</button><button class="btn" data-rv="no" data-id="${n.id}">Quên mất, hỏi lại sớm</button><button class="btn ghost" data-open="${n.id}">Sửa ghi chú</button></div>`
    :`<p class="lede">Thử tự nhớ câu trả lời trước, rồi mới mở ra xem.</p><div class="row"><button class="btn primary" id="reveal">Xem câu trả lời</button></div>`}</div>`;
}
async function reviewAnswer(id, ok){
  const n = S.notes.find(x=>x.id===id); if(!n) return;
  S.revealed=false; S.reviewedToday++;
  await save({...n, lastReviewed: now(), streak: ok ? (n.streak||0)+1 : 0, reviews:(n.reviews||0)+1});
}

/* ---------- kiểm ngoại ngữ ---------- */
const langState = { text:"", result:null, busy:false, err:"" };
function renderLang(f){
  const r = langState.result;
  f.innerHTML = `<div class="feedhead"><h2>Kiểm chính tả & ngữ pháp ngoại ngữ</h2></div>
  <p class="lede">Gõ câu tiếng Anh, Pháp, Đức, Tây Ban Nha, Nhật, Trung… vào đây. Sổ dùng dịch vụ miễn phí LanguageTool để tìm lỗi. Lời giải thích hiện bằng chính ngôn ngữ đó, bấm “Xem nghĩa” để Google Dịch sang tiếng Việt.</p>
  <div class="field"><label for="langtext">Câu hoặc đoạn văn của bạn</label><textarea id="langtext" rows="5" placeholder="Ví dụ: Yesterday I go to the market and buyed many apple.">${esc(langState.text)}</textarea></div>
  <div class="toolbar"><button class="btn primary" id="langgo" ${langState.busy?"disabled":""}>${langState.busy?"Đang kiểm…":"Kiểm lỗi"}</button>
  ${r?`<button class="btn" id="langsave">Lưu vào sổ</button>`:""}</div>
  ${langState.err?`<div class="status">${esc(langState.err)}</div>`:""}
  ${r?checkHtml(r):""}
  <p class="small-note">Chữ bạn gõ ở đây được gửi tới LanguageTool để kiểm. Đừng dán thông tin công ty hay thông tin cá nhân của người khác.</p>`;
}
function checkHtml(r){
  const ch = r.changes||[];
  return `<div class="check"><div><strong>${esc(r.language||"Ngoại ngữ")}</strong> · ${ch.length?`${ch.length} chỗ cần xem lại`:'<span class="ok">Không thấy lỗi</span>'}</div>
  <div class="fixed">${esc(r.corrected||"")}</div>
  ${ch.length?`<ul>${ch.map(c=>`<li><del>${esc(c.from)}</del>${c.to!==""?` → <ins>${esc(c.to)}</ins>`:""}<br><span class="why">${esc(c.why)}</span></li>`).join("")}</ul>`:""}
  <div class="toolbar"><a class="btn small" href="${translateUrl(r.corrected||"")}" target="_blank" rel="noopener">Xem nghĩa (Google Dịch)</a></div></div>`;
}
function grammarErr(e){ return e?.message==="busy" ? "Dịch vụ kiểm lỗi đang bận (giới hạn miễn phí), chờ một phút rồi thử lại." : "Chưa kiểm được. Kiểm tra mạng rồi thử lại."; }

/* ---------- khung sửa ghi chú ---------- */
let ed = null;
function openEditor(id, preset){
  const found = id ? S.notes.find(x=>x.id===id) : null;
  if(id && !found) return;
  const n = found ? {...found, tags:[...(found.tags||[])]} : {id:newId(), q:"", a:"", cat:S.cat||"khac", tags:[], status:"todo", created:now(), ...(preset||{})};
  ed = { n, isNew: !found, check:null, busy:"", err:"", confirmDel:false };
  drawEditor(); setTimeout(()=>$("#ed-q")?.focus(),30);
}
function drawEditor(){
  if(!ed){ $("#modal").innerHTML=""; document.body.style.overflow=""; return; }
  document.body.style.overflow="hidden";
  const n = ed.n;
  $("#modal").innerHTML = `<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="edh">
    <h3 id="edh">${ed.isNew?"Ghi thắc mắc mới":"Ghi chú"}</h3>
    <div class="field"><label for="ed-q">Thắc mắc</label><textarea id="ed-q" rows="2">${esc(n.q)}</textarea></div>
    <div class="field"><label for="ed-a">Câu trả lời / điều đã tìm hiểu</label><textarea id="ed-a" rows="7" placeholder="Ghi lại điều bạn tìm hiểu được, hoặc bấm “Tra Wikipedia”.">${esc(n.a)}</textarea></div>
    <div class="toolbar">
      <button class="btn" id="ed-wiki" ${ed.busy?"disabled":""}>${ed.busy==="wiki"?"Đang tra…":"Tra Wikipedia"}</button>
      <a class="btn" id="ed-google" href="${googleUrl(n.q)}" target="_blank" rel="noopener">Tìm trên Google</a>
      <button class="btn" id="ed-check" ${ed.busy?"disabled":""}>${ed.busy==="check"?"Đang kiểm…":"Kiểm chính tả ngoại ngữ"}</button>
      <button class="btn" id="ed-cls">Tự xếp mục</button>
    </div>
    ${ed.err?`<div class="status">${esc(ed.err)}</div>`:""}
    ${ed.check?`${ed.check.map(c=>`<div><div class="small-note">${c.field==="q"?"Phần thắc mắc":"Phần trả lời"}</div>${checkHtml(c)}</div>`).join("")}
      <div class="toolbar">${ed.check.some(c=>c.changes.length)?`<button class="btn primary" id="ed-apply">Dùng bản đã sửa</button>`:""}<button class="btn ghost" id="ed-dismiss">Đóng phần kiểm</button></div>`:""}
    <div class="grid2">
      <div class="field"><label for="ed-cat">Mục</label><select id="ed-cat">${CATS.map(([id,name])=>`<option value="${id}" ${n.cat===id?"selected":""}>${esc(name)}</option>`).join("")}</select></div>
      <div class="field"><label for="ed-status">Tình trạng</label><select id="ed-status"><option value="todo" ${n.status!=="done"?"selected":""}>Chưa tìm hiểu</option><option value="done" ${n.status==="done"?"selected":""}>Đã hiểu</option></select></div>
    </div>
    <div class="field"><label for="ed-tags">Từ khóa (cách nhau bằng dấu phẩy)</label><input id="ed-tags" value="${esc((n.tags||[]).join(", "))}" placeholder="ví dụ: nhà Nguyễn, Huế"></div>
    <div class="actions">
      ${ed.isNew?"":`<button class="btn danger left" id="ed-del">${ed.confirmDel?"Bấm lần nữa để xóa hẳn":"Xóa"}</button>`}
      <button class="btn ghost" id="ed-cancel">Đóng</button>
      <button class="btn primary" id="ed-save">Lưu</button>
    </div></div></div>`;
}
function readEditor(){
  if(!ed) return;
  const v = id => $(id)?.value;
  if($("#ed-q")) ed.n.q = v("#ed-q").trim();
  if($("#ed-a")) ed.n.a = v("#ed-a").trim();
  if($("#ed-cat")) ed.n.cat = v("#ed-cat");
  if($("#ed-status")) ed.n.status = v("#ed-status");
  if($("#ed-tags")) ed.n.tags = v("#ed-tags").split(",").map(s=>s.trim()).filter(Boolean);
}
function closeEditor(){ ed=null; drawEditor(); }

/* ---------- bấm nút ---------- */
document.addEventListener("click", async e => {
  const t = e.target.closest("button");
  if(!t){ if(e.target.id==="scrim") closeEditor(); return; }
  if(t.dataset.view){ S.view=t.dataset.view; S.revealed=false; render(); scrollTo({top:0}); return; }
  if(t.classList.contains("cat")){ S.cat=t.dataset.cat||null; render(); return; }
  if(t.dataset.shelf){ S.cat=t.dataset.shelf; render(); scrollTo({top:0}); return; }
  if(t.dataset.id && t.classList.contains("note")){ openEditor(t.dataset.id); return; }
  if(t.dataset.open){ openEditor(t.dataset.open); return; }
  if(t.dataset.rv){ await reviewAnswer(t.dataset.id, t.dataset.rv==="yes"); return; }
  switch(t.id){
    case "fab": openEditor(null, {q: S.q, cat: S.q ? guessCat(S.q) : (S.cat||"khac")}); break;
    case "qclear": $("#q").value=""; S.q=""; $("#qclear").hidden=true; render(); break;
    case "quicksave": quickSave(); break;
    case "mic": toggleMic(); break;
    case "reveal": S.revealed=true; render(); break;
    case "export": exportFile(); break;
    case "import": $("#importfile").click(); break;
    case "signin": try{ await cloud.signIn(); }catch{ toast("Chưa đăng nhập được, hãy thử lại."); } break;
    case "signout": await cloud.signOut(); toast("Đã đăng xuất"); break;
    case "install": installEvt?.prompt(); installEvt=null; renderAcct(); break;
    case "langgo": {
      langState.text = $("#langtext").value.trim(); if(!langState.text) break;
      langState.busy=true; langState.err=""; langState.result=null; render();
      try{ langState.result = await grammarCheck(langState.text); }catch(err){ langState.err = grammarErr(err); }
      langState.busy=false; render(); break; }
    case "langsave": {
      const r=langState.result;
      const a = [`Câu gốc: ${langState.text}`, ...r.changes.map(c=>`- ${c.from}${c.to!==""?` → ${c.to}`:""}: ${c.why}`)].join("\n");
      await save({id:newId(), q:r.corrected||langState.text, a, cat:"ngoai-ngu", tags:[r.language||"ngoại ngữ"], status:"done", created:now()});
      toast("Đã lưu vào mục Ngôn ngữ – Ngoại ngữ"); break; }
    case "ed-cancel": closeEditor(); break;
    case "ed-save": {
      readEditor(); if(!ed.n.q){ ed.err="Ô thắc mắc đang trống."; drawEditor(); break; }
      const n = ed.n; closeEditor(); await save(n); toast("Đã lưu"); break; }
    case "ed-del":
      if(!ed.confirmDel){ readEditor(); ed.confirmDel=true; drawEditor(); }
      else { const id=ed.n.id; closeEditor(); await remove(id); }
      break;
    case "ed-cls": readEditor(); ed.n.cat = guessCat(ed.n.q + " " + ed.n.a); drawEditor(); toast("Đã xếp vào: " + CAT[ed.n.cat].name); break;
    case "ed-wiki": {
      readEditor(); if(!ed.n.q){ ed.err="Hãy gõ thắc mắc trước đã."; drawEditor(); break; }
      ed.busy="wiki"; ed.err=""; drawEditor();
      try{
        const w = await wikiLookup(ed.n.q);
        if(!ed) break;
        if(!w || !w.text) ed.err = "Wikipedia không có bài phù hợp. Thử bấm “Tìm trên Google”.";
        else ed.n.a = (ed.n.a ? ed.n.a + "\n\n" : "") + `${w.text}\n(Nguồn: Wikipedia – ${w.title}: ${w.url})`;
      }catch{ if(ed) ed.err="Chưa tra được, kiểm tra mạng rồi thử lại."; }
      if(ed){ ed.busy=""; drawEditor(); } break; }
    case "ed-check": {
      readEditor();
      const parts = [["q",ed.n.q],["a",ed.n.a]].filter(([,x])=>x);
      if(!parts.length){ ed.err="Chưa có chữ nào để kiểm."; drawEditor(); break; }
      ed.busy="check"; ed.err=""; drawEditor();
      try{ const out=[]; for(const [field,x] of parts){ out.push({...(await grammarCheck(x)), field}); } if(ed) ed.check=out; }
      catch(err){ if(ed) ed.err = grammarErr(err); }
      if(ed){ ed.busy=""; drawEditor(); } break; }
    case "ed-apply": readEditor(); for(const c of ed.check){ ed.n[c.field]=c.corrected; } ed.check=null; drawEditor(); toast("Đã thay bằng bản sửa, nhớ bấm Lưu"); break;
    case "ed-dismiss": readEditor(); ed.check=null; drawEditor(); break;
  }
});
document.addEventListener("input", e => { if(e.target.id==="ed-q"){ const g=$("#ed-google"); if(g) g.href = googleUrl(e.target.value); } });

async function quickSave(){
  const el=$("#quickq"); const q=el?.value.trim(); if(!q){ el?.focus(); return; }
  const cat = S.cat || guessCat(q);
  el.value=""; await save({id:newId(), q, a:"", cat, tags:[], status:"todo", created:now()});
  toast("Đã lưu vào mục " + CAT[cat].name); $("#quickq")?.focus();
}

/* ---------- nói thay gõ ---------- */
let rec=null;
function toggleMic(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if(!SR) return;
  if(rec){ rec.stop(); return; }
  rec = new SR(); rec.lang="vi-VN"; rec.interimResults=false; rec.continuous=false;
  const b=$("#mic"); if(b){ b.dataset.on="true"; b.textContent="Đang nghe…"; }
  rec.onresult = ev => { const text = Array.from(ev.results).map(r=>r[0].transcript).join(" "); const el=$("#quickq"); if(el) el.value = (el.value?el.value+" ":"") + text; };
  rec.onerror = ev => { if(ev.error==="not-allowed") toast("Bạn chưa cho phép dùng micro."); };
  rec.onend = () => { rec=null; const b=$("#mic"); if(b){ b.dataset.on="false"; b.textContent="Nói"; } };
  rec.start();
}

/* ---------- sao lưu ---------- */
function exportFile(){
  const blob = new Blob([JSON.stringify(S.notes,null,2)], {type:"application/json"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `so-thac-mac-${new Date().toISOString().slice(0,10)}.json`; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}
$("#importfile").addEventListener("change", async e => {
  const file = e.target.files?.[0]; e.target.value=""; if(!file) return;
  try{
    const arr = JSON.parse(await file.text()); if(!Array.isArray(arr)) throw 0;
    let added=0;
    for(const n of arr){ if(!n || typeof n.q!=="string" || !n.q) continue; const id = typeof n.id==="string" && /^[A-Za-z0-9_-]{1,60}$/.test(n.id) ? n.id : newId();
      const clean = { id, q:n.q, a:String(n.a||""), cat: CAT[n.cat]?n.cat:"khac", tags: Array.isArray(n.tags)?n.tags.map(String):[], status: n.status==="done"?"done":"todo", created: +n.created||now(), lastReviewed:+n.lastReviewed||0, streak:+n.streak||0, reviews:+n.reviews||0 };
      await save(clean); added++; }
    toast(`Đã nhập ${added} ghi chú`);
  }catch{ toast("File này không phải file sao lưu của Sổ Thắc Mắc."); }
});

document.addEventListener("keydown", e=>{
  if(e.key==="Enter" && !e.shiftKey && e.target.id==="quickq"){ e.preventDefault(); quickSave(); }
  if(e.key==="Escape" && ed) closeEditor();
});
let qT;
$("#q").addEventListener("input", e=>{ clearTimeout(qT); qT=setTimeout(()=>{ S.q=e.target.value.trim(); $("#qclear").hidden=!S.q; if(S.q && (S.view==="review"||S.view==="lang")) S.view="all"; render(); },120); });
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; renderAcct(); });

boot();

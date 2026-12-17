// របៀបប្រើ: node clean-data.js   (ឬ node clean-data.js public/index.html)
const fs = require('fs');
const file = process.argv[2] || 'public/dashboard.html';
const backup = file.replace(/\.html$/, '.backup.html');
if (!fs.existsSync(backup)) fs.copyFileSync(file, backup);
let s = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const missed = [];
// បញ្ចូលមុន </body> ចុងក្រោយគេ (មិនមែន </body> ដែលនៅក្នុង comment)
function before(html, block) {
  const i = html.lastIndexOf('</body>');
  return html.slice(0, i) + block + html.slice(i);
}
function rep(re, to, name) {
  if (s.search(re) < 0) missed.push(name || String(re));
  s = s.replace(re, to);
}

// ---- ទិន្នន័យគំរូក្នុង JavaScript ----
rep(/const E=\[[\s\S]*?\];\nconst nameOf/, 'const E=[];\nconst nameOf', 'employees');
rep(/const ACC=\[[\s\S]*?\];\nlet accF/, 'const ACC=[];\nlet accF', 'accounts');
rep(/const LEAVE=\[.*\];/, 'const LEAVE=[];', 'leaves');
rep(/const FIX=\{.*\};/, 'const FIX={};', 'events');
rep(/const td=new Date\(NOW\);[\s\S]*?(?=\n  return out;)/, '', 'fake meetings');
rep(/const vals=\[\[.*\]\];/, "const vals=days.map(x=>sameDay(x,NOW)?[E.filter(e=>e.s==='ok').length,E.filter(e=>e.s==='late').length]:[0,0]);", 'chart');
rep(/b\/50\*100/, 'b/Math.max(1,E.length)*100');
rep(/a\/50\*100/, 'a/Math.max(1,E.length)*100');
rep(/t\('live',\{n:43\}\)/, "t('live',{n:E.filter(e=>e.i!=='—').length})", 'live count');
rep(/const act=\[\[.*\]\];/, 'const act=[];', 'activity');
rep(/const rowsC=\[\[.*\]\];/, 'const rowsC=[];', 'mini calendar');
rep("KEY='st-data-v1'", "KEY='st-data-v2'", 'storage key'); // មិនអានទិន្នន័យគំរូចាស់
rep(/next:49/, 'next:1');

// ---- ឈ្មោះ និងអត្ថបទគំរូ ----
rep(/\+', '\+\(lang==='km'\?'សុខា':'Sokha'\)/, '', 'greeting');
rep(/\$\{lang==='km'\?'អ្នកគ្រប់គ្រង HR':'HR Manager'\} · ST-0001/, '', 'profile title');
s = s.replace(/meName:'[^']*'/g, "meName:'Admin'")
  .replace(/\b(teamP|sPresentF|sLateF|sLeaveF|sAbsentF|aTotalF|aAdmF|aActiveF|aLockedF|pwLast):'[^']*'/g, "$1:''")
  .replace(/ of 48 employees/g, ' employees').replace(/ ក្នុងចំណោម ៤៨ នាក់/g, ' នាក់')
  .replace(/>ស<\/div>/g, '>A</div>').replace(/:'ស'/g, ":'A'")
  .replace(/(id="(?:p-(?:kh|en|mail|phone|dob|nid)|s-cur|f-dob)"[^>]*?) value="[^"]*"/g, '$1')
  .replace(/(<textarea[^>]*id="p-addr"[^>]*>)[^<]*/, '$1')
  .replace(/(id="f-mgr">)[\s\S]*?(<\/select>)/, '$1<option>—</option>$2')
  .replace(/ST-0049/g, 'ST-0001')
  .replace(/<dl class="kv">[\s\S]*?<\/dl>/, d => d.replace(/<dd[^>]*>[^<]*<\/dd>/g, '<dd>—</dd>'))
  .replace(/96%/g, '0%').replace(/>17 </, '>0 <').replace(/>1 <span/, '>0 <span')
  .replace(/>(12 \/ 18|2 \/ 10|0 \/ 3)</g, '>0<').replace(/width:(67|20)%/g, 'width:0')
  .replace('<script src="tabs-addon.js"></script>', '');

// ---- គណនាលេខសរុបពីទិន្នន័យពិត ----
if (!s.includes('id="real-stats"')) s = before(s, `<style>.preview-note,.pg{display:none}</style>
<script id="real-stats">
(()=>{
  const set=(sel,values,total)=>document.querySelectorAll(sel+' .stat').forEach((c,i)=>{
    c.querySelector('.num b').textContent=values[i];
    const sp=c.querySelector('.num span.tnum'); if(sp) sp.textContent='/ '+total;
    const m=c.querySelector('.meter i'); if(m) m.style.width=(total?values[i]/total*100:0)+'%';
  });
  const fill=()=>{
    const n=k=>E.filter(e=>e.s===k).length;
    set('#v-dashboard .stats',[n('ok'),n('late'),n('leave'),n('absent')],E.length);
    set('#v-accounts .mini-stats',[ACC.length,ACC.filter(a=>a.role==='admin').length,ACC.filter(a=>a.last[0]!=='—').length,ACC.filter(a=>a.st==='locked').length],ACC.length);
  };
  const all=renderAll; renderAll=()=>{all();fill()};
  renderAll();
})();
</script>
`);

fs.writeFileSync(file, s);
console.log('រួចរាល់:', file, '| backup:', backup);
if (missed.length) console.log('រកមិនឃើញ:', missed.join(', '));
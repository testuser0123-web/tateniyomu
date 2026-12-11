const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../dist/index.html','utf8');
const source=html.match(/function layoutReader\(\)[\s\S]*?\n(?=function |async function )/)[0];
const paper={style:{}},reader={clientWidth:390,clientHeight:760};
let focus=true;
const stage={parentElement:reader,getBoundingClientRect:()=>({
  width:reader.clientWidth-28,height:reader.clientHeight-(focus?28:192)
})};
const context=vm.createContext({
  document:{querySelector:s=>s==='.stage'?stage:paper,body:{classList:{toggle(){},contains:()=>focus}}},
  window:{innerHeight:844},paperMode:()=>false,spreadActive:()=>false,$:()=>({style:{}})
});
vm.runInContext(source,context);
context.layoutReader();
assert.equal(paper.style.height,'732px');
assert.match(paper.style.transform,/scale\(1\)/);
focus=false;
context.layoutReader();
assert.equal(paper.style.height,'732px');
focus=true;
reader.clientHeight=844;
context.layoutReader();
assert.equal(paper.style.height,'816px');

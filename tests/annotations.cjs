const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync(__dirname+'/../dist/index.html','utf8').match(/<script>\n([\s\S]*?)<\/script>/)[1];
const {node,document,marked}=require('./text-dom.cjs');
const book={text:'あいうえお「かきくけこ」さしすせそ。たちつてと\nなにぬねの'.repeat(5),bookmarks:[{offset:14},{offset:81}],highlights:[{start:8,end:48}]};
const original=JSON.stringify(book);
const context=vm.createContext({book,document,pages:[],current:0});
vm.runInContext(script.slice(script.indexOf('function sidewaysRanges'),script.indexOf('function boundaries')),context);
vm.runInContext(script.slice(script.indexOf('function findPage'),script.indexOf('function render()')),context);
for(const capacity of [12,25,70]){
 context.pages=Array.from({length:Math.ceil(book.text.length/capacity)},(_,i)=>({start:i*capacity,end:Math.min(book.text.length,(i+1)*capacity)}));
 for(const bookmark of book.bookmarks){context.current=context.findPage(bookmark.offset);assert.ok(context.pageBookmarked());const page=context.pages[context.current];assert.ok(page.start<=bookmark.offset&&page.end>bookmark.offset);}
 let text='',highlight='';
 for(const page of context.pages){const el=node();context.fillPage(el,page);text+=el.children.map(x=>x.textContent).join('');highlight+=marked(el);}
 assert.equal(text,book.text);assert.equal(highlight,book.text.slice(8,48));assert.equal(JSON.stringify(book),original);
}
console.log('Annotations retain text offsets across 3 pagination sizes; cross-page highlights preserve the exact selected text.');

// Front matter and the first body page have the same page start.
const front=(contents)=>({start:0,end:0,contents:contents.map(start=>({start,end:start+1}))});
context.pages=[{start:0,end:0,title:true},front([2]),front([40]),{start:0,end:70}];
book.bookmarks=[];
Object.assign(context,{toast(){},render(){},persist(){}});
vm.runInContext(script.slice(script.indexOf('function toggleBookmark'),script.indexOf("$('bookmark').onclick")),context);
for(const i of [0,1,2,3]){
  assert.equal(context.pageBookmarked(i),false);
  context.toggleBookmark(i);
  assert.equal(context.pageBookmarked(i),true);
}
book.bookmarks=JSON.parse(JSON.stringify(book.bookmarks));
assert.deepEqual(book.bookmarks.map(b=>context.notePage(b)),[0,1,2,3]);
context.toggleBookmark(1);
assert.deepEqual(book.bookmarks.map(b=>context.notePage(b)),[0,2,3]);
// After reflow the bookmarked heading is on a different contents page.
context.pages.splice(1,2,front([2,40]));
assert.deepEqual(book.bookmarks.map(b=>context.notePage(b)),[0,1,2]);
context.toggleBookmark(1);
assert.deepEqual(book.bookmarks.map(b=>context.notePage(b)),[0,2]);

// Saved source offsets use the reader's markup even when an excerpt starts or ends inside it.
vm.runInContext(script.slice(script.indexOf('function noteExcerpt'),script.indexOf('function renderNotes')),context);
const heading='§§^第三章<BR/>**[[朝]]<<あさ>>**の~~旧~~題§§\n';
const body='本文 $!img(景色)￢⊥横書き￢⊥・⊥⊥NHK⊥⊥ **未完 ^ <br>';
book.text=heading+body+'\n§§§§\n次のページ';
context.illustrationNames=new Set(['景色']);
const section=context.getMarkupRanges(book.text).sections[0];
const entry={start:section.contentStart,end:section.contentEnd};
const chapterPage={start:0,end:heading.length,section:true};
const chapter=context.noteExcerpt({offset:0},chapterPage);
assert.equal(chapter.textContent,'第三章　朝あさの旧題');
const descendants=n=>[n,...(n.children||[]).flatMap(descendants)];
const ruby=descendants(chapter).find(n=>n.tag==='ruby');
assert.equal(ruby.children.find(n=>n.tag==='rt').textContent,'あさ');
assert.equal(descendants(chapter).find(n=>n.className==='md-strike').textContent,'旧');
assert.ok(descendants(ruby).some(n=>n.className==='md-bold'&&n.textContent==='朝'));
assert.equal(context.noteExcerpt({front:'contents',offset:entry.start},{contents:[entry]}).textContent,'目次　第三章　朝あさの旧題');
assert.equal(context.noteExcerpt({front:'title',offset:0},{title:true}).textContent,'表紙');
const highlight={start:heading.length,end:heading.length+body.length};
assert.equal(context.noteExcerpt(highlight).textContent,'本文 横書き・NHK **未完 ^ <br>');
const midHeading={start:book.text.indexOf('朝'),end:book.text.indexOf('~~')+1};
assert.equal(context.noteExcerpt(midHeading).textContent,'朝あさの');
const pageBreak=book.text.indexOf('§§§§');
assert.equal(context.noteExcerpt({start:pageBreak,end:pageBreak+4}).textContent,'（空白のページ）');
console.log('Note excerpts render saved section, contents and highlight ranges using the reader markup.');

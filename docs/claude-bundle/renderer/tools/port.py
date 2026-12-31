# Ports the vanilla renderer in claude-wave/genome2.html to src/app/d8/genome-view.js (an ES module with mount()).
import re,sys
js=open('tools/view_src.js').read()
def rep(a,b,n=1):
    global js
    assert js.count(a)>=1,a[:90]; js=js.replace(a,b) if n==0 else js.replace(a,b,n)
rep("const D=__DATA__,C=__CMP__;\nconst $=s=>document.querySelector(s),","const offs=[],on=(t,ev,fn,cap)=>{t.addEventListener(ev,fn,cap);offs.push(()=>t.removeEventListener(ev,fn,cap))};\nconst $=s=>root.querySelector(s),")
rep("document.querySelectorAll(","root.querySelectorAll(",0)
rep("document.querySelector(","root.querySelector(",0)
rep("document.addEventListener(","on(document,",0)
rep("function init(){D.people.forEach((p,i)=>$('#person').add(new Option(p.name,i)));\n $('#person').onchange=e=>{pi=+e.target.value;if(cmp==='p:'+pi)cmp='';fill();paint()};$('#cmp').onchange","function init(){$('#cmp').onchange")
rep("(q.ids||[]).forEach((id,j)=>m[id]=q.options[j]);","if(Array.isArray(q.options))(q.ids||[]).forEach((id,j)=>m[id]=q.options[j]);else Object.assign(m,q.options);")
rep("STT={nolean:'answered neutral: no lean',","STT={named:'answered as named choices, which have no scale',nolean:'answered neutral: no lean',")
# wording for a real respondent
rep("return '<span class=\"k\">'+(n?'Compared with '+E(n):'Full genome')+'</span><h2>'+(n?E(person().name)+' and '+E(n):E(person().name))+'</h2>","return '<span class=\"k\">'+(n?'Compared with '+E(n):'Full genome')+'</span><h2>'+(n?'Your genome and '+E(n):'Your genome')+'</h2>")
rep("first=E(person().name.split(' ')[0]);","first='you';")
rep("of '+ORD.length+' beliefs show some tension in '+first+'’s own answers.","of '+ORD.length+' beliefs show some tension in your own answers.")
rep("<h2>Where '+E(person().name)+' lands among '+ids.length+' profiles</h2>","<h2>Where you land among '+ids.length+' profiles</h2>")
rep("A solid dot is what this person says in principle and a hollow dot is what they choose in concrete cases;","A solid dot is what you say in principle and a hollow dot is what you choose in concrete cases;")
# named state drawing + legend
rep("const f=st==='unsure'?'url(#hatch)':st==='notasked'?'#f4f3f8':'#fff';","const f=st==='unsure'?'url(#hatch)':st==='notasked'?'#f4f3f8':st==='named'?'#e7e3f4':'#fff';")
rep("(st==='offscale'?'<circle cx=\"'+(x+w/2)+'\" cy=\"'+(y+h/2)+'\" r=\"1.8\" fill=\"#8f8aa6\" pointer-events=\"none\"/>':'')}","(st==='offscale'?'<circle cx=\"'+(x+w/2)+'\" cy=\"'+(y+h/2)+'\" r=\"1.8\" fill=\"#8f8aa6\" pointer-events=\"none\"/>':st==='named'?'<path d=\"M'+(x+w/2-3)+' '+(y+h/2)+'h6\" stroke=\"#8f8aa6\" stroke-width=\"1.4\" stroke-linecap=\"round\" pointer-events=\"none\"/>':'')}")
rep("<span><i class=\"sw e-notasked\"></i>not asked</span>","<span><i class=\"sw e-notasked\"></i>not asked</span><span><i class=\"sw\" style=\"background:#e7e3f4\"></i>answered as named choices, no scale</span>")
# region rows and detail: no slider where the characteristic has no scale
rep("'</span><span class=\"mbw\"><span class=\"mb\" style=\"background:'+GBAR+'\">'","'</span>'+(c.scaled?'':'<span class=\"mbw\"><span class=\"mbl\"><em>Recorded as named answers. Select to read them.</em></span></span>')+'<span class=\"mbw\"'+(c.scaled?'':' style=\"display:none\"')+'><span class=\"mb\" style=\"background:'+GBAR+'\">'")
rep(" h+='<div class=\"sl\" style=\"height:10px;border-radius:5px;margin-top:12px;background:'+GBAR+'\">'"," if(c.scaled)h+='<div class=\"sl\" style=\"height:10px;border-radius:5px;margin-top:12px;background:'+GBAR+'\">'")
rep("<p class=\"note\">The dot is a provisional summary of the answers below, not a measurement.</p>'","<p class=\"note\">'+(c.scaled?'The dot is a provisional summary of the answers below, not a measurement.'+(c.review?' How this belief’s answers are placed on the scale is still under review.':''):'These answers are named choices, so they are listed as given and not placed on a scale.')+'</p>'")
rep("<h2 style=\"margin-top:18px;font-size:17px\">Answers that set the colour ('+S.length+')</h2><ul class=\"ev\">'+(S.map(li).join('')||'<li><small>None.</small></li>')+'</ul>';","'+(S.length||c.scaled?'<h2 style=\"margin-top:18px;font-size:17px\">Answers that set the colour ('+S.length+')</h2><ul class=\"ev\">'+(S.map(li).join('')||'<li><small>None yet.</small></li>')+'</ul>':'');")

# ---- characteristic-level positions: named positions get their own colour, ordered ones sit on the gradient ----
HELP = r"""// Named positions: warm, qualitative colours, deliberately unlike the cool gradient. Colours are local to one characteristic's legend.
const CPAL=['#e0a526','#5a9a3c','#c4622d','#8a8f2a','#8a5a3c','#3f6f52','#d9c27e','#5c5966'];
const posOf=i=>D.chars[i].pos||null,isCat=i=>{const p=posOf(i);return !!p&&p.type!=='ordered'};
const heldOf=(q,i)=>(q&&q.ps&&q.ps[i])||[],held=i=>heldOf(person(),i);
const pcol=(i,k)=>{const p=posOf(i);return p.type==='ordered'?grad(-100+200*k/(p.labels.length-1)):CPAL[k%CPAL.length]};
function catBg(i){const s=held(i).slice(0,4),n=s.length;return n?'linear-gradient(90deg,'+s.map((k,m)=>pcol(i,k)+' '+(m/n*100)+'% '+((m+1)/n*100)+'%').join(',')+')':''}
function catText(i,q){const s=heldOf(q||person(),i),L=posOf(i).labels;return s.length?s.map(k=>L[k]).join(' + '):(STT[(q||person()).w[i][3]]||'no position')}
function catChips(i){const s=held(i),L=posOf(i).labels;if(!s.length)return '<span class="mbl"><em>'+E(STT[W(i)[3]]||'no position')+'</em></span>';return s.slice(0,3).map(k=>'<span class="cc on"><i style="background:'+pcol(i,k)+'"></i>'+E(L[k])+'</span>').join('')+(s.length>3?'<span class="cc">+'+(s.length-3)+' more</span>':'')}
function posLegend(i){const p=posOf(i);if(!p)return'';const s=new Set(held(i));return '<p class="note" style="margin-top:12px">'+(p.type==='ordered'?'The positions this belief can take, in order:':p.type==='set'?'The positions this belief can take. More than one can be held at once:':'The positions this belief can take. They have no order, so each has its own colour:')+'</p><span class="lgd">'+p.labels.map((l,k)=>'<span class="cc'+(s.has(k)?' on':'')+'"><i style="'+(s.has(k)?'background:'+pcol(i,k):'box-shadow:inset 0 0 0 1.5px '+pcol(i,k))+'"></i>'+E(l)+'</span>').join('')+'</span>'}
function catSvg(i,x,y,w,h,st,extra,q){const S=heldOf(q||person(),i).slice(0,4);if(!S.length)return bandSvg(i,x,y,w,h,null,st,extra);const wide=w>=h;let s='';
 S.forEach((k,m)=>{s+='<rect x="'+(wide?x+m*w/S.length:x).toFixed(2)+'" y="'+(wide?y:y+m*h/S.length).toFixed(2)+'" width="'+(wide?w/S.length:w).toFixed(2)+'" height="'+(wide?h:h/S.length).toFixed(2)+'" fill="'+pcol(i,k)+'" pointer-events="none"'+(extra||'')+'/>'});
 return s+'<rect class="bd'+(i===sel?' cur':'')+'" data-i="'+i+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="transparent" stroke="#fff" stroke-width=".7"/>'}
const cell=(i,x,y,w,h,v,st,extra,q)=>isCat(i)?catSvg(i,x,y,w,h,st,extra,q):bandSvg(i,x,y,w,h,v,st,extra);
function ringCat(i,c,Rm,a0,a1){const S=held(i).slice(0,3);if(!S.length)return '<path data-i="'+i+'" d="'+wedge(c,Rm-2.5,Rm+2.5,a0,a1)+'" fill="#cfcbe0" style="cursor:pointer"/>';return S.map((k,m)=>'<path data-i="'+i+'" d="'+wedge(c,Rm-11,Rm+11,a0+(a1-a0)*m/S.length,a0+(a1-a0)*(m+1)/S.length)+'" fill="'+pcol(i,k)+'" style="cursor:pointer"'+(i===sel?' stroke="#17171c" stroke-width="1.5"':'')+'/>').join('')}
const STT="""
rep("const STT=",HELP)
rep("STT={named:","STT={noneheld:'answered, and holds none of the listed positions',named:")
rep("offscale:'answered “it depends”, which sits on neither end'","offscale:'answered with something other than the listed positions'")
rep("function lean(i,v){const c=D.chars[i];if(v==null)return STT[W(i)[3]]||'no position';","function lean(i,v){const c=D.chars[i],pp=posOf(i);if(pp&&pp.type!=='ordered')return catText(i);if(v==null)return STT[W(i)[3]]||'no position';if(pp)return '“'+pp.labels[Math.round((v+100)/200*(pp.labels.length-1))]+'”';")
# tooltip
rep("'<br><i style=\"font-size:12px\">'+(view==='tens'?'inner: ':'')+E(c.lo)+'  ↔  '+(view==='tens'?'outer: ':'')+E(c.hi)+'</i><br><i style=\"color:#fff\">'+E(lean(i,val(i)))+(o?'<br>'+E(o.name)+': '+(o.val(i)==null?'no position':E(lean(i,o.val(i)))):'')",
    "(isCat(i)?'<br><i style=\"color:#fff\">'+E(catText(i)):'<br><i style=\"font-size:12px\">'+(view==='tens'?'inner: ':'')+E(c.lo)+'  ↔  '+(view==='tens'?'outer: ':'')+E(c.hi)+'</i><br><i style=\"color:#fff\">'+E(lean(i,val(i))))+(o?'<br>'+E(o.name)+': '+(isCat(i)?E(catText(i,o.q)):o.val(i)==null?'no position':E(lean(i,o.val(i)))):'')")
# karyotype, both orientations, with and without a second person
rep("over+=bandSvg(i,x0,yy,bwid/2-.5,bh,w[0],w[3],dl)+bandSvg(i,x0+bwid/2+.5,yy,bwid/2-.5,bh,q[0],q[3],dl)}else over+=bandSvg(i,x0,yy,bwid,bh,w[0],w[3],dl);","over+=cell(i,x0,yy,bwid/2-.5,bh,w[0],w[3],dl)+cell(i,x0+bwid/2+.5,yy,bwid/2-.5,bh,q[0],q[3],dl,o.q)}else over+=cell(i,x0,yy,bwid,bh,w[0],w[3],dl);")
rep("over+=bandSvg(i,xx,y0,bw,bh/2-.5,w[0],w[3],dl)+bandSvg(i,xx,y0+bh/2+.5,bw,bh/2-.5,q[0],q[3],dl)}else over+=bandSvg(i,xx,y0,bw,bh,w[0],w[3],dl);","over+=cell(i,xx,y0,bw,bh/2-.5,w[0],w[3],dl)+cell(i,xx,y0+bh/2+.5,bw,bh/2-.5,q[0],q[3],dl,o.q)}else over+=cell(i,xx,y0,bw,bh,w[0],w[3],dl);")
# ring
rep("  h+='<path data-i=\"'+i+'\" d=\"'+(v==null?wedge(c,Rm-2.5,Rm+2.5,a0,a1):v>=0?","  if(isCat(i))h+=ringCat(i,c,Rm,a0,a1);else h+='<path data-i=\"'+i+'\" d=\"'+(v==null?wedge(c,Rm-2.5,Rm+2.5,a0,a1):v>=0?")
rep("Colour repeats the same reading. Hover a bar for its two answers.","Colour repeats the same reading. A warm block on the middle line is a belief with named positions and no direction. Hover any of them to read it.")
# region rows
rep("<span class=\"swb'+(v==null?' sw e-'+w[i][3]:'')+'\" style=\"'+(v==null?'':'background:'+grad(v))+'\"></span>","<span class=\"swb'+(isCat(i)?(held(i).length?'':' sw e-'+w[i][3]):v==null?' sw e-'+w[i][3]:'')+'\" style=\"'+(isCat(i)?(held(i).length?'background:'+catBg(i):''):v==null?'':'background:'+grad(v))+'\"></span>")
rep("(v==null?'<br><span class=\"chip\">'+E(STT[w[i][3]]||'no position')+'</span>':'')","(v==null&&!isCat(i)?'<br><span class=\"chip\">'+E(STT[w[i][3]]||'no position')+'</span>':'')")
rep("'<span class=\"mbw\"><span class=\"mbl\"><em>Recorded as named answers. Select to read them.</em></span></span>')","'<span class=\"mbw\">'+(isCat(i)?catChips(i):'<span class=\"mbl\"><em>Recorded as named answers. Select to read them.</em></span>')+'</span>')")
# characteristic view
rep(" h+='<p class=\"note\"><b>'+E(lean(sel,p[0]))+'</b>'"," h+=posLegend(sel);\n h+='<p class=\"note\"><b>'+E(lean(sel,p[0]))+'</b>'")
rep("(o?'<br>'+E(o.name)+': '+(o.val(sel)==null?'no position':E(lean(sel,o.val(sel)))):'')+'</p>","(o?'<br>'+E(o.name)+': '+(isCat(sel)?E(catText(sel,o.q)):o.val(sel)==null?'no position':E(lean(sel,o.val(sel)))):'')+'</p>")
rep("'These answers are named choices, so they are listed as given and not placed on a scale.')","(posOf(sel)?'This belief is shown in the colour of the position held, not on a two-ended scale. Which answer counts as which position is still under review.':'These answers are named choices, so they are listed as given and not placed on a scale.'))")
rep("' How this belief’s answers are placed on the scale is still under review.'","(posOf(sel)?' Which answer counts as which position is still under review.':' How this belief’s answers are placed on the scale is still under review.')")
rep("(x[5]!=null?' · '+sg(x[5])+' on this scale':x[4]&&x[2]==='answered'?' · on neither end':'')","(x[5]!=null?' · '+sg(x[5])+' on this scale':x[4]&&x[2]==='answered'&&!posOf(sel)?' · on neither end':'')")
rep("(S.length||c.scaled?'<h2","(S.length||c.scaled||posOf(sel)?'<h2")
rep("answered as named choices, no scale</span>","answered as named choices, no scale</span><span><i class=\"sw\" style=\"background:linear-gradient(90deg,#e0a526 50%,#5a9a3c 50%)\"></i>a named position, which has no direction</span>")

# ==== 08.9-display-3: one band per reading (docs/d8-renderer.json). Positions, comparison, tensions and overlay follow that file. ====
NUM=['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen','Twenty']
rep("head('Nine chromosomes, '+REG.length+' regions, '+ORD.length+' bands, in a fixed order for everyone. Each chromosome is one banded strip, and a bracket with a number such as 1.2 marks a region. Hover to name it. Select it to drill down to its characteristics and answers.'",
    "head((%s[D.chr.length]||D.chr.length)+' chromosomes, '+REG.length+' regions, '+ORD.length+' bands, in a fixed order for everyone. Each band is one belief, read from one question and never averaged with another. A bracket with a number such as 1.2 marks a region. Hover to name it. Select it to open its bands and answers. A blank band says why it is blank when you hover it.'"%repr(NUM).replace("'",'"'))
rep("CPAL=['#e0a526','#5a9a3c','#c4622d','#8a8f2a','#8a5a3c','#3f6f52','#d9c27e','#5c5966'];","CPAL=['#3f3c55','#a9a5c0','#6b6788','#cdc9df','#55516f','#8d89a8','#2b2940','#bdb9d2','#77739a','#e0ddec'];")
rep("linear-gradient(90deg,#e0a526 50%,#5a9a3c 50%)","linear-gradient(90deg,#3f3c55 50%,#a9a5c0 50%)",0)
rep("STT={noneheld:","STT={skipped:'skipped',position:'a named answer',noneheld:")
rep("nolean:'answered neutral: no lean',unsure:'answered unsure',","nolean:'answered neither agree nor disagree, which is not a position',unsure:'answered unsure',")
rep("offscale:'answered with something other than the listed positions'","offscale:'gave an answer that sits outside this band’s listed positions'")
# no inferred conviction: say which side, never how firmly
rep("if(Math.abs(v)<25)return'in between';return(Math.abs(v)>=75?'firmly ':'leans ')+'“'+(v>0?c.hi:c.lo)+'”'}","if(c.stops&&c.stops[v]!=null)return '“'+c.stops[v]+'”';if(v===0)return'the middle position';return(Math.abs(v)===100?'':'toward ')+'“'+(v>0?c.hi:c.lo)+'”'}")
rep("const lv=(i,v)=>Math.abs(v)<25?'in between':(Math.abs(v)>=75?'firmly ':'leans ')+'“'+(v>0?D.chars[i].hi:D.chars[i].lo)+'”',","const lv=(i,v)=>lean(i,v),")
rep("<span>firmly the left-hand answer</span><span>in between</span><span>firmly the right-hand answer</span>","<span>the left-hand answer</span><span>middle</span><span>the right-hand answer</span>")
rep("'Applied case group, not an extra characteristic. ':'')+'Record form: '+E(c.form)+'.</p>'","'':'')+'One of the beliefs under “'+E(c.fam)+'”. It is read from one question.</p>'")
# comparison: equal or different on each band both answered; a different strength on the same side is told apart
rep("const delta=i=>{const o=other(),v=val(i);if(!o||v==null||o.val(i)==null)return null;return Math.abs(v-o.val(i))};",
    "const dif=i=>{const o=other();if(!o)return null;const a=person().cv[i],b=(o.q.cv||[])[i];if(a==null||b==null)return null;if(a===b)return 0;return D.chars[i].strong&&typeof a==='number'&&typeof b==='number'&&a*b>0?1:2};const delta=i=>{const d=dif(i);return d==null?null:d===2?100:d===1?50:0};\nconst cmpCount=()=>{let common=0,different=0,strength=0;ORD.forEach(i=>{const d=dif(i);if(d==null)return;common++;if(d){different++;if(d===1)strength++}});return{common,different,strength}};")
rep("if(o){const d=delta(i);if(d!=null&&d>=25){const [x,y,w,hh]=place(0);h+='<rect x=\"'+x+'\" y=\"'+y+'\" width=\"'+w+'\" height=\"'+hh+'\" rx=\"1.5\" fill=\"'+(d>=75?RED:AMB)+'\" pointer-events=\"none\"/>'}k=1}",
    "if(o){const d=dif(i);if(d){const [x,y,w,hh]=place(0);h+='<rect x=\"'+x+'\" y=\"'+y+'\" width=\"'+w+'\" height=\"'+hh+'\" rx=\"1.5\" fill=\"'+(d===2?RED:AMB)+'\" pointer-events=\"none\"/>'}k=1}")
rep("<span><i class=\"sw\" style=\"background:'+RED+';width:5px\"></i>75+ apart</span><span><i class=\"sw\" style=\"background:'+AMB+';width:5px\"></i>25+ apart</span>","<span><i class=\"sw\" style=\"background:'+RED+';width:5px\"></i>different position</span><span><i class=\"sw\" style=\"background:'+AMB+';width:5px\"></i>same side, different strength</span>")
a=js.index(" else if(o){const far="); b=js.index(" else{$('#side').style.display='none';return}")
js=js[:a]+""" else if(o){const n=cmpCount(),L=ORD.filter(i=>dif(i)===2);
  h='<span class="k">Compared with</span><h2>'+E(o.name)+'</h2><p class="note">'+(n.common?'You differ on <b>'+n.different+'</b> of the <b>'+n.common+'</b> readings you both answered.'+(n.strength?' On '+n.strength+' of those you are on the same side and differ only in how strongly.':''):'No comparable positions.')+' Every band counts once. Bands either of you left blank are not counted either way.</p><h2 style="margin-top:18px">Where you differ</h2><ul>'+(L.slice(0,12).map(i=>row(i,'you: '+E(lean(i,val(i)))+' · them: '+E(isCat(i)?catText(i,o.q):lean(i,o.val(i))))).join('')||'<li>No different positions.</li>')+'</ul>'+(L.length>12?'<p class="note">And '+(L.length-12)+' more, marked under the bands.</p>':'')}
"""+js[b:]
# overlay: evidence is routed to the one reading its question decides
rep("const fld=i=>{const P=prof();return P?P.row.fields[D.chars[i].id]:undefined};","const fld=i=>{const P=prof();return P?((C.overlay||{})[P.id]||{})[D.chars[i].id]:undefined};")
rep("return{core:f.Core,typ:f.Typical,flag:f.conflicts.length>0,mixed:cv.some(x=>x>0)&&cv.some(x=>x<0),f}}","const tv=f.evidence.filter(e=>e.role==='Typical'&&typeof e.value==='number').map(e=>e.value),all=cv.length?cv:tv;return{core:f.Core,typ:f.Typical,cond:f.cond,flag:f.conflicts.length>0,mixed:all.some(x=>x>0)&&all.some(x=>x<0),f}}")
a=js.index(" if(P){const a=align(i);if(a){const [x,y,w,hh]=place(0),col="); b=js.index(" const [x,y,w,hh]=place(k),cx=x+w/2,cy=y+hh/2;")
js=js[:a]+""" if(P){const a=align(i);if(a){const [x,y,w,hh]=place(0),core=a.core!=null,val=core?a.core:a.typ,bar=(bx,bw,col,op)=>'<rect x="'+bx+'" y="'+y+'" width="'+bw+'" height="'+(core?hh:hh/2)+'" rx="1" fill="'+col+'" fill-opacity="'+op+'" pointer-events="none"/>';
  if(a.mixed)h+=bar(x,w/2,SUP,.9)+bar(x+w/2,w/2,OPP,.9);else if(val!=null)h+=bar(x,w,val>=0?SUP:OPP,(.45+.55*Math.abs(val)/100).toFixed(2));else if(a.cond!=null)h+='<rect x="'+(x+.6)+'" y="'+(y+.6)+'" width="'+(w-1.2)+'" height="'+(hh-1.2)+'" rx="1" fill="none" stroke="'+(a.cond?SUP:OPP)+'" stroke-width="1.2" pointer-events="none"/>';else h+=bar(x,w,'#cfcbe0',1);
  if(a.flag){const [fx,fy,fw,fh]=place(1);h+='<circle cx="'+(fx+fw/2)+'" cy="'+(fy+fh/2)+'" r="2.2" fill="'+FLAG+'" pointer-events="none"/>'}}k=2}
"""+js[b:]
rep("s=>[xx+3,y0+bh+5+s*9,bw-6,6]","s=>[xx+.5,y0+bh+3+s*12,bw-1,10]")
rep("s=>[x0+bwid+5+s*9,yy+1.5,6,bh-3]","s=>[x0+bwid+3+s*12,yy+.5,10,bh-1]")
rep("else over+=cell(i,xx,y0,bw,bh,w[0],w[3],dl);","else over+=cell(i,xx,y0,bw,bh,w[0],w[3],dl+(P&&!align(i)?' opacity=\".22\"':''));")
rep("else over+=cell(i,x0,yy,bwid,bh,w[0],w[3],dl);","else over+=cell(i,x0,yy,bwid,bh,w[0],w[3],dl+(P&&!align(i)?' opacity=\".22\"':''));")
rep("role==='Core'?'defining':'typical'","role==='Core'?'defining':e.role==='Contradictory'?'contradictory':'typical'",0)
rep("if(a.core==null&&a.typ==null)x.push('no decisive answer');","if(a.core==null&&a.typ==null)x.push(a.cond!=null?'condition '+(a.cond?'met':'not met'):'no decisive answer');if(a.mixed)x.push('answers point both ways');")
rep("Object.entries(row.fields).forEach(([f,v])=>{","Object.entries((C.overlay||{})[id]||{}).forEach(([f,v])=>{")
rep("<span><i class=\"sw\" style=\"box-shadow:inset 0 0 0 2px '+SUP+'\"></i>outline: typical, not defining</span>","<span><i class=\"sw\" style=\"background:'+SUP+';height:6px\"></i>half height: typical, not defining</span>")
rep("aria-label=\"Swap axis: lay chromosomes out as '+(orient==='h'?'columns':'rows')+'\">⇄ Swap axis</button></div>'","aria-label=\"Swap axis: lay chromosomes out as '+(orient==='h'?'columns':'rows')+'\">⇄ Swap axis</button></div>'+ovLegend()")
rep("function karyo(){","function ovLegend(){const o=other(),P=prof(),sw=(st,t)=>'<span style=\"display:inline-flex;gap:7px;align-items:center;margin:0 18px 6px 0\"><i style=\"display:inline-block;'+st+'\"></i>'+t+'</span>',bx='width:14px;height:12px;border-radius:2px;';if(!o&&!P)return'';const where=orient==='h'?'under':'beside';let h='<div class=\"note\" style=\"margin-top:12px;font-size:13px\"><b style=\"display:block;margin-bottom:6px;color:#17171c\">Marks '+where+' the bands</b>';if(P)h+=sw(bx+'background:'+SUP,'your answer supports a defining belief of '+E(P.name))+sw(bx+'background:'+OPP,'your answer opposes a defining belief')+sw('width:14px;height:6px;border-radius:2px;background:'+SUP,'supports a typical belief')+sw('width:14px;height:6px;border-radius:2px;background:'+OPP,'opposes a typical belief')+sw(bx+'background:linear-gradient(90deg,'+SUP+' 50%,'+OPP+' 50%)','supports one of its beliefs and opposes another')+sw(bx+'background:#cfcbe0','it has a rule here that your answer does not settle')+sw('width:7px;height:7px;border-radius:50%;background:'+FLAG,'contradiction flagged')+'<br>A paler block is a weaker fit. Faded bands are ones this profile has no rule for, or ones you have no position on.';else{const n=cmpCount();h+=sw(bx+'background:'+RED,'a different position from '+E(o.name))+sw(bx+'background:'+AMB,'same side, different strength')+'<br>'+(n.common?'You differ on <b>'+n.different+'</b> of the <b>'+n.common+'</b> readings you both answered.':'No comparable positions.')+' No mark means the same position, or one of you has none there.'}return h+'</div>'}\nfunction karyo(){")
# long chromosomes always fit the card
rep("Wd=1120,lab=170,bw=26,bh=26,","Wd=1120,lab=170,bw=Math.min(26,(Wd-lab-14-3*Math.max(...D.chr.map(c=>c.regions.length)))/Math.max(...D.chr.map(c=>c.regions.reduce((a,r)=>a+r.bands.length,0)))),bh=26,")
# tensions: explicit question pairs, no distance thresholds
rep("tHas=i=>cf(i)>=40||pairBands().has(i),tPass=i=>tF==='pairs'?pairBands().has(i):cf(i)>=+tF;","TK=['principle and case','paired cases','scope check','trade-off'],TL={'principle and case':'Principle and case','paired cases':'Paired cases','scope check':'Scope checks','trade-off':'Trade-offs'},tOf=k=>new Set(rvs().filter(r=>k==='all'||r.kind===k).flatMap(r=>[r.left.bi,r.right.bi])),tHas=i=>pairBands().has(i),tPass=i=>tOf(tF).has(i);")
rep("tF='100'","tF='principle and case'")
rep("if(!tPass(sel))tF=cf(sel)>=40?'40':'pairs';","if(!tPass(sel))tF='all';")
rep("if(RV.has(i))h+='<circle cx=\"'+cx+'\" cy=\"'+cy+'\" r=\"3\" fill=\"'+RED+'\" pointer-events=\"none\"/>';else if(cf(i)>=60)h+=","if(PC.has(i))h+='<circle cx=\"'+cx+'\" cy=\"'+cy+'\" r=\"3\" fill=\"'+RED+'\" pointer-events=\"none\"/>';else if(RV.has(i))h+=")
rep("function marks(i,o,P,RV,place){","function marks(i,o,P,RV,place){const PC=tOf('principle and case');")
rep("(p[1]!=null&&p[2]!=null&&cf(sel)>=40?' in principle, but '+E(lean(sel,p[2]))+' in concrete cases':'')","(p[1]!=null&&p[2]!=null&&tOf('principle and case').has(sel)?' in principle, but '+E(lean(sel,p[2]))+' in a concrete case':'')")
rep("<span><svg width=\"10\" height=\"10\"><circle cx=\"5\" cy=\"5\" r=\"3.2\" fill=\"'+RED+'\"/></svg>answer pair to review</span><span><svg width=\"10\" height=\"10\"><circle cx=\"5\" cy=\"5\" r=\"2.6\" fill=\"none\" stroke=\"'+RED+'\" stroke-width=\"1.4\"/></svg>principle and choices 60+ apart</span>","<span><svg width=\"10\" height=\"10\"><circle cx=\"5\" cy=\"5\" r=\"3.2\" fill=\"'+RED+'\"/></svg>principle and a concrete case point different ways</span><span><svg width=\"10\" height=\"10\"><circle cx=\"5\" cy=\"5\" r=\"2.6\" fill=\"none\" stroke=\"'+RED+'\" stroke-width=\"1.4\"/></svg>another answer pair to review</span>")
a=js.index("function tensions(){"); b=js.index("/* ---------- drill-down: region")
js=js[:a]+open('tools/tensions_src.js').read()+"\n"+js[b:]
# band view: what decides it, its cases, follow-ups, and the rest of the topic
a=js.index(" const S=asked.filter(x=>x[4]),U=asked.filter(x=>!x[4]);"); b=js.index(" if(c.rel&&c.rel.length)")
js=js[:a]+""" const S=asked.filter(x=>x[4]),CS=asked.filter(x=>x[6]),FU=asked.filter(x=>x[3]==='follow-up'),TP=asked.filter(x=>x[3]==='topic'),sec=(t,n,L)=>'<h2 style="margin-top:18px;font-size:17px">'+t+'</h2>'+(n?'<p class="note">'+n+'</p>':'')+'<ul class="ev">'+L.map(li).join('')+'</ul>';
 h+=sec('The answer that sets this band','',S.length?S:[]);if(!S.length)h+='<p class="note">Not asked on your path, so this band is blank.</p>';
 if(CS.length)h+=sec('Concrete cases ('+CS.length+')','The same belief put as a specific situation. Cases never change the band’s colour.',CS);
 if(FU.length)h+=sec('Follow-up answers ('+FU.length+')','Asked only because of an earlier answer of yours. They add detail and are not bands of their own.',FU);
 if(TP.length)h+='<details class="more" style="margin-top:14px"><summary>'+TP.length+' more answer'+(TP.length>1?'s':'')+' on “'+E(c.fam)+'”</summary><p class="note">Reasons, limits and conditions for the whole topic. They are kept as answered and do not set any band.</p><ul class="ev">'+TP.map(li).join('')+'</ul></details>';
 const naL=ev.filter(x=>x[2]==='not asked'&&x[3]!=='topic');if(naL.length)h+='<details style="margin-top:12px"><summary>'+naL.length+' question'+(naL.length>1?'s':'')+' not asked on this path</summary><ul class="ev">'+naL.map(x=>'<li>'+B(stem(x[0]))+'</li>').join('')+'</ul></details>';
"""+js[b:]
rep("const li=x=>'<li>'+(x[3]?'<span class=\"chip\">'+E(x[3])+'</span> ':'')+(x[6]?'<span class=\"chip\">case</span> ':'')+B(stem(x[0]))","const li=x=>'<li>'+(x[7]?'<span class=\"chip\">'+E(x[7])+'</span> ':'')+(x[6]?'<span class=\"chip\">case</span> ':'')+B(stem(x[0]))")
rep("(x[5]!=null?' · '+sg(x[5])+' on this scale':x[4]&&x[2]==='answered'&&!posOf(sel)?' · on neither end':'')","(x[4]&&x[2]==='answered'&&x[5]==null&&!posOf(sel)?' · outside this band’s two ends':'')")
rep("r.bands.length+' characteristic'+(r.bands.length>1?'s':'')+'. Each has its own two ends, so there is no single score for the region. Select one to zoom in to its answers.","r.bands.length+' band'+(r.bands.length>1?'s':'')+'. Each is one belief with its own two ends or its own named answers, so there is no single score for the region. Select one to open its question and answer.")
rep("n=(person().ev[i]||[]).filter(x=>x[2]!=='not asked').length;","n=(person().ev[i]||[]).filter(x=>x[2]!=='not asked'&&x[3]!=='topic').length;")
rep("(c.scaled?'The dot is a provisional summary of the answers below, not a measurement.'+(c.review?(posOf(sel)?' Which answer counts as which position is still under review.':' How this belief’s answers are placed on the scale is still under review.'):''):(posOf(sel)?'This belief is shown in the colour of the position held, not on a two-ended scale. Which answer counts as which position is still under review.':'These answers are named choices, so they are listed as given and not placed on a scale.'))","(c.scaled?'The dot is where your answer to the question below sits between this band’s two ends.':'This belief has named answers with no order between them, so the band takes the shade of the answer chosen. A shade only tells answers apart.')")
# many chromosomes: number them round the ring and name them in a key underneath
rep("'+E(D.chr[k].name.toUpperCase())+'</text>'}).join('')}","'+(D.chr.length>10?k+1:E(D.chr[k].name.toUpperCase()))+'</text>'}).join('')}\nfunction chrKey(){return D.chr.length>10?'<p class=\"note\" style=\"text-align:center;font-size:12.5px;max-width:none\">Chromosomes are numbered 1 to '+D.chr.length+'. Hover a number or a band to name it.</p>':''}")
rep("'<svg id=\"ringsvg\" viewBox=\"0 0 '+S+' '+S+'\">'+h+'</svg>'","'<svg id=\"ringsvg\" viewBox=\"0 0 '+S+' '+S+'\">'+h+'</svg>'+chrKey()")
rep("'<svg id=\"tring\" viewBox=\"0 0 '+S+' '+S+'\">'+h+'</svg>';","'<svg id=\"tring\" viewBox=\"0 0 '+S+' '+S+'\">'+h+'</svg>'+chrKey();")
rep("bh=26,rg=3,pitch=70,","bh=26,rg=3,pitch=(P?90:o?80:70),")
rep(" const [x,y,w,hh]=place(k),cx=x+w/2,cy=y+hh/2;if(PC.has(i))"," if(o||P)return h;const [x,y,w,hh]=place(k),cx=x+w/2,cy=y+hh/2;if(PC.has(i))")
rep("A warm block on the middle line is a belief with named positions and no direction. Hover any of them to read it.","A grey block on the middle line is a belief with named answers and no direction. Hover any of them to read it.")
rep("<text class=\"nm\" x=\"'+cx+'\" y=\"29\" text-anchor=\"middle\">'+E(ch.name)+'</text>","'+(D.chr.length>10?'':'<text class=\"nm\" x=\"'+cx+'\" y=\"29\" text-anchor=\"middle\">'+E(ch.name)+'</text>')+'")
rep("(orient==='h'?karyoH():karyoV());intro=false}","(orient==='h'?karyoH():karyoV()+chrKey());intro=false}")
# numbers only where names would collide; the name shows on hover
rep("fill=\"none\" stroke=\"#17171c\" stroke-width=\"3\" stroke-linecap=\"round\"/><text x=\"'+p[0]+'\" y=\"'+p[1]+'\" text-anchor=\"middle\" dominant-baseline=\"middle\"","fill=\"none\" stroke=\"#17171c\" stroke-width=\"3\" stroke-linecap=\"round\"><title>'+(k+1)+' · '+E(D.chr[k].name)+'</title></path><text style=\"cursor:help\" x=\"'+p[0]+'\" y=\"'+p[1]+'\" text-anchor=\"middle\" dominant-baseline=\"middle\"")
rep("(D.chr.length>10?k+1:E(D.chr[k].name.toUpperCase()))+'</text>'","'<title>'+(k+1)+' · '+E(D.chr[k].name)+'</title>'+(D.chr.length>10?k+1:E(D.chr[k].name.toUpperCase()))+'</text>'")
rep("class=\"cn\" x=\"'+cx+'\" y=\"14\" text-anchor=\"middle\">'+(c+1)+'</text>","class=\"cn\" style=\"cursor:help\" x=\"'+cx+'\" y=\"14\" text-anchor=\"middle\"><title>'+(c+1)+' · '+E(ch.name)+'</title>'+(c+1)+'</text>")
# comparing two people: outline the band where they differ, no extra row of marks
rep("if(o){const d=dif(i);if(d){const [x,y,w,hh]=place(0);h+='<rect x=\"'+x+'\" y=\"'+y+'\" width=\"'+w+'\" height=\"'+hh+'\" rx=\"1.5\" fill=\"'+(d===2?RED:AMB)+'\" pointer-events=\"none\"/>'}k=1}","if(o)return h;")
rep("function marks(i,o,P,RV,place){","function difBox(i,x,y,w,h,vert){const d=dif(i);if(!d)return'';const col=d===2?'#c81e3a':'#e8a11c',r=(rx,ry,rw,rh)=>'<rect x=\"'+rx+'\" y=\"'+ry+'\" width=\"'+rw+'\" height=\"'+rh+'\" rx=\"1.4\" fill=\"'+col+'\" pointer-events=\"none\"/>';return vert?r(x-6.5,y+1,3.2,h-2)+r(x+w+3.3,y+1,3.2,h-2):r(x+1,y-6.5,w-2,3.2)+r(x+1,y+h+3.3,w-2,3.2)}\nfunction marks(i,o,P,RV,place){")
rep("+cell(i,xx,y0+bh/2+.5,bw,bh/2-.5,q[0],q[3],dl,o.q)}","+cell(i,xx,y0+bh/2+.5,bw,bh/2-.5,q[0],q[3],dl,o.q)}")
rep("+cell(i,x0+bwid/2+.5,yy,bwid/2-.5,bh,q[0],q[3],dl,o.q)}","+cell(i,x0+bwid/2+.5,yy,bwid/2-.5,bh,q[0],q[3],dl,o.q)}")
rep("pitch=(P?90:o?80:70),","pitch=(P?90:70),")
rep("let h='<div class=\"note\" style=\"margin-top:12px;font-size:13px\"><b style=\"display:block;margin-bottom:6px;color:#17171c\">Marks '+where+' the bands</b>';","let h='<div class=\"note\" style=\"margin-top:12px;font-size:13px\"><b style=\"display:block;margin-bottom:6px;color:#17171c\">'+(P?'Marks '+where+' the bands':'Bars '+(orient==='h'?'above and below':'either side of')+' a band')+'</b>';")
rep("h+=sw(bx+'background:'+RED,'a different position from '+E(o.name))+sw(bx+'background:'+AMB,'same side, different strength')","h+=sw('width:14px;height:4px;border-radius:2px;background:#c81e3a','a different position from '+E(o.name))+sw('width:14px;height:4px;border-radius:2px;background:#e8a11c','same side, different strength')")
rep("' No mark means the same position, or one of you has none there.'","' No bars means the same position, or one of you has none there.'")
rep("mk+=marks(i,o,P,RV,s=>[xx+.5,y0+bh+3+s*12,bw-1,10])","mk+=marks(i,o,P,RV,s=>[xx+.5,y0+bh+3+s*12,bw-1,10])+(o?difBox(i,xx,y0,bw,bh):'')")
rep("mk+=marks(i,o,P,RV,s=>[x0+bwid+3+s*12,yy+.5,10,bh-1])","mk+=marks(i,o,P,RV,s=>[x0+bwid+3+s*12,yy+.5,10,bh-1])+(o?difBox(i,x0,yy,bwid,bh,1):'')")
# ---------- phones (max-width 700px): one full-width strip per chromosome, a full-screen sheet for the zoom, no hover-only text ----------
rep("let orient='h';",r"""const PH=matchMedia('(max-width:700px)'),NH=matchMedia('(hover:none)'),ph=()=>PH.matches,tap=()=>PH.matches||NH.matches;
const R1ST=D.chr.map((_,c)=>REG.findIndex(r=>r.c===c)),nB=ch=>ch.regions.reduce((a,r)=>a+r.bands.length,0);
const fold=(t,h)=>ph()?'<details class="how"><summary>'+t+'</summary>'+h+'</details>':h;
const KW=()=>{const m=$('#main'),s=getComputedStyle(m);return Math.max(240,m.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight))};let kwd=0;
function karyoM(){const o=other(),P=prof(),Wd=kwd=KW(),rg=3,bh=26,rx=8,bw=(Wd-2-rg*(Math.max(...D.chr.map(c=>c.regions.length))-1))/Math.max(...D.chr.map(nB)),y0=o?9:P?7:2,RV=new Set(rvs().flatMap(r=>[r.left.bi,r.right.bi])),rel=P?new Set(D.prof[P.id]||[]):new Set();let k=0;
 return '<div id="karyo" class="m">'+D.chr.map((ch,c)=>{let x=1,b='';const al=P?ch.regions.flatMap(r=>r.bands).map(align).filter(Boolean):[],H=y0+bh+(P?(al.some(a=>a.flag)?26:al.length?16:7):o?10:11);
  ch.regions.forEach(r=>{const ww=r.bands.length*bw;let mk='';b+='<g class="rg'+(rel.has(r.id)?' rel':'')+'" data-r="'+k+'"><rect class="hit" x="'+(x-1).toFixed(2)+'" y="0" width="'+(ww+2).toFixed(2)+'" height="'+H+'"/>'+(rel.has(r.id)?'<path class="ol" d="M'+(x+1).toFixed(2)+' '+(y0-3)+'h'+(ww-2).toFixed(2)+'"/>':'')+'<g clip-path="url(#cp'+c+')">';
   r.bands.forEach((i,j)=>{const xx=+(x+j*bw).toFixed(2),w=W(i),bb=+bw.toFixed(2);
    if(o){const q=o.q.w[i];b+=cell(i,xx,y0,bb,bh/2-.5,w[0],w[3],'')+cell(i,xx,y0+bh/2+.5,bb,bh/2-.5,q[0],q[3],'',o.q)}else b+=cell(i,xx,y0,bb,bh,w[0],w[3],P&&!align(i)?' opacity=".22"':'');
    mk+=marks(i,o,P,RV,s=>[xx+.5,y0+bh+3+s*12,bb-1,10])+(o?difBox(i,xx,y0,bb,bh):'')});
   b+='</g>'+mk+'</g>';x+=ww+rg;k++});
  const Wt=(x-rg-1).toFixed(2),box='x="1" y="'+y0+'" width="'+Wt+'" height="'+bh+'" rx="'+rx+'"';
  return '<div class="mrow" data-r="'+R1ST[c]+'"><button class="mhd" data-r="'+R1ST[c]+'" aria-label="Open chromosome '+(c+1)+', '+E(ch.name)+'"><b>'+(c+1)+'</b><span>'+E(ch.name)+'</span><small>'+nB(ch)+' bands</small><i aria-hidden="true">›</i></button><svg viewBox="0 0 '+Wd+' '+H+'" role="img" aria-label="Bands of '+E(ch.name)+'"><defs>'+(c?'':HATCH)+'<clipPath id="cp'+c+'"><rect '+box+'/></clipPath></defs><rect '+box+' fill="#fff"/>'+b+'<rect '+box+' fill="none" stroke="#17171c" stroke-opacity=".55" stroke-width="1" pointer-events="none"/></svg></div>'}).join('')+'</div>'}
on(PH,'change',()=>paint());on(window,'resize',()=>{if(ph()&&view==='bands'&&Math.abs(KW()-kwd)>1)paint()});
on(root,'change',e=>{if(e.target.id==='mksel'){mK=e.target.value;paint()}});
let orient='h';""")
rep("function karyo(){const o=other();","function karyo(){const o=other();if(ph())orient='h';")
rep(" A bracket with a number such as 1.2 marks a region. Hover to name it. Select it to open its bands and answers. A blank band says why it is blank when you hover it.'+","'+(ph()?' Tap a chromosome to open its regions, bands and answers. A blank band says why it is blank when you open it.':' A bracket with a number such as 1.2 marks a region. '+(tap()?'':'Hover to name it. ')+'Select it to open its bands and answers. A blank band says why it is blank when you '+(tap()?'open':'hover')+' it.')+")
rep("+'<div class=\"seg\" style=\"margin-top:10px\"><button data-o","+(ph()?'':'<div class=\"seg\" style=\"margin-top:10px\"><button data-o")
rep("⇄ Swap axis</button></div>'+ovLegend()+(orient==='h'?karyoH()","⇄ Swap axis</button></div>')+ovLegend()+(ph()?karyoM():orient==='h'?karyoH()")
# overlay legend: the two main meanings stay visible, the full key folds away
rep("' No bars means the same position, or one of you has none there.'}return h+'</div>'}","' No bars means the same position, or one of you has none there.'}h+='</div>';if(!ph()||!P)return h;return '<div class=\"kv\"><span><i class=\"sw\" style=\"background:'+SUP+'\"></i>supports '+E(P.name)+'</span><span><i class=\"sw\" style=\"background:'+OPP+'\"></i>opposes it</span></div>'+fold('Full key to the marks',h+'<p class=\"note\" style=\"font-size:13px\">A dashed line above a strip is a region this profile draws on.</p>')}")
# ring and tensions ring: larger numbers, thicker bars, numbers and bands open the region
rep("function chrLabels(c,G,r,rl){return ","function chrLabels(c,G,r,rl){if(ph())return G.arcs.map(([a0,a1],k)=>{const p=pol(c,r+21,(a0+a1)/2);return '<path d=\"M'+pol(c,r,a0)+'A'+r+' '+r+' 0 0 1 '+pol(c,r,a1)+'\" fill=\"none\" stroke=\"#17171c\" stroke-width=\"4\" stroke-linecap=\"round\"/><g data-r=\"'+R1ST[k]+'\" style=\"cursor:pointer\"><circle cx=\"'+p[0]+'\" cy=\"'+p[1]+'\" r=\"44\" fill=\"transparent\"/><text class=\"rn\" x=\"'+p[0]+'\" y=\"'+p[1]+'\" text-anchor=\"middle\" dominant-baseline=\"central\">'+(k+1)+'</text></g>'}).join('');return ")
rep("function chrKey(){return ","function chrKey(){if(tap())return '<details class=\"how ck\"><summary>Chromosomes 1 to '+D.chr.length+' by name</summary><div class=\"ckl\">'+D.chr.map((ch,c)=>'<button data-r=\"'+R1ST[c]+'\"><b>'+(c+1)+'</b>'+E(ch.name)+'</button>').join('')+'</div></details>';return ")
rep("G=geom(S,.012,.05),R0=190,R1=300,","G=geom(S,.012,.05),R0=ph()?165:190,R1=300,")
rep("Hover any of them to read it.'+","'+(ph()?'Tap the ring or a number to open that region.':tap()?'Select any of them to read it.':'Hover any of them to read it.')+")
rep("""<svg id="ringsvg" viewBox="0 0 '+S+' '+S+'">""","""<svg id="ringsvg" viewBox="'+(ph()?'10 10 700 700':'0 0 '+S+' '+S)+'">""")
rep("""<svg id="tring" viewBox="0 0 '+S+' '+S+'">""","""<svg id="tring" viewBox="'+(ph()?'10 10 700 700':'0 0 '+S+' '+S)+'">""")
rep("""text-anchor="middle" style="font:500 17px Arial;fill:#17171c;letter-spacing:0">'+E(o?""","""text-anchor="middle" style="font:500 '+(ph()?Math.min(32,Math.round(480/(o?o.name:P?P.name:person().name).length)):17)+'px Arial;fill:#17171c;letter-spacing:0">'+E(o?""")
rep("""y="'+(c+16)+'" text-anchor="middle">'""","""y="'+(c+(ph()?26:16))+'" text-anchor="middle">'""")
rep("function head(sub){","function head(sub){const folded=ph()&&(view==='ring'||view==='tens');")
rep("""'</h2><p class="note">'+sub+'</p>'}\n/* ---------- full""","""'</h2>'+(folded?fold('How to read this','<p class="note">'+sub+'</p>'):'<p class="note">'+sub+'</p>')}\n/* ---------- full""")
rep("else{paint();zoom(2,e)}return}","else{paint();zoom(ph()?1:2,e)}return}")
rep("if(view!=='tens')paint();zoom(2,e);return}","if(view!=='tens')paint();zoom(ph()&&b.closest('#ringsvg')?1:2,e);return}")
rep("""r="'+(hot?4:2.6)+'\"""","""r="'+(hot?4:2.6)*(ph()?1.6:1)+'\"""")
rep("""r="'+(hot?3.6:2.2)+'\"""","""r="'+(hot?3.6:2.2)*(ph()?1.6:1)+'\"""")
rep("""r="2.2" fill="'+grad(p[0])+'\"""","""r="'+(ph()?4:2.2)+'" fill="'+grad(p[0])+'\"""")
rep("const p=pol(c,R0-16-(n%2)*20,mid(G.A[b]));","let p=pol(c,R0-16-(n%2)*20,mid(G.A[b]));if(ph()){for(let t=0;t<27;t++){const l=t%3,s=Math.ceil(Math.floor(t/3)/2)*(Math.floor(t/3)%2?1:-1);p=pol(c,R0-26-l*42,mid(G.A[b])+s*.17);if(!put.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<41))break}put.push(p)}")
rep("""style="cursor:pointer"><circle cx="'+p[0]+'" cy="'+p[1]+'" r="8.5\"""","""style="cursor:pointer">'+(ph()?'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="30" fill="transparent"/>':'')+'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(ph()?19:8.5)+'\"""")
rep("""dominant-baseline="central" style="fill:#fff;font-size:10px">'""","""dominant-baseline="central" style="fill:#fff;font-size:'+(ph()?22:10)+'px">'""")
rep("""out+='<div class="kv" style="justify-content:center"><span><svg width="14\"""","""out+=fold('Key to dots and lines','<div class="kv" style="justify-content:center"><span><svg width="14\"""")
rep("another answer pair to review</span></div>';\n const cut","another answer pair to review</span></div>');\n const cut")
rep("const wide=w>=h;","const wide=w>=h||ph();")
rep("wedge(c,R0-18,R0-5,a0,a1)","wedge(c,R0-(ph()?34:18),R0-5,a0,a1)",0)
rep(" Object.keys(PB).forEach((b,n)=>{"," const put=[];Object.keys(PB).forEach((b,n)=>{")
# hover text is for pointers that can hover; on touch the zoom carries the same information
rep("on(document,'mousemove',ev=>{","on(document,'mousemove',ev=>{if(tap())return;")
rep("window.scrollTo({top:0,behavior:'smooth'})","window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})")
rep("d&&d.scrollIntoView({behavior:'smooth',block:'center'})","d&&d.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:ph()?'start':'center'})")
# zoom sheet: short title, region tabs, and the tapped band brought into view
rep("$('#zcrumb').innerHTML='Genome › '","$('#zcrumb').innerHTML=ph()?(level===2?E(r.name):(r.c+1)+' · '+E(D.chr[r.c].name)):'Genome › '")
rep("const box=z.querySelector('.zbox');box.scrollTop=0;","const box=z.querySelector('.zbox');box.scrollTop=0;if(ph()&&level===1&&(back||(ev&&ev.target.closest('[data-i]')))){const a=$('#cat .cl [aria-pressed=true]');if(a&&a.getBoundingClientRect().bottom>innerHeight)a.scrollIntoView({block:'center'})}")
rep("\n let h='<span class=\"k\">Chromosome '","\n let h=(ph()&&D.chr[r.c].regions.length>1?'<div class=\"rtabs\" role=\"group\" aria-label=\"Regions of this chromosome\">'+REG.map((x,k)=>x.c===r.c?'<button data-r=\"'+k+'\" aria-pressed=\"'+(k===selR)+'\">'+E(x.name)+'</button>':'').join('')+'</div>':'')+'<span class=\"k\">Chromosome '")
# matches: the kind filter is a menu on phones
rep("<span class=\"k\" style=\"margin-left:10px\">Kind</span><button data-mk=\"\" aria-pressed=\"'+(mK==='')+'\">All</button>'+KINDS.map(","'+(ph()?'<select id=\"mksel\" aria-label=\"Kind of profile\"><option value=\"\">All kinds</option>'+KINDS.map(k=>{const n=ids.filter(id=>D.kind[id]===k).length;return n?'<option value=\"'+E(k)+'\"'+(mK===k?' selected':'')+'>'+E(PL(k))+' ('+n+')</option>':''}).join('')+'</select>':'<span class=\"k\" style=\"margin-left:10px\">Kind</span><button data-mk=\"\" aria-pressed=\"'+(mK==='')+'\">All</button>')+(ph()?[]:KINDS).map(")
# no signed numbers for profile fit: say supports or opposes
rep("x.push('defining '+sg(a.core)+(a.mixed?' (mixed)':''));","x.push((a.core>=0?'supports':'opposes')+' a defining belief');")
rep("x.push('typical '+sg(a.typ));","x.push((a.typ>=0?'supports':'opposes')+' a typical belief');")
rep("\">defining '+sg(a.core)+'</span>'","\">defining · '+(a.core>=0?'supports':'opposes')+'</span>'")
rep("\">typical '+sg(a.typ)+'</span>'","\">typical · '+(a.typ>=0?'supports':'opposes')+'</span>'")
rep("(e.value>0?'supports':e.value<0?'opposes':'neutral')+' ('+sg(Math.round(e.value))+')'","(e.value>0?'supports':e.value<0?'opposes':'neutral')")
rep("where on the nine chromosomes the profile’s rules fall","where on the chromosomes the profile’s rules fall")
rep(" more, marked under the bands.</p>"," more, marked above and below their bands.</p>")
# `superseded` lists claim IDs the scorer set aside, not a reason to hide the profile
rep("const sup0=x=>Array.isArray(x)?x.length>0:!!x;","const sup0=x=>x===true;")
# ---------- QA round, 31 Dec: words not scores, honest counts, keyboard, dialog, Back button, links ----------
def cut(a,z,new):
    # replaces everything from the first a up to (not including) the next z
    global js
    i=js.index(a); j=js.index(z,i+len(a)); old=js[i:j]; js=js[:i]+new+js[j:]; return old
rep("const KINDS=[",r"""// a trailing code in a name, such as (FE), is dropped unless two names would then be the same
C=Object.assign({},C,{names:(n=>{const f=x=>x.replace(/\s*\([A-Z]{2,4}\)$/,''),s={},o={};Object.values(n).forEach(x=>{s[f(x)]=(s[f(x)]||0)+1});Object.keys(n).forEach(k=>{o[k]=s[f(n[k])]>1?n[k]:f(n[k])});return o})(C.names)});
// rule texts: a sentence that only cites another rule by its code is left out
const CODE=/\b[A-Z]{2,6}(?:\.[A-Za-z0-9-]+)+/,plain=s=>{s=String(s??'');return CODE.test(s)?(s.match(/(?:[^.]|\.(?=\S))+\.?/g)||[]).filter(x=>!CODE.test(x)).join('').trim():s};
const pl=(n,s)=>n+' '+s+(n===1?'':'s');
const KINDS=[""")
rep("const stem=s=>C.questions[s]?C.questions[s].stem:s;","const stem=s=>C.questions[s]?C.questions[s].stem:'A question from an earlier version of the survey';")
rep("B(C.questions[e.slot]?C.questions[e.slot].stem:e.slot)","B(stem(e.slot))",0)
rep("'<span class=\"chip\">'+E(e.claim)+(e.role?' · '+(e.role==='Core'?'defining':e.role==='Contradictory'?'contradictory':'typical'):'')+'</span> '+E(cl?cl.claim:'')+'<br>'","(e.role?'<span class=\"chip\">'+(e.role==='Core'?'defining':e.role==='Contradictory'?'ruled out':'typical')+'</span> ':'')+E(plain(cl?cl.claim:''))+'<br>'")
# ---- what a grade rests on. The scorer counts groups of rules (r.possible), not single rules: two rules read from the same answers are one group.
rep("function profHtml(id){",r"""const answered=()=>person().w.filter(w=>!['skipped','notasked','unsure','noshare'].includes(w[3])).length;
const thin=r=>r.grade==='hidden'&&(r.display==='insufficient'||!answered()),gr=r=>thin(r)?'thin':r.grade;
function tally(id){const r=C.people[pid()][id],R=r.rules??C.rules[id]??{},S=r.split||{support:[],oppose:[]},g={};Object.keys(R).forEach(k=>{if(R[k].role==='Core')(g[R[k].family]=g[R[k].family]||{ids:[],s:0,o:0}).ids.push(k)});
 S.support.forEach(k=>{const x=R[k]&&g[R[k].family];if(x)x.s=1});S.oppose.forEach(k=>{const x=R[k]&&g[R[k].family];if(x)x.o=1});const v=Object.values(g),open=v.filter(x=>!x.s&&!x.o);return{n:v.length,yes:v.filter(x=>x.s&&!x.o).length,no:v.filter(x=>x.o).length,open}}
// the scorer's notes, minus the two that are written for people who maintain it
const note=r=>plain(String(r.policy||'').replace(/supporting fit below 60%/i,'Its typical beliefs fit only in part.').replace(/At most half of weighted defining evidence is resolved/i,'Some questions bear on its defining beliefs only in part, so at most half of the evidence looked for is settled').replace(/Narrow, research-only proxy\. No inference from immigration volume alone/i,'A narrow indicator. Nothing is inferred from views on immigration levels alone')).trim().replace(/([^.!?])$/,'$1.');
function why(id){const r=C.people[pid()][id],t=tally(id),g=gr(r);if(g==='qualified')return note(r)||'Held at a qualified match. No specific reason is recorded.';if(g==='thin'||g==='full'||g==='scoped'||t.no)return '';if(r.display==='conditions')return 'This one is checked by conditions met or not met, not by defining beliefs.';return note(r)}
const survey='<a class="lnk" href="/d8/survey">Go to the survey</a>',blankMsg=()=>answered()?'':'<div class="finding"><b>There is nothing to draw yet.</b> Every question was skipped or marked unsure, so every band is blank. '+survey+'</div>';
function profHtml(id){""")
cut(" if(P){const r=P.row,GR=","  const S=r.split",r""" if(P){const r=P.row,g=gr(r),t=tally(id),cl=id=>'<li>'+E(plain(P.rules[id]?P.rules[id].claim:''))+'</li>',G=GRD.find(x=>x[0]===g);
  h='<span class="k">'+E(r.kind==='profile'?'Profile':r.kind==='finding'?'Specific finding':'Research proxy')+'</span><h2>'+E(P.name)+'</h2><p class="note"><b>'+E(G?G[1]:'')+'.</b> '+E(G?G[2]:'')+'</p>';
  if(g==='thin')h+='<p class="finding">Your answers settle '+(t.n?(t.yes+t.no)+' of its '+pl(t.n,'defining belief'):'none of its conditions')+', too few to say whether it fits. That is not a mismatch. '+(answered()?'':survey)+'</p>';
  else if(r.display==='conditions')h+='<p class="finding">This is reported as conditions met or not met, not as a score.</p>';
  else if(t.n)h+='<p class="note">'+(t.yes===t.n?'Your answers agree on '+(t.n===1?'its one defining belief':t.n===2?'both of its defining beliefs':'all '+t.n+' of its defining beliefs'):'Of its '+pl(t.n,'defining belief')+', your answers agree on '+t.yes+', differ on '+(t.no||'none')+' and leave '+(t.open.length||'none')+' unsettled')+'.</p>';
  if(g!=='thin'&&(r.policy||g==='qualified'))h+='<p class="note">'+E(note(r)||why(id))+'</p>';
""")
rep("if(S.oppose.length)h+='<h2 style=\"margin-top:18px\">Where you differ</h2><ul>'+S.oppose.map(cl).join('')+'</ul>';","if(S.oppose.length)h+='<h2 style=\"margin-top:18px\">Where you differ</h2><ul>'+S.oppose.map(cl).join('')+'</ul>';\n  const op=t.open.filter(x=>!x.ids.some(k=>(r.missing||[]).includes(k)||(r.conflicts||[]).includes(k)));if(op.length&&g!=='thin')h+='<h2 style=\"margin-top:18px\">Not settled by your answers</h2><ul>'+op.map(x=>cl(x.ids[0])).join('')+'</ul><p class=\"note\">Skipped, neutral, unsure or mixed answers leave these open. They count neither for nor against.</p>';")
rep("Defining beliefs in conflict</h2>","Defining beliefs in dispute</h2><p class=\"note\">Some of your answers go against these, but not enough to settle them.</p>")
rep("cl(x):'<li>'+E(typeof x==='string'?x:JSON.stringify(x))+'</li>'","cl(x):'<li>'+E(typeof x==='string'?plain(x):'')+'</li>'")
cut("const GRD=[","\n",r"""const GRD=[['full','Full match','Your answers support its defining beliefs and oppose none of them. In a longer list, one or two can be left unsettled.'],['qualified','Qualified match','A match, with a stated qualification.'],['scoped','Narrow finding','A finding about one question area, not a whole outlook.'],['shared','Shared beliefs only','You share some of its beliefs, but that does not establish the whole profile. Not a match.'],['hidden','Not a match','Your answers do not establish it.'],['thin','Not enough answers','Too few of its defining beliefs are settled to compare.']];""")
rep("hidden:'Not a match'},GORD=['full','qualified','scoped','shared','hidden'];","hidden:'Not a match',thin:'Not enough answers'},GORD=['full','qualified','scoped','shared','hidden','thin'];")
# ---- matches
rep("ids.filter(id=>R[id].grade===g&&","ids.filter(id=>gr(R[id])===g&&")
rep("inG(R[id].grade)).sort((a,b)=>GORD.indexOf(R[a].grade)-GORD.indexOf(R[b].grade)","inG(gr(R[id]))).sort((a,b)=>GORD.indexOf(gr(R[a]))-GORD.indexOf(gr(R[b]))")
rep(" h+='<div class=\"mtiles\">'+GRD.map("," const nt=ids.filter(id=>thin(R[id])).length,TI=GRD.filter(g=>g[0]!=='thin'||nt);\n if(nt===ids.length){$('#main').innerHTML='<span class=\"k\">Matches</span><h2>Not enough answers to compare</h2><p class=\"note\">Each of the '+ids.length+' profiles is compared on its own defining beliefs. Your answers settle too few of them to say whether any profile fits. That is not '+ids.length+' mismatches: nothing has been compared yet.</p><p style=\"margin-top:14px\"><a class=\"pill\" href=\"/d8/survey\">Go to the survey</a></p>';return}\n if(nt*2>ids.length)h+='<p class=\"finding\">Your answers settle too little to compare you with '+nt+' of the '+ids.length+' profiles. '+survey+'</p>';\n h+='<div class=\"mtiles'+(nt?' six':'')+'\">'+TI.map(")
rep("nc=Object.values(rules).filter(x=>x.role==='Core').length,g=r.grade;","t=tally(id),w=why(id),g=gr(r);")
rep("(nc?'<span class=\"chip '+(S.support.length?'s':'')+'\" title=\"Defining beliefs of this profile that the answers support\">agrees on '+S.support.length+' of '+nc+'</span>':'')+(S.oppose.length?'<span class=\"chip o\">differs on '+S.oppose.length+'</span>':'')","(t.n?'<span class=\"chip '+(t.yes?'s':'')+'\">agrees on '+t.yes+' of '+t.n+'</span>':'')+(t.no?'<span class=\"chip o\">differs on '+t.no+'</span>':'')+(t.open.length?'<span class=\"chip\" title=\"Skipped, neutral, unsure or mixed answers. They count neither way.\">'+t.open.length+' not settled</span>':'')")
rep("' typical</span>':'')})()+'</span></summary>","' typical</span>':'')})()+'</span>'+(w?'<small class=\"why\">'+E(w)+'</small>':'')+'</summary>")
rep("<span>“agrees on 2 of 3” counts the profile’s defining beliefs</span>","<span>“agrees on 2 of 3” counts the profile’s defining beliefs. Two that rest on the same answers count as one. “Not settled” counts neither way.</span>")
# ---- blank bands
rep("const STT={skipped:'skipped',","const BLK={skipped:'you skipped its question',nolean:'you answered neither agree nor disagree, which is not a position',unsure:'you answered unsure',notasked:'its question was not asked on your path',offscale:'your answer sits outside the positions this band can show'};\nconst STT={skipped:'skipped',")
rep("(c.scaled?'The dot is where your","((isCat(sel)?!held(sel).length:p[0]==null)?'This band is blank because '+(BLK[p[3]]||'there is no position to show')+'.':c.scaled?'The dot is where your")
rep("if(!S.length)h+='<p class=\"note\">Not asked on your path, so this band is blank.</p>';","if(!S.length)h+='<p class=\"note\">None. The question was not asked on your path.</p>';")
rep("(st==='nolean'?'#8f8aa6':'#fff')+'\" stroke-width=\"'+(st==='nolean'?1.2:.7)+'\"'","(st==='nolean'?'#8f8aa6':st==='skipped'?'#b9b4cc':'#fff')+'\" stroke-width=\"'+(st==='nolean'?1.2:st==='skipped'?1:.7)+'\"'+(st==='skipped'?' stroke-dasharray=\"2 2\"':'')")
rep("<span><i class=\"sw e-notasked\"></i>not asked</span>","<span><i class=\"sw e-notasked\"></i>not asked</span><span><i class=\"sw e-skipped\"></i>skipped</span>")
rep("' characteristic'+(r.bands.length>1?'s':'')","' band'+(r.bands.length>1?'s':'')")
# ---- headings and tension wording
rep("'</span><h2>'+(n?'Your genome and '+E(n):'Your genome')+'</h2>'","'</span><h2>'+(view==='tens'?'Answer pairs worth a second look':(view==='ring'?'Your genome as a ring':'Your genome')+(n?(view==='ring'?', with ':' and ')+E(n):''))+'</h2>'")
rep("(folded?fold('How to read this','<p class=\"note\">'+sub+'</p>'):'<p class=\"note\">'+sub+'</p>')}","(folded?fold('How to read this','<p class=\"note\">'+sub+'</p>'):'<p class=\"note\">'+sub+'</p>')+blankMsg()}")
rep("topC=Object.entries(byChr).sort(","topC=Object.entries(byChr).filter(x=>x[1]>1).sort(")
cut(" out+='<div class=\"tsum\">"," const fb=(f,l,n)=>",r""" if(!L.length){$('#main').innerHTML=out+(answered()?'<p class="finding" style="margin-top:18px">None of the answer pairs we check point different ways in your answers.</p>':'');return}
 const nw={'principle and case':'pair where a principle and a concrete case point different ways','paired cases':'paired case','scope check':'scope check','trade-off':'trade-off'},kinds=TK.filter(nK),say=k=>k==='principle and case'?nK(k)+' pair'+(nK(k)===1?'':'s')+' where a principle and a concrete case point different ways':pl(nK(k),nw[k]),lst=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
 out+='<div class="tsum'+(topC.length?'':' two')+'"><div><span class="num">'+L.length+'</span><p>answer pair'+(L.length===1?'':'s')+' worth a second look, across '+BL.length+' of '+ORD.length+' bands.</p></div><div><span class="num">'+nK('principle and case')+'</span><p>where a principle and a concrete case point different ways.'+(kinds.some(k=>k!=='principle and case')?' The rest: '+lst(kinds.filter(k=>k!=='principle and case').map(say))+'.':'')+'</p></div>'+(topC.length?'<div><span class="num" style="font-size:15px;line-height:1.3">'+topC.join('<br>')+'</span><p>where they cluster. Counts, not scores.</p></div>':'')+'</div><p class="note">These are specific pairs of your own answers, not a measure of distance. A gap between principle and practice is common and is not an error: it usually means a second value came into play. Nothing here changes a result.</p>';
 if(!tSet&&!nK(tF))tF=kinds[0];
""")
rep("if(tf){tF=tf.dataset.tf;","if(tf){tSet=true;tF=tf.dataset.tf;")
rep("if(!tPass(sel))tF='all';","if(!tPass(sel)){tF='all';tSet=true}")
rep("let zl=0;","let tSet=false,zl=0;")
rep("style=\"font-weight:400;color:#8a869c\">'+n+' ans<","style=\"font-weight:400;color:#59556c\">'+n+' ans<")
rep("\" aria-label=\"Open chromosome '+(c+1)+', '+E(ch.name)+'\"><b>'","\"><b>'")
# ---- search: a list of results under the box
rep("q=$('#find').value.trim().toLowerCase();s.innerHTML","q='';s.innerHTML")
cut(" $('#find').oninput=","\n",r""" const F=$('#find'),fr=$('#fres'),fs=$('#fstat');let fi=-1;const hits=()=>[...fr.querySelectorAll('[role=option]')],shut=()=>{fr.hidden=true;fr.innerHTML='';fi=-1;F.setAttribute('aria-expanded','false');F.removeAttribute('aria-activedescendant')},take=v=>{F.value='';fs.textContent='';shut();setCmp(v)},
  mark=k=>{const L=hits();if(!L.length)return;fi=(k+L.length)%L.length;L.forEach((x,j)=>x.setAttribute('aria-selected',j===fi));F.setAttribute('aria-activedescendant',L[fi].id);L[fi].scrollIntoView({block:'nearest'})};
 F.oninput=F.onfocus=()=>{const q=F.value.trim().toLowerCase();fi=-1;F.removeAttribute('aria-activedescendant');if(!q){shut();fs.textContent='';return}
  const has=n=>n.toLowerCase().includes(q),L=D.people.map((p,i)=>['p:'+i,p.name,'Another person',i]).filter(x=>x[3]!==pi&&has(x[1])).concat(Object.keys(D.kind).filter(id=>C.names[id]&&has(C.names[id])).sort((a,b)=>C.names[a].localeCompare(C.names[b])).map(id=>[id,C.names[id],D.kind[id]]));
  fr.innerHTML=L.length?L.map((x,j)=>'<div role="option" id="fo'+j+'" aria-selected="false" data-f="'+E(x[0])+'"><b>'+E(x[1])+'</b><small>'+E(x[2])+'</small></div>').join(''):'<p>No profile matches “'+E(F.value.trim())+'”.</p>';fr.setAttribute('role',L.length?'listbox':'group');fr.hidden=false;F.setAttribute('aria-expanded','true');fs.textContent=L.length?L.length+(L.length===1?' result':' results'):'No profile matches'};
 F.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!hits().length)return;e.preventDefault();mark(e.key==='ArrowDown'?fi+1:fi<0?-1:fi-1)}else if(e.key==='Enter'){const L=hits(),x=L[fi]||(L.length===1&&L[0]);if(x){e.preventDefault();take(x.dataset.f)}}else if(e.key==='Escape'&&!fr.hidden){e.preventDefault();F.value='';fs.textContent='';shut()}};
 F.onblur=()=>shut();fr.onmousedown=e=>e.preventDefault();fr.onclick=e=>{const x=e.target.closest('[data-f]');if(x)take(x.dataset.f)};""")
# ---- tooltip text shared by hover and keyboard focus
_t=cut("else{const i=t.dataset.i!=null?","\n  tip.innerHTML=h;","else h=tipB(t);")
rep("function setCmp(v){","function tipB(t){let h='';"+_t[5:-1].rstrip()+";return h}\nfunction setCmp(v){")
rep(" fill();paint()}\nfunction tipB"," fill();readHash();paint();const px=(history.state||{}).px;if(px&&REG[px.r]&&RB[px.s]===px.r){hd=px.h;selR=px.r;sel=px.s;markSel();zdraw(px.l)}}\nfunction tipB")
# ---- zoom: zdraw draws it, zoom() also keeps the browser history in step, so Back closes one level at a time
rep("function zoom(level,ev,back){const z=$('#zoom'),was=zl;zl=level;if(!level){z.className='';z.setAttribute('aria-hidden','true');document.body.style.overflow='';return}",r"""let hd=0,busy=0,queued=null,opener=null;const hist=(m,url)=>{try{history[m](Object.assign({},history.state,{px:zl?{l:zl,h:hd,s:sel,r:selR}:undefined}),'',url)}catch{}};
const settle=()=>{clearTimeout(busy);busy=0;const q=queued;queued=null;if(q)zoom(...q)},goBack=n=>{busy=setTimeout(settle,700);history.go(-n)};
function zoom(level,ev,back){if(busy){queued=[level,ev,back];return}const was=zl;
 if(!level){if(was){const n=hd;hd=0;zdraw(0);if(n)goBack(n)}return}
 if(!was){const t=ev&&ev.target&&ev.target.closest?ev.target:null,row=t&&t.closest('.mrow');opener={i:sel,el:row?row.querySelector('.mhd'):t&&t.closest('button,a,summary,[tabindex]')}}
 zdraw(level,ev,back);if(level>was){hd++;hist('pushState')}else{if(level<was&&hd>1){hd--;goBack(1)}else hist('replaceState')}}
on(window,'popstate',e=>{if(busy){if(zl)hist('replaceState');settle();return}const p=(e.state||{}).px;if(!p||!REG[p.r]){if(zl){hd=0;zdraw(0)}return}const b=p.l<zl;hd=p.h;if(!b){selR=p.r;sel=p.s}markSel();zdraw(p.l,null,b);if(b)hist('replaceState')});
on(document,'focusin',e=>{if(zl&&!$('.zbox').contains(e.target))$('.zbox').focus({preventScroll:true})});
function zfocus(level,was,back){const box=$('.zbox'),a=document.activeElement,go=x=>x&&x.focus({preventScroll:true});
 if(!level){const o=opener;opener=null;go(o&&o.el&&o.el.isConnected?o.el:root.querySelector('#main svg [data-i="'+(o?o.i:sel)+'"][tabindex]')||$('#seg [aria-pressed=true]'));return}
 box.setAttribute('aria-label',(level===2?D.chars[sel].t+', in ':'')+REG[selR].name+', '+D.chr[REG[selR].c].name);
 if(back)go(box.querySelector('.cl [aria-pressed=true]'));else if(level!==was)go(box);else if(!box.contains(a)||!a.offsetParent)go(box.querySelector('.rtabs [aria-pressed=true]')||box)}
function zdraw(level,ev,back){const z=$('#zoom'),was=zl;zl=level;if(!level){z.className='';z.setAttribute('aria-hidden','true');document.body.style.overflow='';if(was)zfocus(0,was);return}""")
rep("c.querySelectorAll('.cl button').forEach(x=>{if(back)x.style.animation='none'})}}","c.querySelectorAll('.cl button').forEach(x=>{if(back)x.style.animation='none'})}zfocus(level,was,back)}")
rep("box.style.transformOrigin=ev?","box.style.transformOrigin=ev&&ev.clientX?")
rep("on(document,'keydown',e=>{if(!zl)return;if(e.key==='Escape')zoom(0);else if(",r"""on(document,'keydown',e=>{if(!zl)return;if(e.key==='Tab'){const box=$('.zbox'),L=[...box.querySelectorAll('button,summary,a[href],select,input')].filter(x=>x.offsetParent),a=document.activeElement,k=L.indexOf(a);if(L.length&&(e.shiftKey?k<=0:k===L.length-1||k<0&&a!==box)){e.preventDefault();L[e.shiftKey?L.length-1:0].focus()}return}if(e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='Escape')zoom(0);else if(""")
# ---- keyboard: the genome and the rings are one tab stop each; arrows move, Enter opens
rep("function markSel(){",r"""const reading=(i,q)=>isCat(i)?catText(i,q):q?(q.w[i][0]==null?STT[q.w[i][3]]||'no position':lean(i,q.w[i][0])):lean(i,val(i));
function bandName(i){const o=other(),P=prof(),n=view==='tens'?rvs().filter(r=>r.left.bi===i||r.right.bi===i).length:0;return D.chars[i].t+': '+reading(i)+(o?'. '+o.name+': '+reading(i,o.q):'')+(P?'. '+P.name+': '+atext(i):'')+(n?'. '+pl(n,'answer pair')+' to review':'')}
function rove(){const k=$('#karyo:not(.m)'),s=k||$('#ringsvg')||$('#tring');if(!s)return;s.setAttribute('role','group');s.setAttribute('aria-label',(k?'Belief genome':'Belief genome as a ring')+', '+ORD.length+' bands. Left and right arrows move between bands, up and down between chromosomes. '+(k?'Enter opens the region.':'Enter opens the band.').replace(k&&orient==='v'?'Left and right arrows move between bands, up and down':'\0',k&&orient==='v'?'Up and down arrows move between bands, left and right':''));const seen=new Set();
 s.querySelectorAll('[data-i]').forEach(x=>{const i=+x.dataset.i;if(seen.has(i)){x.setAttribute('aria-hidden','true');return}seen.add(i);x.setAttribute('role','button');x.setAttribute('aria-label',bandName(i));x.setAttribute('tabindex',i===sel?'0':'-1')})}
const NS='http://www.w3.org/2000/svg',unfoc=()=>{const f=$('#kf');f&&f.remove()};
on(document,'focusin',e=>{const t=e.target;if(!t.matches||!t.matches('#main svg [data-i][tabindex]'))return;const s=t.ownerSVGElement;s.querySelectorAll('[tabindex="0"]').forEach(x=>x.setAttribute('tabindex','-1'));t.setAttribute('tabindex','0');unfoc();if(!t.matches(':focus-visible'))return;
 let f;if(t.tagName==='path'){f=document.createElementNS(NS,'path');f.setAttribute('d',t.getAttribute('d'))}else{f=document.createElementNS(NS,'rect');const B=[...s.querySelectorAll('.bd[data-i="'+t.dataset.i+'"]')].map(x=>x.getBBox()),x=Math.min(...B.map(b=>b.x)),y=Math.min(...B.map(b=>b.y));Object.entries({x:x-2,y:y-2,width:Math.max(...B.map(b=>b.x+b.width))-x+4,height:Math.max(...B.map(b=>b.y+b.height))-y+4,rx:4}).forEach(a=>f.setAttribute(a[0],a[1]))}
 f.id='kf';s.append(f);const r=t.getBoundingClientRect(),tip=$('#tip');tip.innerHTML=tipB(t);tip.style.transform='translate('+Math.max(8,Math.min(innerWidth-320,r.right+10))+'px,'+Math.max(8,Math.min(innerHeight-tip.offsetHeight-12,r.bottom+14))+'px)';tip.style.opacity=1});
on(document,'focusout',e=>{if(e.target.matches&&e.target.matches('#main svg [data-i]')){unfoc();$('#tip').style.opacity=0}});
on(document,'keydown',e=>{const t=e.target;if(zl||e.altKey||e.ctrlKey||e.metaKey||!t.matches||!t.matches('#main svg [data-i][tabindex]'))return;const s=t.ownerSVGElement;let i=+t.dataset.i,key=e.key;
 if(key==='Enter'||key===' '){e.preventDefault();const r=t.getBoundingClientRect();t.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));return}
 if(s.id==='karyo'&&orient==='v')key={ArrowUp:'ArrowLeft',ArrowDown:'ArrowRight',ArrowLeft:'ArrowUp',ArrowRight:'ArrowDown'}[key]||key;
 const c=REG[RB[i]].c,row=k=>D.chr[k].regions.flatMap(r=>r.bands),N=D.chr.length,me=row(c),p=ORD.indexOf(i);
 if(key==='ArrowRight')i=ORD[Math.min(ORD.length-1,p+1)];else if(key==='ArrowLeft')i=ORD[Math.max(0,p-1)];else if(key==='ArrowDown'||key==='ArrowUp'){const k=c+(key==='ArrowDown'?1:-1);if(k>=0&&k<N){const R=row(k);i=R[Math.min(R.length-1,me.indexOf(i))]}}else if(key==='Home')i=me[0];else if(key==='End')i=me[me.length-1];else return;
 e.preventDefault();const n=s.querySelector('[data-i="'+i+'"][tabindex]');if(n){n.focus({preventScroll:true});const r=n.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-70)n.scrollIntoView({block:'center'})}});
// ---- the view and the profile are kept in the address, by name; a person laid over is not
const slug=id=>C.names[id].normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),VN={bands:'genome',ring:'ring',tens:'tensions',match:'matches'},ours=()=>/^#(view|profile)=/.test(location.hash);
function readHash(){if(!ours())return false;const q=new URLSearchParams(location.hash.slice(1)),v=Object.keys(VN).find(k=>VN[k]===q.get('view')),id=Object.keys(D.kind).find(k=>C.names[k]&&slug(k)===q.get('profile'));view=v||'bands';if(id||!cmp.startsWith('p:'))cmp=id||'';const R=D.prof[cmp];if(R&&R.length&&RKEY[R[0]]!=null){selR=RKEY[R[0]];sel=REG[selR].bands[0]}$('#cmp').value=cmp;return true}
function writeHash(){const a=[];if(view!=='bands')a.push('view='+VN[view]);if(cmp&&!cmp.startsWith('p:'))a.push('profile='+slug(cmp));const h=a.length?'#'+a.join('&'):'';if(h===location.hash||(!h&&!ours()))return;hist('replaceState',h||location.pathname+location.search)}
on(window,'hashchange',()=>{if(readHash())paint()});
function markSel(){""")
rep("if(zl){regionPanel();detail()}side()}","if(zl){regionPanel();detail()}side();rove();writeHash()}")
rep("b.classList.toggle('cur',+b.dataset.i===sel))}}\non(","b.classList.toggle('cur',+b.dataset.i===sel));if(!k.classList.contains('m'))k.querySelectorAll('[tabindex]').forEach(b=>b.setAttribute('tabindex',+b.dataset.i===sel?'0':'-1'))}}\non(")
rep("const sg=n=>n==null?'–':(n>0?'+':'')+Math.round(n),pc=","const pc=")
rep("init();\n","init();\nreturn()=>{offs.forEach(f=>f());document.body.style.overflow='';root.innerHTML=''};\n")
skeleton='''<div class="wrap"><p class="k">Your results</p><h1>Your belief genome</h1><div class="row"><div class="lb" role="group" aria-label="Lay a profile over it"><span class="k" aria-hidden="true">Lay a profile over it</span><span style="position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:6px"><input id="find" type="search" placeholder="Search profiles" aria-label="Search the profiles" role="combobox" aria-expanded="false" aria-controls="fres" aria-autocomplete="list" autocomplete="off"><select id="cmp" aria-label="Profile to lay over the genome"></select><span id="fres" aria-label="Matching profiles" hidden></span></span><span id="fstat" class="vh" role="status"></span></div><div class="seg" id="seg"><button data-v="bands">Genome</button><button data-v="ring">Ring</button><button data-v="tens">Tensions</button><button data-v="match">Matches</button></div></div><div class="card" id="main"></div><div class="card" id="side"></div></div><div id="zoom" aria-hidden="true"><div class="zbg" data-z="close"></div><div class="zbox" tabindex="-1" role="dialog" aria-modal="true" aria-label="Drill-down"><div class="zbar"><button data-z="back" aria-label="Back">\\u2190</button><span id="zcrumb" class="crumb"></span><span class="zsp"></span><button data-z="prev" aria-label="Previous">\\u2039</button><button data-z="next" aria-label="Next">\\u203a</button><button data-z="close" aria-label="Close">\\u2715</button></div><div id="cat" class="zpane"></div><div id="detail" class="zpane"></div></div></div><div id="tip" aria-hidden="true"></div>'''
out='''// Genome results renderer. Generated by tools/port.py from claude-wave/genome2.html; do not edit by hand.
// All text written to the page passes through E() or B(), which escape HTML.
// D is the view model from model.ts; C holds names, rules, questions, answers and the 82 profile records.
/* eslint-disable */
export function mount(root, D, C) {
root.innerHTML='%s';
%s
}
'''%(skeleton.replace("'","\\'"),js.strip())
open('src/app/d8/genome-view.js','w').write(out)
print('ok',len(out))

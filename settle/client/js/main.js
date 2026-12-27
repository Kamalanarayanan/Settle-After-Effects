
(function(){
'use strict';
const $=id=>document.getElementById(id), all=q=>Array.from(document.querySelectorAll(q));
const ae=!!window.__adobe_cep__, bridge=ae?new CSInterface():null;
SettleUI.theme(bridge);
const core=window.SettlePhysics, canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
let dirty=false, sim=null, ghost=null, playing=false, raf, frame=0, role='dynamic', selected=0, specs=[], comp, source, opts, busy=false, seed=1234, noticeTimer;
const roles={dynamic:'Move',static:'Fixed',kinematic:'Follow AE'};
const palette=['#ffac73','#b4a2ff','#a4e6cf','#ffce67'];
const val=id=>$(id).value, num=id=>Number(val(id)), checked=id=>$(id).checked;
function message(text,error=false){
  clearTimeout(noticeTimer);$('notice').hidden=!text;$('notice').textContent=text;
  $('notice').className=error?'error':'';
  if(!error)noticeTimer=setTimeout(()=>$('notice').hidden=true,4800);
}
function host(name,data){
  return new Promise((resolve,reject)=>{
    const arg=data===undefined?'':JSON.stringify(JSON.stringify(data)).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
    bridge.evalScript(name+'('+arg+')',raw=>{
      try{
        const result=JSON.parse(raw);
        if(!result.ok)return reject(Error(result.error));
        result.raw=raw;resolve(result);
      }catch(e){reject(Error('AE did not return data. Reopen Settle and check the active comp.'));}
    });
  });
}
async function task(fn){
  if(busy)return;
  busy=true;message('');
  $('panel').setAttribute('inert','');$('panel').style.pointerEvents='none';$('preview').disabled=true;
  try{await fn();}catch(e){message(e.message,true);}
  finally{busy=false;$('panel').removeAttribute('inert');$('panel').style.pointerEvents='';$('preview').disabled=false;}
}
function field(parent,id,title,min,max,step,value,slider=false){
  const label=document.createElement('label');
  label.textContent=title;
  const el=document.createElement('input');
  Object.assign(el,{id,min,max,step,value,type:slider?'range':'number'});
  if(slider){label.className='slider';const out=document.createElement('output');out.id=id+'Out';label.appendChild(out);}
  label.appendChild(el);$(parent).appendChild(label);
}
field('sliders','bounce','Bounce',0,1,.01,.34,true);
field('sliders','friction','Grip',0,1,.001,.32,true);
field('forces','gravity','Gravity · px/s²',0,4000,1,981,true);
field('forces','wind','Wind · px/s²',-1500,1500,10,0,true);
field('launch','velocityX','Throw X · px/s',-5000,5000,1,0);
field('launch','velocityY','Throw Y · px/s',-5000,5000,1,0);
field('launch','angularVelocity','Spin · °/s',-1080,1080,1,0);
field('pins','pinX','Pin X · px',-8000,8000,1,0);
field('pins','pinY','Pin Y · px',-8000,8000,1,-160);
field('fine','density','Density',.01,100,.01,1);
field('fine','gravityScale','Gravity multiplier',-5,5,.01,1);
field('fine','airDrag','Air drag',0,.25,.001,.01);
field('fine','naturalMotion','Natural motion',0,1,.01,.05);
field('sizes','sizeX','Width · %',1,500,1,100);
field('sizes','sizeY','Height · %',1,500,1,100);
field('sizes','shiftX','Offset X · px',-16000,16000,1,0);
field('sizes','shiftY','Offset Y · px',-16000,16000,1,0);
field('response','strength','Spring tension',1,100,1,30,true);
field('response','influence','Surface influence · %',0,100,1,65,true);
field('response','power','Strength',-5000,5000,1,0);
const numbers=all('#layers input[type=number],#layers input[type=range]').map(el=>el.id);
const defaults={sizeX:100,sizeY:100,shiftX:0,shiftY:0,pinY:-160,strength:30,influence:0,gravityScale:1,density:1};
let saved=[],materialState={},draftTimer,revision=0,drag=null;
try{saved=JSON.parse(localStorage.getItem('settle.5.presets')||'[]');}catch(e){}
const moving=()=>role==='dynamic';
const library=()=>moving()?PRESETS:SURFACES;
const current=()=>specs.find(s=>s.index===selected);
const surfaceEffect=()=>moving()?'solid':val('effect');
function targets(value){
  const select=$('target');
  select.textContent='';
  select.add(new Option(val('link')==='trigger'||surfaceEffect()==='portal'?'Choose a layer…':'World pin','0'));
  specs.filter(s=>s.index!==selected).forEach(s=>select.add(new Option(s.index+' · '+s.name,s.layerId||s.index)));
  select.value=String(value||0);
  if(select.selectedIndex<0){select.add(new Option('Missing layer · reconnect',value));select.value=String(value);}
}
function populate(key){
  const select=$('preset'),groups={};select.textContent='';
  function add(group,label,k){
    if(!groups[group]){
      const el=document.createElement('optgroup');el.label=group;select.appendChild(el);groups[group]=el;
    }
    groups[group].appendChild(new Option(label,k));
  }
  saved.forEach(p=>{if(p.mobile===moving())add('My presets',p.label,p.key);});
  Object.keys(library()).forEach(k=>add(library()[k].group,library()[k].label,k));
  select.value=key;
  if(select.selectedIndex<0){select.add(new Option('Custom settings','custom'));select.value='custom';}
}
function outputs(){
  const fx=surfaceEffect(),link=moving()?val('link'):'free',zone=/^(float|vertical|horizontal|sensor|portal)$/.test(fx);
  all('.slider input').forEach(el=>el.style.setProperty('--fill',(100*(+el.value-el.min)/(el.max-el.min))+'%'));
  all('.slider input').forEach(el=>$(el.id+'Out').textContent=el.max==='1'?Math.round(el.value*1000)/10+'%':el.value);
  $('shapeHint').textContent={box:'',circle:'Diameter follows the shorter side of the artwork.',mask:'Outer hull of the first closed mask. Indents are filled.'}[val('shape')];
  $('sizeY').parentElement.hidden=val('shape')==='circle';
  $('sizeX').parentElement.firstChild.nodeValue=val('shape')==='circle'?'Diameter · %':'Width · %';
  $('pins').hidden=!['rod','spring'].includes(link)||!!num('target');
  $('destination').hidden=link==='free' && fx!=='portal';
  $('strength').parentElement.hidden=link!=='spring';
  $('influence').parentElement.hidden=moving()||zone;
  $('sliders').hidden=zone;
  $('power').min=fx==='brake'||fx==='boost'||fx==='float'?0:-5000;
  $('power').max=fx==='brake'?100:5000;
  $('power').parentElement.hidden=fx==='solid'||fx==='sensor'||fx==='portal';
  $('power').parentElement.firstChild.nodeValue=({boost:'Minimum rebound · px/s',brake:'Braking · %',belt:'Belt speed · px/s',float:'Lift · % of gravity',horizontal:'Wind X · px/s²',vertical:'Wind Y · px/s²'})[fx]||'Strength';
  $('linkHelp').textContent=({portal:'Use a second portal or cue sensor as the exit. Keep it clear of solids.',float:'A pass-through tank. Use downward gravity and lift above 100% to float.',sensor:'Pass through to record a cue or release another layer.',belt:'Positive speed follows the surface to the right. Negative reverses it.',brake:'Slows a body on contact. 100% stops its velocity.',boost:'Kicks a body away from the surface on impact.',vertical:'Negative values lift objects in this region.',horizontal:'Negative values blow to the left.'})[fx]||
    (link==='trigger'?'Wait until another object touches the chosen layer. Release adds extra frames.':link!=='free'?'Tethers start at the original distance. Pin offsets use comp pixels.':moving()?'Free layers collide automatically. Use matching groups to isolate pairs.':'At 100% the surface sets bounce. At 0% the bouncier material wins.');
  $('forget').hidden=!val('preset').startsWith('user-');
  $('restore').disabled=val('preset')==='custom';
  $('edges').hidden=val('walls')!=='custom';
}
function setRole(r){
  role=r;
  all('[data-role]').forEach(b=>b.classList.toggle('on',b.dataset.role===r));
  $('kind').textContent=moving()?'Motion preset':'Surface preset';
  $('hint').textContent={dynamic:'Falls, spins and reacts to surfaces.',static:'Stays in place. Choose a surface or zone.',kinematic:'Follows AE keys and interacts with moving layers.'}[r];
  $('motion').hidden=$('advanced').hidden=$('connect').hidden=!moving();
  $('surface').hidden=moving();
}
function assignValues(s,presetOnly){
  numbers.forEach(id=>{
    if(presetOnly && ['sizeX','sizeY','shiftX','shiftY','delay','stagger'].includes(id))return;
    $(id).value=s[id]==null?(defaults[id]||0):s[id];
  });
  $('effect').value=s.effect||'solid';$('link').value=moving()?(s.link||'free'):'free';
  $('fixedRotation').checked=!!s.fixedRotation;
  if(!presetOnly){$('shape').value=s.shape||'box';$('channel').value=s.channel||0;seed=s.seed||1234;}
  targets(presetOnly?0:s.target);outputs();
}
function material(k){
  const own=saved.find(p=>p.key===k);
  const p=own?own.settings:library()[k];if(!p)return;
  $('preset').value=k;
  materialState=Object.assign({influence:moving()?0:65},p,{preset:own?own.label:p.label,presetKey:k});
  assignValues(materialState,!own);
}
function load(s){
  setRole(s.bodyType);
  const k=s.presetKey||String(s.preset).toLowerCase();
  populate(k);materialState=Object.assign({},s);assignValues(s,false);
}
function config(){
  const p=materialState;
  const s={bodyType:role,preset:p.preset||p.label||'Custom',presetKey:p.presetKey||val('preset'),color:p.color||'#9bc4ee',shape:val('shape'),link:moving()?val('link'):'free',fixedRotation:checked('fixedRotation'),seed,keepSeed:true,
    channel:num('channel'),effect:surfaceEffect(),target:$('destination').hidden?0:num('target'),
    turbulence:p.turbulence||0,wobble:p.wobble||0,liftVariation:p.liftVariation||0};
  if(ae && comp)s.selectionKey=comp.selectionKey;
  numbers.forEach(id=>s[id]=Math.max(+$(id).min,Math.min(+$(id).max,num(id))));
  return s;
}
function persist(next){
  try{localStorage.setItem('settle.5.presets',JSON.stringify(next));saved=next;return true;}
  catch(e){message('Local preset storage is unavailable. Layer settings still save in AE.',true);return false;}
}
$('savePreset').onclick=()=>{$('saveForm').hidden=!$('saveForm').hidden;if(!$('saveForm').hidden)$('title').focus();};
$('confirmSave').onclick=()=>{
  const label=val('title').trim();
  if(!label||/\[\/?SETTLE_BODY\]/i.test(label))return message('Enter a short preset name with no Settle tags.',true);
  if(saved.some(p=>p.mobile===moving()&&p.label.toLowerCase()===label.toLowerCase()))return message('Choose a unique name.',true);
  const key='user-'+Date.now(),settings=config();
  delete settings.selectionKey;settings.target=0;
  if(persist(saved.concat([{key,label,mobile:moving(),settings}]))){
    $('saveForm').hidden=true;$('title').value='';populate(key);
    materialState=Object.assign({},settings,{presetKey:key,preset:label});edit();message('Saved locally. Reconnect targets when reusing it.');
  }
};
$('forget').onclick=()=>{
  if(persist(saved.filter(p=>p.key!==val('preset')))){populate('custom');outputs();}
};
$('restore').onclick=()=>{material(val('preset'));edit();};
$('fit').onclick=()=>{['sizeX','sizeY','shiftX','shiftY'].forEach(k=>$(k).value=defaults[k]);edit();};
$('effect').onchange=()=>{$('power').value=({brake:85,belt:260,boost:750,float:180,vertical:-1650,horizontal:1200})[val('effect')]||0;targets(0);};
function example(kind){
  function body(i,k,x,y,w,h,extra={}){
    const p=PRESETS[k];
    return Object.assign({},p,{index:i+1,name:p.label,x,y,width:w,height:h,angle:0,preset:p.label,color:palette[i],seed:1337+i,bodyType:'dynamic',offsetX:0,offsetY:0},extra);
  }
  function surface(i,k,x,y,w,h,extra={}){
    const p=SURFACES[k];
    return body(i,'wood',x,y,w,h,Object.assign({},p,{name:p.label,preset:p.label,bodyType:'static',influence:80,shape:'box'},extra));
  }
  if(kind===3)return [body(0,'rubber',240,80,96,96,{name:'Ball A'}),body(1,'rubber',720,80,96,96,{name:'Ball B'}),
    surface(2,'crash mat',240,452,400,54),surface(3,'trampoline',720,452,400,54)];
  if(kind===4)return [body(0,'rubber',210,68,90,90),surface(1,'cue sensor',210,340,230,48),
    body(2,'wood',685,80,140,95,{name:'Release',link:'trigger',target:2})];
  if(kind===5)return [body(0,'cork',330,120,120,100),body(1,'wood',650,65,120,100,{angle:20}),
    surface(2,'water tank',480,395,920,270)];
  if(kind===6)return [body(0,'rubber',240,80,94,94),surface(1,'cue sensor',240,380,240,42,{name:'Entry',target:3,effect:'portal'}),
    surface(2,'cue sensor',730,115,240,42,{name:'Exit'})];
  if(kind===7)return [surface(0,'hardwood',480,54,62,62,{shape:'circle',name:'Pin'}),
    body(1,'wood',260,196,90,90,{name:'A',link:'rod',target:1}),
    body(2,'plastic',140,295,90,90,{name:'B',link:'spring',target:2,strength:48})];
  if(kind===1)return ['rubber','wood','metal','foam'].map((k,i)=>body(i,k,150+i*220,95,108,108,{shape:'circle',gravityScale:1}));
  if(kind===2)return [body(0,'wood',205,184,110,110,{shape:'circle',link:'rod',pinX:275,pinY:-134}),body(1,'plastic',555,358,102,102),body(2,'ice',670,442,420,36,{bodyType:'static',name:'Shelf'})];
  return [0,1,2,3].map(i=>body(i,'plastic',183+198*i,[115,142,109,136][i],155,161,{angle:[-11,7,-5,12][i],name:'DROP'[i],delay:i*3,bounce:.62}));
}
function rows(){
  const scroll=$('list').scrollTop;
  $('list').textContent='';$('count').textContent=specs.length;
  specs.forEach(s=>{
    const b=document.createElement('button'),dot=document.createElement('i'),name=document.createElement('strong'),note=document.createElement('span');
    b.title=s.name+' · '+roles[s.bodyType]+' · '+s.preset;b.className=s.index===selected?'on':'';dot.style.background=s.color;name.textContent=s.name;
    const columns=document.createElement('span'),track=document.createElement('span'),num=document.createElement('em'),preset=document.createElement('span');
    columns.className='columns';track.className='track';num.textContent=s.index;
    note.textContent=roles[s.bodyType];preset.textContent=s.preset;
    name.prepend(dot,num);columns.append(name,note,preset);b.append(columns,track);
    b.setAttribute('aria-pressed',String(s.index===selected));
    b.onclick=e=>task(async()=>{
      if(sim&&!sim.layout&&track.contains(e.target)&&!$('bounds').open){
        const rect=track.getBoundingClientRect();
        pause();seek(e.target.dataset.hit?Number(e.target.dataset.hit):Math.round(sim.frameCount*(e.clientX-rect.left-5)/Math.max(1,rect.width-10)));
      }
      if(sim&&$('bounds').open){pause();seek(0);}
      if(ae && dirty)return message('Update the current layer or use Refresh to discard changes.',true);
      if(ae)await host('settleSelect',{id:comp.id,index:s.index,name:s.name});
      if(ae){comp=await host('settleComp');$('remove').disabled=$('apply').disabled=false;}
      dirty=false;$('apply').textContent='Update '+s.name;selected=s.index;load(s);$('selection').textContent=s.name;rows();draw();if(ae&&!sim)await layout(true);
    });
    $('list').appendChild(b);
  });
  $('list').scrollTop=scroll;
  SettleUI.timeline(sim,specs);
}
async function refresh(){
  if(!ae){
    $('gravity').value=981;$('wind').value=0;$('direction').selectedIndex=0;$('walls').selectedIndex=0;$('substeps').value=4;
    specs=example($('example').selectedIndex);selected=1;load(specs[0]);$('selection').textContent=specs[0].name;
    rows();ghost=null;run();seek(12);return;
  }
  dirty=false;rawLayout=null;revision++;clearTimeout(draftTimer);$('apply').textContent='Apply to AE selection';
  comp=await host('settleComp');$('comp').textContent=comp.name+' · '+comp.frameRate+' fps';
  specs=(await host('settleBodyList')).rows.map(s=>Object.assign({},s.config,{index:s.index,name:s.name,layerId:s.layerId}));
  selected=comp.selectedIndex;
  $('selection').textContent=comp.selectedName||(current()&&current().name)||(comp.selectedCount?comp.selectedCount+' selected':'No selection');
  $('remove').disabled=$('apply').disabled=!comp.selectedCount;
  if(!comp.selectedCount)$('apply').textContent='Select a layer in After Effects';
  const s=current();if(s){load(s);$('apply').textContent='Update '+s.name;}
  else load(Object.assign({},PRESETS.plastic,{preset:'Plastic',bodyType:'dynamic'}));
  rows();
  if(!sim && specs.length)await layout(true);
}
function options(){
  const dir=[[0,1],[0,-1],[-1,0],[1,0]][$('direction').selectedIndex];
  return {gravity:num('gravity'),gravityX:dir[0],gravityY:dir[1],wind:num('wind'),walls:val('walls')==='custom'?(all('#edges input:checked').map(el=>el.value).join('')||'none'):val('walls'),durationMode:val('durationMode'),substeps:num('substeps')};
}
function invalidate(){
  $('result').textContent='';
  revision++;clearTimeout(draftTimer);pause();sim=null;source=null;contactList();$('info').textContent='';$('seek').max=0;SettleUI.move(null,0);draw();estimate();
}
function run(scene){
  pause();$('result').textContent='';
  sim=core.simulate(scene||Object.assign({width:960,height:540,duration:4,fps:30,sleeping:false,bodies:specs},options()));
  sim.layout=!!(scene&&scene.layout);contactList();
  if(ghost && (ghost.compId!==sim.compId||ghost.width!==sim.width||ghost.height!==sim.height||ghost.fps!==sim.fps||ghost.start!==sim.start))ghost=null;
  $('seek').max=sim.frameCount;seek(0);estimate();
  const hits=sim.bodies.reduce((n,b)=>n+b.hits.length,0);
  $('info').textContent=sim.layout?(dirty?'Unsaved changes · Update the layer to preview':'Select a shape or scene row to edit it.'):ae?[sim.width+' × '+sim.height,(sim.frameCount+1)+' frames',hits+' layer hits'].join('  ·  '):
    ['Change Bounce on D. How high does it rebound compared with P?','Same height, different materials. Which rebounds highest?','Switch the pendulum to Spring. How does the arc change?','Two identical balls. Compare the crash mat with the trampoline.','The ball trips the sensor and releases the block.','Compare the immersion of both blocks. Adjust lift on the tank.','The entry moves the ball to the exit with its current velocity.','A swings from a fixed pin. B hangs from A on a spring.'][$('example').selectedIndex];
}
function preview(){
  if(ae && dirty)return message('Use Update or Apply first. Refresh discards your edits.',true);
  task(async()=>{
    invalidate();opts=options();
    if(ae){const r=await host('settlePhysicsScene',opts);source=r.raw;rawLayout=r.scene;run(r.scene);}else run();
    play();
  });
}
function contactList(){
  SettleUI.timeline(sim,specs);
  $('contactCount').textContent=sim&&!sim.layout?sim.contacts.length:'';
  const out=$('contacts');out.textContent='';
  if(!sim)return;
  if(sim.layout){out.textContent='Setup view · Preview to test contacts';return;}
  const title=i=>i<0?'Comp edge':sim.bodies[i].name;
  if(!sim.contacts.length)out.textContent='No contacts. Check the paths, release frames and collision groups.';
  sim.contacts.forEach(c=>{
    const b=document.createElement('button');
    b.textContent=title(c.a)+' ↔ '+title(c.b)+' · '+c.frame+' f';
    b.dataset.frame=c.frame;b.onclick=()=>{toggleViewer(false);pause();seek(c.frame);};out.appendChild(b);
  });
}
let rawLayout=null;
async function layout(force=false){
  if(!ae || !comp)return;
  const rev=++revision;
  try{
    const draft=dirty?config():undefined;
    if(force || !rawLayout || (draft && !rawLayout.bodies.some(b=>b.index===selected&&(draft.shape!=='mask'||b.mask)))){
      const r=await host('settlePhysicsScene',Object.assign(options(),{layout:true,draft}));
      if(rev!==revision)return;
      rawLayout=r.scene;
    }
    const bodies=rawLayout.bodies.map(b=>draft&&b.index===selected?Object.assign({},b,draft):b);
    if(rev!==revision)return;
    source=null;opts=options();run(Object.assign({},rawLayout,opts,{layout:true,duration:1/rawLayout.fps,bodies}));
  }catch(e){if(rev===revision){invalidate();if(specs.length||dirty)message(e.message,true);}}
}
function edit(){
  outputs();
  if(ae){
    if(!comp||!comp.selectedCount){message('Select an AE layer or click a scene row first.',true);return;}
    dirty=true;$('apply').textContent=current()?'Update '+current().name:'Apply to AE selection';
    source=null;pause();estimate();clearTimeout(draftTimer);
    revision++;
    if(!drag)draftTimer=setTimeout(()=>layout(comp&&comp.selectedCount!==1),100);
    return;
  }
  const s=current();if(!s)return;
  const f=frame;
  Object.assign(s,config(),{color:s.color});rows();
  if(drag)return;
  try{run();seek(f);message('');}catch(e){invalidate();message(e.message,true);}
}
function pointer(e){
  const r=canvas.getBoundingClientRect(),k=Math.min((r.width-12)/sim.width,(r.height-12)/sim.height);
  return {x:(e.clientX-r.left-r.width/2)/k+sim.width/2,y:(e.clientY-r.top-r.height/2)/k+sim.height/2,k};
}
function local(pt,b){
  const p=b.positions[frame],a=b.angles[frame]*Math.PI/180;
  return Matter.Vector.rotate({x:pt.x-p[0],y:pt.y-p[1]},-a);
}
function extents(b){
  if(b.shape==='circle'){const r=Math.min(b.width,b.height)/2;return [r,r];}
  if(b.vertices)return [Math.max(...b.vertices.map(v=>Math.abs(v.x))),Math.max(...b.vertices.map(v=>Math.abs(v.y)))];
  return [b.width/2,b.height/2];
}
canvas.onpointerdown=e=>{
  if(!sim||busy)return;
  const pt=pointer(e);pause();
  const focus=sim.bodies.find(b=>b.index===selected);
  if(focus&&!$('bounds').open){
    const at=local(pt,focus),[x,y]=extents(focus);
    if(Math.hypot(at.x-x,at.y-y)<8/pt.k){$('bounds').open=true;return;}
  }
  if(focus&&$('bounds').open){
    const at=local(pt,focus),[x,y]=extents(focus);
    const corner=Math.hypot(at.x-x,at.y-y)<13/pt.k;
    if(corner || (Math.abs(at.x)<=x&&Math.abs(at.y)<=y)){
      drag={at,b:focus,corner,x,y,settings:config()};canvas.setPointerCapture(e.pointerId);return;
    }
  }
  const b=sim.bodies.find(b=>{
    const q=local(pt,b),[x,y]=extents(b);
    return Math.abs(q.x)<=x&&Math.abs(q.y)<=y;
  });
  if(b){const el=$('list').children[specs.findIndex(s=>s.index===b.index)];if(el)el.click();}
};
canvas.onpointermove=e=>{
  if(!drag||!sim)return;
  const {at,b,corner,x,y,settings:s}=drag,q=local(pointer(e),b);
  function set(id,value){$(id).value=Math.round(Math.max(+$(id).min,Math.min(+$(id).max,value)));}
  if(corner){
    set('sizeX',s.sizeX*(1+(q.x-at.x)/x));
    if(b.shape!=='circle')set('sizeY',s.sizeY*(1+(q.y-at.y)/y));
  }else{
    set('shiftX',s.shiftX+q.x-at.x);set('shiftY',s.shiftY+q.y-at.y);
  }
  draw();
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{if(drag){drag=null;edit();}};
$('bounds').ontoggle=()=>{if($('bounds').open)toggleViewer(false);pause();if(sim)seek(0);else if(ae&&$('bounds').open)layout(true);};
function draw(){
  $('empty').hidden=!!sim;$('ghost').textContent=ghost?'Clear take':'Keep take';
  $('ghost').classList.toggle('on',!!ghost);
  const dpr=window.devicePixelRatio||1,w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<=12 || h<=12)return;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  if(!sim)return;
  const k=Math.min((w-12)/sim.width,(h-12)/sim.height);
  ctx.translate((w-sim.width*k)/2,(h-sim.height*k)/2);ctx.scale(k,k);
  ctx.fillStyle='#131419';ctx.fillRect(0,0,sim.width,sim.height);
  ctx.save();ctx.beginPath();ctx.rect(0,0,sim.width,sim.height);ctx.clip();
  ctx.fillStyle='#282a30';
  for(let x=10;x<sim.width*k;x+=18)for(let y=10;y<sim.height*k;y+=18)ctx.fillRect(x/k,y/k,1.5/k,1.5/k);
  function paint(b,f,outline){
    const p=b.positions[f],x=b.width/2,y=b.height/2;
    ctx.save();
    if(!outline && checked('trails') && b.bodyType!=='static'){
      ctx.fillStyle=b.color;
      for(let i=0;i<=sim.frameCount;i+=Math.max(2,Math.round(sim.fps/12))){
        ctx.globalAlpha=i < f ? .64 : .29;
        ctx.beginPath();ctx.arc(b.positions[i][0],b.positions[i][1],1.65/k,0,Math.PI*2);ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    const target=b.targetSlot==null?null:sim.bodies[b.targetSlot],end=target&&target.positions[f];
    if(end&&!outline){
      ctx.strokeStyle=b.link==='trigger'?'#ffb86b':'#f8f5e8';ctx.lineWidth=1.5/k;
      ctx.setLineDash(b.link==='rod'?[]:b.link==='spring'?[4/k,2/k]:[9/k,5/k]);
      ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(end[0],end[1]);ctx.stroke();ctx.setLineDash([]);
    }
    if(b.pin){
      ctx.strokeStyle='#ccc';ctx.lineWidth=1.6/k;ctx.beginPath();ctx.moveTo(b.pin.x,b.pin.y);ctx.lineTo(p[0],p[1]);ctx.stroke();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(b.pin.x,b.pin.y,4/k,0,Math.PI*2);ctx.fill();
    }
    ctx.translate(p[0],p[1]);ctx.rotate(b.angles[f]*Math.PI/180);ctx.beginPath();
    if(b.vertices)b.vertices.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));
    else if(b.shape==='circle')ctx.arc(0,0,Math.min(x,y),0,2*Math.PI);
    else if(!ae && ctx.roundRect)ctx.roundRect(-x,-y,2*x,2*y,13);
    else ctx.rect(-x,-y,2*x,2*y);
    ctx.closePath();
    if(outline){ctx.strokeStyle='#e9e9ec';ctx.setLineDash([4/k,4/k]);ctx.lineWidth=1.5/k;ctx.stroke();}
    else{
      ctx.fillStyle=b.color;
      if(b.sensor){ctx.globalAlpha=.23;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=b.color;ctx.lineWidth=1.5/k;ctx.setLineDash([6/k,4/k]);ctx.stroke();ctx.setLineDash([]);}
      else ctx.fill();
      if(b.index===selected || b.hits.includes(f)){ctx.strokeStyle=b.hits.includes(f)?'#fff':'#65b9ff';ctx.lineWidth=1.5/k;ctx.stroke();}
      if(!b.vertices){
        const size=b.name.length===1?Math.min(x,y)*1.55:Math.min(18/k,y*.83,2*x/(b.name.length*.62));
        if(size*k>7){ctx.font='800 '+size+'px Arial';ctx.fillStyle=b.sensor?'#eee':'#19191c';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(b.name,0,size*.055,x*1.86);}
      }
    }
    if(!outline && b.index===selected && !$('bounds').open){
      const sz=extents(b);
      ctx.strokeStyle='#55adff';ctx.fillStyle='#112335';ctx.lineWidth=1/k;
      ctx.strokeRect(-sz[0],-sz[1],sz[0]*2,sz[1]*2);
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
        if(dx||dy){ctx.fillRect(dx*sz[0]-2/k,dy*sz[1]-2/k,4/k,4/k);ctx.strokeRect(dx*sz[0]-2/k,dy*sz[1]-2/k,4/k,4/k);}
      }
    }
    if(!outline && b.index===selected && $('bounds').open){
      let [x,y]=extents(b);
      if(drag){
        const old=drag.settings;
        ctx.translate(num('shiftX')-old.shiftX,num('shiftY')-old.shiftY);
        x*=num('sizeX')/old.sizeX;y*=b.shape==='circle'?num('sizeX')/old.sizeX:num('sizeY')/old.sizeY;
      }
      ctx.strokeStyle='#53aaff';ctx.lineWidth=2/k;ctx.setLineDash([5/k,3/k]);ctx.strokeRect(-x,-y,x*2,y*2);
      ctx.fillStyle='#53aaff';ctx.fillRect(x-5/k,y-5/k,10/k,10/k);
    }
    ctx.restore();
  }
  sim.bodies.slice().reverse().forEach(b=>paint(b,frame,false));
  if(ghost)ghost.bodies.forEach(b=>paint(b,Math.min(frame,ghost.frameCount),true));
  ctx.restore();
  const walls=options().walls;
  ctx.fillStyle='#9a9da5';
  if(walls==='all'||walls==='floor'||walls.includes('B'))ctx.fillRect(0,sim.height,sim.width,2/k);
  if(walls==='all'||walls.includes('T'))ctx.fillRect(0,0,sim.width,2/k);
  if(walls==='all'||walls.includes('L'))ctx.fillRect(0,0,2/k,sim.height);
  if(walls==='all'||walls.includes('R'))ctx.fillRect(sim.width,0,2/k,sim.height);
}
function seek(f){
  if(!sim)return;
  frame=Math.min(sim.frameCount,Math.max(0,f));
  all('#contacts button').forEach(b=>b.classList.toggle('current',+b.dataset.frame===frame));$('seek').value=frame;SettleUI.move(sim,frame);draw();
}
function pause(){playing=false;cancelAnimationFrame(raf);SettleUI.icon('play');}
function play(){
  if(!sim)return;
  pause();playing=true;SettleUI.icon('play','pause');
  const start=performance.now(),first=frame===sim.frameCount?0:frame,rate=num('speed');
  function tick(now){
    if(!playing)return;
    const f=(first+Math.floor(Math.max(0,now-start)*sim.fps*rate/1000))%(sim.frameCount+1);
    if(f!==frame)seek(f);
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
}
function estimate(){
  $('write').disabled=!ae||!sim||sim.layout||dirty||!source;
  $('warning').className=checked('copy')?'':'error';
  $('warning').textContent=!ae?'Open Settle in After Effects to bake this kind of motion.':checked('copy')?'The original comp keeps its transform keys.':'Replaces Position and Rotation keys in the simulated range of the active comp. Undo once to revert.';
  const n=sim && !sim.layout && core.tracks(sim,num('tolerance')).reduce((sum,t)=>sum+t.frames.length*2,0);
  $('estimate').textContent=sim&&!sim.layout?n+' transform keys · '+(sim.frameCount+1)+' frames':'Run Preview to calculate keys.';
}
$('write').onclick=()=>task(async()=>{
  if(!sim||!ae||sim.layout||dirty||!source)return;
  const result=await host('settleBake',{source,openCopy:true,options:opts,start:sim.start,frameDuration:sim.frameDuration,bodies:core.tracks(sim,num('tolerance')),copy:checked('copy'),markers:checked('markers'),motionBlur:checked('blur')});
  const copied=checked('copy');invalidate();if(copied)await refresh();$('result').textContent=result.name+' · '+result.keys+' keys and '+result.marked+' markers. '+(checked('copy')?'Copy opened. Press Space to play.':'Select the layers and press U.');
});
$('apply').onclick=()=>task(async()=>{
  const r=await host('settleApplyBody',config());
  invalidate();await refresh();
  message('Applied to '+r.count+(r.skipped.length?' · Skipped '+r.skipped.join(', '):''),r.skipped.length>0);
});
$('remove').onclick=()=>task(async()=>{
  const r=await host('settleRemoveBody',{selectionKey:comp.selectionKey});invalidate();await refresh();message('Removed '+r.count+' roles. Existing keys are unchanged.');
});
all('#example option').forEach(o=>$('lab').add(new Option(o.text,o.text)));
$('lesson').onclick=()=>task(async()=>{
  const k=$('lab').selectedIndex;
  if(!k)await host('settleLesson',example(0));
  else await host('settleLab',{name:val('lab'),bodies:example(k)});
  $('guide').hidden=true;invalidate();await refresh();message('Exercise ready. Press Preview.');
});
$('help').onclick=()=>{$('guide').hidden=!$('guide').hidden;$('help').setAttribute('aria-expanded',String(!$('guide').hidden));};
$('refresh').onclick=()=>task(async()=>{invalidate();await refresh();});
$('example').onchange=()=>task(refresh);
function toggleViewer(collapsed){
  $('viewer').classList.toggle('compact',collapsed);
  $('mode').setAttribute('aria-expanded',String(!collapsed));
  if(collapsed)pause();else draw();
}
$('mode').onclick=()=>toggleViewer(!$('viewer').classList.contains('compact'));
$('preview').onclick=()=>{toggleViewer(false);preview();};
$('play').onclick=()=>playing?pause():sim&&!sim.layout?play():preview();
$('first').onclick=()=>{pause();seek(0);};
$('last').onclick=()=>{pause();if(sim)seek(sim.frameCount);};
$('prev').onclick=()=>{pause();seek(frame-1);};
$('next').onclick=()=>{pause();seek(frame+1);};
$('seek').oninput=()=>{pause();seek(num('seek'));};
$('speed').onchange=()=>{if(playing)play();};
$('trails').onchange=draw;
$('hit').onclick=()=>{
  toggleViewer(false);
  if(!sim)return message('Preview the scene first.');
  const hits=sim.bodies.reduce((a,b)=>a.concat(b.hits),[]).sort((a,b)=>a-b);
  if(!hits.length)return message('No strong contact in this take.');
  pause();seek(hits.find(h=>h>frame)||hits[0]);
};
$('ghost').onclick=()=>{
  if((!sim||sim.layout)&&!ghost)return message('Preview the scene first.');
  ghost=ghost?null:sim;draw();if(ghost)message('Change a setting and preview. The dashed outline shows the saved take.');
};
all('nav button').forEach((b,i)=>b.onclick=()=>{
  all('nav button').forEach((el,j)=>el.classList.toggle('on',i===j));
  all('article').forEach((el,j)=>el.hidden=i!==j);
  $('actionBar').hidden=!ae||i!==0;
  $('panel').scrollTop=0;
});
all('[data-role]').forEach(b=>b.onclick=()=>{if(role===b.dataset.role)return;
  const changeBank=moving()!==(b.dataset.role==='dynamic');
  setRole(b.dataset.role);
  if(changeBank){const k=moving()?'plastic':'studio floor';populate(k);material(k);}
  edit();});
$('preset').onchange=()=>{material(val('preset'));edit();};
$('seed').onclick=()=>{seed=1+Math.floor(Math.random()*999998);edit();message('Variation '+seed+' · Increase Natural motion to see more drift.');};
all('#layers input:not(#title),#layers select:not(#preset)').forEach(el=>el.addEventListener(el.type==='range'?'input':'change',edit));
function world(){
  outputs();
  if(ae){invalidate();if(specs.length||dirty)layout(true);}
  else if(specs.length){const f=frame;try{run();seek(f);}catch(e){invalidate();message(e.message,true);}}
}
all('#world input,#world select').forEach(el=>el.addEventListener(el.type==='range'?'input':'change',world));
$('reset').onclick=()=>{
  $('gravity').value=981;$('wind').value=0;$('direction').selectedIndex=0;$('walls').selectedIndex=0;$('substeps').value=4;$('durationMode').selectedIndex=0;world();
};
$('copy').onchange=$('tolerance').onchange=estimate;
if(window.ResizeObserver)new ResizeObserver(()=>draw()).observe(canvas);
window.addEventListener('resize',()=>{draw();SettleUI.timeline(sim,specs);});
SettleUI.controls();SettleUI.timeline(null,specs);
$('actionBar').hidden=!ae;
$('example').hidden=ae;
$('comp').hidden=!ae;
if(!ae){
  $('mode').textContent='Practice';$('refresh').title='Reset scene';$('refresh').setAttribute('aria-label','Reset scene');
  ['labPicker','apply','remove','staggerLabel'].forEach(id=>$(id).hidden=true);
  $('shape').options[2].disabled=true;$('durationMode').disabled=true;
  document.querySelector('[data-role=kinematic]').disabled=true;
}
if(ae){
  let checking=false;
  async function sync(){
    if(busy||dirty||checking||document.hidden||drag)return;
    checking=true;
    try{
      const state=await host('settleSelection');
      if(!busy&&!dirty && state.key && (!comp||state.key!==comp.selectionKey)){
        await task(async()=>{invalidate();await refresh();});
      }
    }catch(ignore){}finally{checking=false;}
  }
  window.addEventListener('focus',sync);setInterval(sync,950);
}
populate('plastic');material('plastic');setRole('dynamic');estimate();task(refresh);
})();

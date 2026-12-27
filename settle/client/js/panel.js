// The host owns the theme. Browser practice follows the system appearance.
var SettleUI=(function(){
  'use strict';
  const $=id=>document.getElementById(id),root=document.documentElement;
  const icons={
    play:'M5 3L15 9 5 15Z',pause:'M4 3H8V15H4ZM10 3H14V15H10Z',
    first:'M2 3H4V15H2ZM15 3L5 9 15 15Z',last:'M16 3H14V15H16ZM3 3L13 9 3 15Z',
    prev:'M3 3H5V15H3ZM14 3L6 9 14 15Z',next:'M15 3H13V15H15ZM4 3L12 9 4 15Z',
    refresh:'M15 7A6.3 6.3 0 1 0 14.9 11M15 2V7H10',
    fold:'M4 7L9 12 14 7',compIcon:'M1.5 3.5H16.5V14.5H1.5ZM4 4V14M14 4V14M5 12L8 8 10 10 12 7 14 11'
  };
  function icon(id,shape=id){
    const line=['fold','refresh','compIcon'].includes(shape);
    $(id).innerHTML='<svg aria-hidden="true" width="15" height="15" viewBox="0 0 18 18"><path d="'+icons[shape]+'" '+(line?'stroke="currentColor" stroke-width="1.5" fill="none"':'fill="currentColor"')+'/></svg>';
  }
  Object.keys(icons).filter(id=>id!=='pause').forEach(id=>icon(id));
  function theme(bridge){

    function update(){
      let skin;
      try{skin=bridge&&bridge.getHostEnvironment().appSkinInfo;}catch(e){}
      const sample=skin&&(skin.panelBackgroundColorSRGB||skin.panelBackgroundColor);
      const tone=sample&&sample.color;
      const choice=$('appearance').value;
      const value=choice==='auto'?(tone?Math.round((tone.red+tone.green+tone.blue)/3):34):Number(choice);
      const light=value>140;
      function neutral(delta){const n=Math.max(0,Math.min(255,value+delta));return 'rgb('+n+','+n+','+n+')';}
      const colors={
        bg:neutral(0),well:neutral(light?16:-14),head:neutral(light?-8:6),edge:neutral(light?-60:-26),
        line:neutral(light?-35:23),outline:neutral(light?-76:50),text:light?'#1d1d1d':'#e1e1e1',
        muted:light?'#494949':value>60?'#dedede':'#b8b8b8',blue:light?'#005cb9':'#56aaff',
        chosen:neutral(light?-44:46),hover:neutral(light?-24:27),alert:light?'#982300':'#ffb493'
      };
      Object.keys(colors).forEach(k=>root.style.setProperty('--'+k,colors[k]));
      root.style.colorScheme=light?'light':'dark';
      if(skin&&skin.baseFontFamily)root.style.setProperty('--font','"'+skin.baseFontFamily.replace(/[";]/g,'')+'","Adobe Clean",-apple-system,"Segoe UI",sans-serif');
      if(skin&&skin.baseFontSize)root.style.setProperty('--size',Math.max(12,Math.min(13,Number(skin.baseFontSize)))+'px');
    }
    try{$('appearance').value=localStorage.getItem('settle.theme.'+(bridge?'ae':'practice'))||'auto';}catch(ignore){}
    $('appearance').onchange=()=>{update();try{localStorage.setItem('settle.theme.'+(bridge?'ae':'practice'),$('appearance').value);}catch(ignore){}};
    update();
    if(bridge && window.__adobe_cep__.addEventListener)bridge.addEventListener(CSInterface.THEME_COLOR_CHANGED_EVENT,update);

  }
  function time(f,fps){
    const rate=Math.round(fps)||1,seconds=Math.floor(f/rate),pad=n=>String(n).padStart(2,'0');
    return Math.floor(seconds/3600)+':'+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60)+':'+pad(f%rate);
  }
  function move(sim,f){
    root.style.setProperty('--progress',sim&&sim.frameCount?f/sim.frameCount:0);
    $('time').textContent=time(f,sim?sim.fps:30);
    $('frameLabel').textContent=sim&&!sim.layout?f+' / '+sim.frameCount+' f':'';
  }
  function timeline(sim,specs){
    const marks=$('marks');marks.textContent='';
    const valid=sim&&!sim.layout&&sim.frameCount>0;
    $('rate').textContent=sim?Number(sim.fps.toFixed(3))+' fps':'';
    $('seek').disabled=!valid;
    ['first','prev','next','last','hit'].forEach(id=>$(id).disabled=!valid);
    if(!valid)move(null,0);
    if(valid){
      const slots=Math.max(2,Math.floor($('ticks').clientWidth/48));
      const scale=sim.frameCount/slots,unit=Math.pow(10,Math.floor(Math.log10(scale)));
      const step=Math.max(1,Math.ceil([1,2,5,10].find(k=>unit*k>=scale)*unit));
      for(let f=0;f<=sim.frameCount;f+=Math.max(1,Math.floor(step/5))){
        const tick=document.createElement('i');tick.style.left=(100*f/sim.frameCount)+'%';marks.appendChild(tick);
        if(f%step===0 && f<sim.frameCount*.94){
          const label=document.createElement('span');label.style.left=tick.style.left;label.textContent=f+'f';marks.appendChild(label);
        }
      }
    }
    Array.from($('list').children).forEach((el,i)=>{
      const s=specs[i],track=el.querySelector('.track');
      track.textContent='';
      if(!s)return;
      const bar=document.createElement('span');bar.className='strip';bar.style.setProperty('--label',s.color||'#ada6d6');track.appendChild(bar);
      if(!valid)return;
      const body=sim.bodies.find(b=>b.index===s.index);
      if(!body)return;
      if(s.delay && s.bodyType==='dynamic'){
        const hold=document.createElement('i');hold.style.width=Math.min(100,100*s.delay/sim.frameCount)+'%';bar.appendChild(hold);
      }
      body.hits.forEach(f=>{
        const marker=document.createElement('b');marker.className='diamond';marker.style.left=100*f/sim.frameCount+'%';
        marker.dataset.hit=f;marker.title='Impact · '+f+' f';bar.appendChild(marker);
      });
    });
  }
  function controls(){
    document.querySelectorAll('input[type=checkbox]').forEach(el=>el.parentElement.classList.add('check'));
    $('notice').onclick=()=>$('notice').hidden=true;
    $('fold').onclick=()=>{
      const hidden=$('list').hidden=!$('list').hidden;
      $('fold').setAttribute('aria-expanded',String(!hidden));
      $('fold').setAttribute('aria-label',(hidden?'Expand':'Collapse')+' scene layers');
    };
    $('dismiss').onclick=()=>$('help').click();
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('guide').hidden)$('dismiss').click();});
    document.querySelectorAll('input[type=number],.slider output').forEach(field=>{
      const range=field.tagName==='OUTPUT',el=range?field.nextElementSibling:field;
      const scale=range&&el.max==='1'?100:1;
      field.title='Drag to adjust or click to type. Shift for larger steps.';
      let start=null;
      if(range){
        field.tabIndex=0;
        field.setAttribute('role','button');
        field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();field.click();}};
        field.onclick=e=>{
          e.preventDefault();
          if(field.hidden)return;
          const box=document.createElement('input');
          box.type='number';box.step='any';box.value=Number((+el.value*scale).toFixed(5));
          box.setAttribute('aria-label',field.parentNode.firstChild.textContent);
          box.className='entry';field.hidden=true;field.insertAdjacentElement('beforebegin',box);box.focus();box.select();
          let cancel=false;
          box.onkeydown=ev=>{if(ev.key==='Escape'||ev.key==='Enter'){ev.preventDefault();cancel=ev.key==='Escape';box.blur();}};
          box.onblur=()=>{
            if(!cancel&&box.value!=='')el.value=+box.value/scale;
            box.remove();field.hidden=false;el.dispatchEvent(new Event('input'));
          };
        };
      }
      field.addEventListener('pointerdown',e=>{
        if(e.button!==0 || (!range&&document.activeElement===el))return;
        start={x:e.clientX,value:+el.value,drag:false};field.setPointerCapture(e.pointerId);e.preventDefault();
      });
      field.addEventListener('pointermove',e=>{
        if(!start)return;
        const dx=e.clientX-start.x;
        if(!start.drag&&Math.abs(dx)<3)return;
        start.drag=true;
        const step=+el.step||1,inc=(el.id==='friction'&&!e.altKey ? .01 : step)*(e.shiftKey?10:1);
        el.value=Number(Math.max(+el.min,Math.min(+el.max,start.value+dx*inc)).toFixed(5));
        if(range)field.textContent=+(el.value*scale).toFixed(3)+(scale===100?'%':'');
      });
      field.addEventListener('pointerup',()=>{
        if(!start)return;
        const dragged=start.drag;start=null;
        if(dragged){
          field.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();},{capture:true,once:true});
          el.dispatchEvent(new Event(range?'input':'change'));
        }else if(!range){el.focus();el.select();}
      });
      field.addEventListener('pointercancel',()=>{if(start)el.value=start.value;start=null;});
      if(!range){
        let original;
        el.addEventListener('focus',()=>original=el.value);
        el.addEventListener('keydown',e=>{
          if(e.key==='Escape')el.value=original;
          if(e.key==='Escape'||e.key==='Enter')el.blur();
        });
        el.addEventListener('change',()=>{el.value=Math.min(+el.max,Math.max(+el.min,el.value===''?+original:+el.value));},true);
      }
    });
  }
  return {theme,icon,time,move,timeline,controls};
})();

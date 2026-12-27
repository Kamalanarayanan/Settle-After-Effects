  var PRESETS = {
    balloon: {
      label: 'Balloon', color: '#cf78df', shape: 'circle',
      density: 0.12, bounce: 0.68, friction: 0.08, airDrag: 0.055,
      gravityScale: -0.35, fixedRotation: false,
      naturalMotion: 0.75, turbulence: 90, liftVariation: 0.3, wobble: 26,
      motionHelp: 'Smooth air drift, changing lift, and wobble'
    },
    rubber: {
      label: 'Rubber', color: '#e95658', shape: 'circle',
      density: 0.9, bounce: 0.86, friction: 0.45, airDrag: 0.008,
      gravityScale: 1, fixedRotation: false,
      naturalMotion: 0.15, turbulence: 8, liftVariation: 0, wobble: 6,
      motionHelp: 'Small variation keeps repeated bounces from matching'
    },
    plastic: {
      label: 'Plastic', color: '#58aaf0', shape: 'box',
      density: 0.7, bounce: 0.34, friction: 0.32, airDrag: 0.01,
      gravityScale: 1, fixedRotation: false,
      naturalMotion: 0.05, turbulence: 2, liftVariation: 0, wobble: 1,
      motionHelp: 'Very subtle variation'
    },
    metal: {
      label: 'Metal', color: '#aeb4bd', shape: 'box',
      density: 12, bounce: 0.08, friction: 0.38, airDrag: 0,
      gravityScale: 1.08, fixedRotation: false,
      naturalMotion: 0.02, turbulence: 0.5, liftVariation: 0, wobble: 0.5,
      motionHelp: 'Heavy impact with almost no artificial drift'
    },
    wood: {
      label: 'Wood', color: '#bc7c42', shape: 'box',
      density: 0.65, bounce: 0.24, friction: 0.58, airDrag: 0.008,
      gravityScale: 1, fixedRotation: false,
      naturalMotion: 0.06, turbulence: 2, liftVariation: 0, wobble: 2,
      motionHelp: 'Small natural differences'
    },
    ice: {
      label: 'Ice', color: '#8edcf0', shape: 'box',
      density: 0.92, bounce: 0.08, friction: 0.015, airDrag: 0.004,
      gravityScale: 1, fixedRotation: false,
      naturalMotion: 0.03, turbulence: 1, liftVariation: 0, wobble: 1,
      motionHelp: 'Minimal variation while sliding'
    },
    foam: {
      label: 'Foam', color: '#91cb69', shape: 'box',
      density: 0.08, bounce: 0.42, friction: 0.7, airDrag: 0.025,
      gravityScale: 1, fixedRotation: false,
      naturalMotion: 0.3, turbulence: 35, liftVariation: 0.05, wobble: 12,
      motionHelp: 'Light drift and soft rotational variation'
    },
    cardboard: {
      label: 'Cardboard', color: '#b79561', shape: 'box',
      density: 0.25, bounce: 0.12, friction: 0.62, airDrag: 0.018,
      gravityScale: 1, fixedRotation: false,
      naturalMotion: 0.1, turbulence: 6, liftVariation: 0, wobble: 4,
      motionHelp: 'A little drag and unevenness'
    }
  };

// Artist-tuned values in comp pixels. Geometry and timing stay independent.
var SURFACES = {};
(function(){
  Object.keys(PRESETS).forEach(k=>PRESETS[k].group='Essentials');
  function move(group, rows){
    rows.forEach(([label,base,density,bounce,friction,airDrag,gravityScale,extra])=>{
      const k=label.toLowerCase();
      PRESETS[k]=Object.assign({},PRESETS[base],{group,label,density,bounce,friction,airDrag,gravityScale},extra);
    });
  }
  move('Sports & toys',[
    ['Superball','rubber',.84,.97,.45,.002,1],
    ['Tennis ball','rubber',.47,.74,.56,.012,1],
    ['Basketball','rubber',.72,.81,.62,.005,1],
    ['Bowling ball','metal',8,.14,.36,.001,1],
    ['Ping pong','plastic',.16,.9,.23,.024,1],
    ['Glass marble','ice',2.6,.72,.025,.002,1],
    ['Bean bag','foam',.72,.025,.88,.02,1],
    ['Spinning top','plastic',1.2,.38,.19,.006,1,{angularVelocity:660,velocityX:180}]
  ]);
  move('Type & graphics',[
    ['Readable drop','plastic',1,.12,.62,.01,1,{fixedRotation:true}],
    ['Title slam','metal',6,.04,.73,.006,1.7,{velocityY:480,fixedRotation:true}],
    ['Soft subtitle','foam',.6,.06,.7,.042,.8,{fixedRotation:true}],
    ['Logo pop','rubber',.8,.63,.45,.011,1.25,{velocityY:-650,fixedRotation:true}],
    ['Letter tumble','wood',.74,.52,.58,.008,1,{angularVelocity:185,velocityX:120}],
    ['Confetti','cardboard',.04,.13,.68,.038,.64,{angularVelocity:470,naturalMotion:1,turbulence:550,wobble:220}],
    ['Slide in right','ice',1,.09,.03,.015,0,{velocityX:720,fixedRotation:true}],
    ['Slide in left','ice',1,.09,.03,.015,0,{velocityX:-720,fixedRotation:true}]
  ]);
  move('Air & weight',[
    ['Soap bubble','balloon',.03,.82,.05,.06,-.55,{turbulence:260}],
    ['Helium rush','balloon',.09,.48,.16,.022,-1.15],
    ['Feather','foam',.04,.04,.76,.054,.46,{naturalMotion:1,turbulence:380,wobble:100}],
    ['Falling leaf','cardboard',.09,.09,.54,.033,.54,{naturalMotion:1,turbulence:500,wobble:160,angularVelocity:95}],
    ['Moon rock','wood',2.8,.36,.65,.001,.165],
    ['Orbit drift','ice',1,.79,.03,0,0,{velocityX:145,velocityY:-60,angularVelocity:25,naturalMotion:0}],
    ['Concrete block','metal',4,.025,.89,.001,1],
    ['Cork','wood',.26,.54,.55,.014,1]
  ]);
  move('Launch & swing',[
    ['Toss right','plastic',1,.51,.3,.006,1,{velocityX:460,velocityY:-420,angularVelocity:200}],
    ['Toss left','plastic',1,.51,.3,.006,1,{velocityX:-460,velocityY:-420,angularVelocity:-200}],
    ['Skip stone','ice',1.7,.71,.04,.004,1,{velocityX:660,velocityY:170}],
    ['Pinball','metal',2.3,.77,.04,.001,1,{velocityX:430,velocityY:-680}],
    ['Clock swing','metal',2,.17,.24,.001,1,{link:'rod',pinX:150,pinY:-180}],
    ['Hanging sign','wood',.9,.27,.43,.012,1,{link:'rod',pinY:-190,velocityX:320,fixedRotation:true}],
    ['Elastic drop','rubber',1,.35,.24,.016,1.3,{link:'spring',pinY:-150,velocityY:420}],
    ['Spring flyer','foam',.7,.58,.34,.004,1,{link:'spring',pinX:-120,pinY:-120,velocityX:430,velocityY:-220}]
  ]);
  function fixed(group,color,rows){
    rows.forEach(([label,bounce,friction,effect='solid',power=0])=>{
      SURFACES[label.toLowerCase()]={label,group,color,bounce,friction,effect,power,density:1,gravityScale:1,airDrag:0,naturalMotion:0};
    });
  }
  fixed('Floors & walls','#a6bccc',[
    ['Studio floor',.18,.52],['Concrete',.09,.88],['Hardwood',.34,.55],['Glass',.46,.08],
    ['Polished steel',.53,.13],['Brick wall',.14,.79],['Ceramic tile',.38,.28],['Rough stone',.06,.96]
  ]);
  fixed('Grip & cushion','#a8dcc8',[
    ['Black ice',.08,.001],['Waxed slide',.15,.023],['Wet deck',.24,.075],['Velvet',.04,.64],
    ['Dense carpet',.02,.85],['Sand pit',0,1,'brake',90],['Crash mat',.05,.92,'brake',55],['Grip tape',0,1,'brake',100]
  ]);
  fixed('Bounce & drive','#ffb072',[
    ['Rubber wall',.74,.58],['Trampoline',.96,.44],['Arcade bumper',.86,.07,'boost',750],
    ['Launch pad',.64,.3,'boost',1060],['Soft kicker',.45,.36,'boost',420],
    ['Belt right',.04,.64,'belt',260],['Belt left',.04,.64,'belt',-260],['Express belt',.02,.58,'belt',610]
  ]);
  fixed('Pass-through zones','#bca6ff',[
    ['Water tank',0,0,'float',180],['Thick syrup',0,0,'float',65],['Bubble lift',0,0,'float',310],
    ['Updraft',0,0,'vertical',-1650],['Downwash',0,0,'vertical',1400],
    ['Fan right',0,0,'horizontal',1200],['Fan left',0,0,'horizontal',-1200],['Cue sensor',0,0,'sensor',0]
  ]);
})();
if(typeof module==='object' && module.exports) module.exports={PRESETS,SURFACES};

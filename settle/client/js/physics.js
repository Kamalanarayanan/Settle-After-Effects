/*
 * Settle physics core.
 *
 * Browser: exposes window.SettlePhysics and uses the bundled Matter global.
 * Tests:   module.exports = factory(require('./matter.min.js')).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./matter.min.js'));
  } else {
    root.SettlePhysics = factory(root.Matter);
  }
}(this, function (Matter) {
  'use strict';

  if (!Matter) throw new Error('Settle requires Matter.js.');

  var Engine = Matter.Engine;
  var Bodies = Matter.Bodies;
  var Body = Matter.Body;
  var Composite = Matter.Composite;

  function number(value, fallback) {
    var n = Number(value);
    return isFinite(n) ? n : fallback;
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, number(value, low)));
  }

  function radians(degrees) {
    return degrees * Math.PI / 180;
  }

  function degrees(radiansValue) {
    return radiansValue * 180 / Math.PI;
  }

  function lerp(a, b, u) {
    return a + (b - a) * u;
  }

  function seededValue(seed, index) {
    var x = Math.sin((seed + index * 1013.17) * 12.9898) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  }

  // Value noise with a smoothstep blend. Unlike frame-by-frame randomness this
  // produces slow, organic forces without jitter, and the same seed always
  // produces the same preview and bake.
  function smoothNoise(seed, x) {
    var i = Math.floor(x);
    var u = x - i;
    u = u * u * (3 - 2 * u);
    return lerp(seededValue(seed, i), seededValue(seed, i + 1), u);
  }

  function pathState(path, frameFloat) {
    if (!path || !path.length) return null;
    if (frameFloat <= 0) return path[0];
    if (frameFloat >= path.length - 1) return path[path.length - 1];
    var i = Math.floor(frameFloat);
    var u = frameFloat - i;
    var a = path[i];
    var b = path[i + 1];
    return {
      x: lerp(a.x, b.x, u),
      y: lerp(a.y, b.y, u),
      angle: lerp(a.angle, b.angle, u)
    };
  }

  // The mask points are in scaled layer space relative to the AE anchor.
  function geometry(spec) {
    var g=maskGeometry(spec), sx=number(g.sizeX,100)/100,sy=g.shape==='circle'?sx:number(g.sizeY,100)/100;
    var shift={x:number(g.shiftX,0),y:number(g.shiftY,0)};
    function adjust(p){
      var rotated=Matter.Vector.rotate(shift,radians(number(p.angle,0)));
      return {x:p.x+rotated.x,y:p.y+rotated.y,angle:p.angle};
    }
    return Object.assign({},g,adjust(g),{
      width:Math.max(2,g.width*sx), height:Math.max(2,g.height*sy),
      offsetX:number(g.offsetX,0)+shift.x,offsetY:number(g.offsetY,0)+shift.y,
      path:g.path && g.path.map(adjust),
      vertices:g.vertices && g.vertices.map(function(v){return {x:v.x*sx,y:v.y*sy};})
    });
  }
  function maskGeometry(spec) {
    if (spec.shape !== 'mask') return spec;
    if (!spec.mask) throw new Error('Draw a closed mask on ' + spec.name);
    var hull = Matter.Vertices.hull(spec.mask.slice());
    if (hull.length < 3 || Matter.Vertices.area(hull) < 2) throw new Error('Mask is too small on ' + spec.name);
    var center = Matter.Vertices.centre(hull);
    function offset(angle) {
      return Matter.Vector.rotate({x:center.x-spec.offsetX,y:center.y-spec.offsetY},radians(angle));
    }
    function shift(p) {
      var delta=offset(p.angle);
      return {x:p.x+delta.x,y:p.y+delta.y,angle:p.angle};
    }
    return Object.assign({},spec,shift(spec),{
      offsetX:center.x,offsetY:center.y,
      path:spec.path && spec.path.map(shift),
      vertices:hull.map(function(v){return Matter.Vector.sub(v,center);})
    });
  }

  function createBody(spec) {
    var options = {
      label: spec.name || ('Layer ' + spec.index),
      isStatic: spec.bodyType === 'static' || spec.bodyType === 'kinematic',
      angle: radians(number(spec.angle, 0)),
      friction: clamp(spec.friction, 0, 1),
      frictionStatic: clamp(number(spec.frictionStatic, 0.5), 0, 10),
      frictionAir: clamp(spec.airDrag, 0, 0.25),
      restitution: clamp(spec.bounce, 0, 1),
      isSensor: spec.bodyType!=='dynamic' && /^(float|vertical|horizontal|sensor|portal)$/.test(spec.effect),
      collisionFilter: {category:spec.channel?1<<spec.channel:1,mask:spec.channel?(1<<spec.channel)|1:0xFFFFFFFF,group:0},
      slop: 0.02
    };

    var width = Math.max(2, number(spec.width, 40));
    var height = Math.max(2, number(spec.height, 40));
    var x = number(spec.x, 0);
    var y = number(spec.y, 0);
    var body;

    if (spec.vertices) {
      body = Body.create(Object.assign({}, options, {position:{x:x,y:y}, vertices:spec.vertices.map(function(v){return {x:v.x,y:v.y};})}));
    } else if (spec.shape === 'circle') {
      body = Bodies.circle(x, y, Math.max(1, Math.min(width, height) / 2), options);
    } else {
      body = Bodies.rectangle(x, y, width, height, options);
    }

    // Matter makes static bodies maximally rough and non-bouncy internally.
    // Restore the authored surface values so a Passive floor can still be ice,
    // rubber, wood, and so on.
    if (options.isStatic) {
      body.friction = options.friction;
      body.frictionStatic = options.frictionStatic;
      body.restitution = options.restitution;
    }

    if (!options.isStatic) {
      Body.setDensity(body, Math.max(0.00001, number(spec.density, 1) * 0.001));
      if (spec.fixedRotation === true) Body.setInertia(body, Infinity);
      Body.setVelocity(body, {
        x: number(spec.velocityX, 0) / 60,
        y: number(spec.velocityY, 0) / 60
      });
      Body.setAngularVelocity(body, spec.fixedRotation ? 0 : radians(number(spec.angularVelocity, 0)) / 60);
    }

    body.plugin.settle = {
      index: spec.index,
      name: spec.name,
      preset: spec.preset,
      bodyType: spec.bodyType,
      shape: spec.shape,
      color: spec.color || '#8ed9c8',
      gravityScale: number(spec.gravityScale, 1),
      naturalMotion: clamp(spec.naturalMotion, 0, 1),
      turbulence: Math.max(0, number(spec.turbulence, 0)),
      liftVariation: Math.max(0, number(spec.liftVariation, 0)),
      wobble: Math.max(0, number(spec.wobble, 0)),
      seed: Math.floor(number(spec.seed, 1337)),
      path: spec.path || null,
      offsetX: number(spec.offsetX, 0),
      offsetY: number(spec.offsetY, 0)
    };
    return body;
  }

  function createWalls(scene, mode) {
    if (mode === 'none') return [];
    var width = number(scene.width, 1920);
    var height = number(scene.height, 1080);
    var thick = Math.max(width, height) * 0.08 + 20;
    var wallOptions = { isStatic: true, friction: 0.5, restitution: 0.2, label: 'Comp wall' };
    var walls = [];
    if(mode==='floor'||mode==='all'||mode.indexOf('B')>=0) walls.push(Bodies.rectangle(width / 2, height + thick / 2, width + thick * 2, thick, wallOptions));
    if (mode === 'all' || mode.indexOf('T')>=0) {
      walls.push(Bodies.rectangle(width / 2, -thick / 2, width + thick * 2, thick, wallOptions));
    }
    if (mode === 'all' || mode.indexOf('L')>=0) {
      walls.push(Bodies.rectangle(-thick / 2, height / 2, thick, height + thick * 2, wallOptions));
    }
    if (mode === 'all' || mode.indexOf('R')>=0) {
      walls.push(Bodies.rectangle(width + thick / 2, height / 2, thick, height + thick * 2, wallOptions));
    }
    return walls;
  }

  function capture(body) {
    return {
      x: body.position.x,
      y: body.position.y,
      angle: degrees(body.angle)
    };
  }

  function simulate(scene) {
    if (!scene || !scene.bodies || !scene.bodies.length) {
      throw new Error('No configured bodies were found.');
    }

    var fps = Math.max(1, number(scene.fps, 24));
    var duration = Math.max(1 / fps, number(scene.duration, 1));
    var frameCount = Math.max(0, Math.round(duration * fps) - 1);
    var substeps = Math.round(clamp(scene.substeps, 1, 12));
    substeps = Math.max(substeps, Math.ceil(60/fps));
    var delta = 1000 / fps / substeps;
    var gravity = number(scene.gravity, 981);
    var gravityX = number(scene.gravityX, 0);
    var gravityY = number(scene.gravityY, 1);
    var mag = Math.sqrt(gravityX * gravityX + gravityY * gravityY) || 1;
    gravityX /= mag;
    gravityY /= mag;

    var engine = Engine.create({ enableSleeping: scene.sleeping !== false });
    engine.positionIterations = Math.round(clamp(scene.positionIterations, 4, 12));
    engine.velocityIterations = Math.round(clamp(scene.velocityIterations, 3, 10));
    engine.constraintIterations = 2;
    engine.gravity.x = gravityX;
    engine.gravity.y = gravityY;
    engine.gravity.scale = gravity / 1000000;

    var records = [], contacts=[], pending=[], triggers={}, portalLock={}, lookup={};
    var matterBodies = [];
    var dynamicCount = 0;
    for (var i = 0; i < scene.bodies.length; i++) {
      var spec = geometry(scene.bodies[i]);
      var matterBody = createBody(spec);
      lookup[spec.layerId || spec.index]=i;
      matterBody.plugin.settle.slot=i;
      if (spec.bodyType === 'dynamic' && (spec.delay > 0 || spec.link==='trigger')) {
        matterBody.plugin.settle.release = spec.link==='trigger'?Infinity:spec.delay;
        Body.setStatic(matterBody,true);
        matterBody.restitution=spec.bounce;
        matterBody.friction=spec.friction;
      }
      matterBodies.push(matterBody);
      records.push({
        index: spec.index,
        name: spec.name,
        preset: spec.preset,
        bodyType: spec.bodyType,
        shape: spec.shape,
        width: spec.width,
        height: spec.height,
        color: spec.color || '#8ed9c8',
        offsetX: number(spec.offsetX, 0),
        offsetY: number(spec.offsetY, 0),
        vertices: spec.vertices, hits: [], pin:null, sensor:matterBody.isSensor, channel:spec.channel||0, link:spec.link, targetSlot:null,
        positions: [],
        angles: []
      });
      if (spec.bodyType === 'dynamic') dynamicCount++;
    }

    if (!dynamicCount && !scene.layout) throw new Error('Assign at least one layer as Dynamic.');

    Composite.add(engine.world, matterBodies.concat(createWalls(scene, scene.walls || 'none')));

    matterBodies.forEach(function(body,i){
      var spec=scene.bodies[i];
      var slot=lookup[spec.target], other=matterBodies[slot];
      if(spec.target && (!other || other===body)){
        if(scene.layout)return;
        throw new Error(spec.name+': select a different connected layer.');
      }
      if(spec.target)records[i].targetSlot=slot;
      if(spec.link==='trigger'||spec.effect==='portal'){
        if(!other && !scene.layout)throw new Error(spec.name+': choose a target layer.');
        if(spec.link==='trigger' && other)(triggers[slot]||(triggers[slot]=[])).push(i);
        return;
      }
      if (spec.bodyType !== 'dynamic' || !/^(rod|spring)$/.test(spec.link)) return;
      var point={x:body.position.x+number(spec.pinX,0),y:body.position.y+number(spec.pinY,-160)};
      if (!other)records[i].pin=point;
      Composite.add(engine.world,Matter.Constraint.create({
        bodyA:other || null,pointA:other?{x:0,y:0}:point,bodyB:body,
        stiffness:spec.link==='spring'?Math.pow(number(spec.strength,30)/30,2)*0.003:0.95,damping:0.035
      }));
    });
    function touch(a,b,pair,first){
      if(a.isStatic || !a.plugin.settle || !b.plugin.settle)return;
      var i=a.plugin.settle.slot,j=b.plugin.settle.slot, surface=scene.bodies[j];
      if(surface.bodyType==='dynamic')return;
      var mix=number(surface.influence,0)/100;
      pair.restitution=lerp(pair.restitution,b.restitution,mix);
      pair.friction=lerp(pair.friction,b.friction,mix);
      var effect=surface.effect, power=number(surface.power,0);
      if(!effect || effect==='solid'||effect==='sensor')return;
      pending.push(function(){
        var v=Body.getVelocity(a), tangent={x:Math.cos(b.angle),y:Math.sin(b.angle)};
        var normal=pair.collision.normal, sign=a===pair.bodyA?1:-1;
        if(effect==='boost' && first) {
          var force=Math.max(0,power/60-sign*Matter.Vector.dot(v,normal));
          v.x+=sign*normal.x*force;v.y+=sign*normal.y*force;
        } else if(effect==='brake'){
          var damp=Math.pow(1-clamp(power,0,100)/100,delta/16.667);
          v.x*=damp;v.y*=damp;Body.setAngularVelocity(a,Body.getAngularVelocity(a)*damp);
        } else if(effect==='belt'){
          var diff=(power/60-Matter.Vector.dot(v,tangent))*Math.min(1,delta/35);
          v.x+=tangent.x*diff;v.y+=tangent.y*diff;
        } else if(effect==='float'){
          var depth=clamp((a.position.y-b.bounds.min.y)/Math.max(1,a.bounds.max.y-a.bounds.min.y)+0.5,0,1);
          var drag=Math.exp(-delta*(power<100?0.014:0.004));
          v.x*=drag;v.y=(v.y-gravity*power/100*depth*delta/60000)*drag;
        } else if(effect==='horizontal'||effect==='vertical'){
          v[effect==='horizontal'?'x':'y']+=power*delta/60000;
        } else if(effect==='portal' && first && !(portalLock[i]>frame)){
          var exit=matterBodies[lookup[surface.target]];
          if(!exit)return;
          portalLock[i]=frame+Math.ceil(fps*.25);
          Body.setPosition(a,{x:exit.position.x,y:exit.position.y});
          records[i].hits.push(Math.max(0,frame-1),frame);
        } else return;
        Body.setVelocity(a,v);
      });
    }
    Matter.Events.on(engine,'collisionActive',function(event){
      event.pairs.forEach(function(p){touch(p.bodyA,p.bodyB,p,false);touch(p.bodyB,p.bodyA,p,false);});
    });
    Matter.Events.on(engine,'collisionStart',function(event){
      event.pairs.forEach(function(pair){
        var a=pair.bodyA, b=pair.bodyB;
        touch(a,b,pair,true);touch(b,a,pair,true);
        var ia=matterBodies.indexOf(a),ib=matterBodies.indexOf(b);
        if(ia>=0 || ib>=0){
          var rec=records[ia>=0?ia:ib],partner=ia>=0?ib:ia;
          if(!rec.seen)rec.seen={};
          if(!rec.seen[partner]){
            rec.seen[partner]=true;
            contacts.push({a:ia,b:ib,frame:frame});
          }
        }
        [ia,ib].forEach(function(slot){
          (triggers[slot]||[]).forEach(function(index){
            var meta=matterBodies[index].plugin.settle;
            if(meta.release===Infinity && index!==ia && index!==ib)
              meta.release=frame+number(scene.bodies[index].delay,0);
          });
        });
        var speed=Math.abs(Matter.Vector.dot(Matter.Vector.sub(a.velocity,b.velocity),pair.collision.normal));
        if(speed < 0.8) return;
        [a,b].forEach(function(body){
          var idx=matterBodies.indexOf(body);
          if(idx<0 || body.isStatic) return;
          var hits=records[idx].hits;
          if(!hits.length || frame-hits[hits.length-1]>=Math.ceil(fps*0.09)) hits.push(frame);
        });
      });
    });

    function captureFrame() {
      for (var c = 0; c < matterBodies.length; c++) {
        var state = capture(matterBodies[c]);
        if(!isFinite(state.x+state.y+state.angle)) throw new Error("Motion became unstable. Lower forces or increase precision.");
        records[c].positions.push([state.x, state.y]);
        records[c].angles.push(state.angle);
      }
    }

    captureFrame();
    for (var frame = 1; frame <= frameCount; frame++) {
      for (var sub = 0; sub < substeps; sub++) {
        var frameFloat = (frame - 1) + (sub + 1) / substeps;
        var timeSeconds = frameFloat / fps;

        for (var b = 0; b < matterBodies.length; b++) {
          var body = matterBodies[b];
          var meta = body.plugin.settle;

          if(meta.release) {
            if(frame<=meta.release) continue;
            Body.setStatic(body,false);
            var initial=scene.bodies[b];
            Body.setVelocity(body,{x:number(initial.velocityX,0)/60,y:number(initial.velocityY,0)/60});
            Body.setAngularVelocity(body,initial.fixedRotation?0:radians(number(initial.angularVelocity,0))/60);
            meta.release=0;
          }
          if (meta.bodyType === 'kinematic') {
            var ks = pathState(meta.path, frameFloat);
            if (ks) {
              Body.setPosition(body, { x: ks.x, y: ks.y }, true);
              Body.setAngle(body, radians(ks.angle), true);
            }
            continue;
          }

          if (meta.bodyType !== 'dynamic') continue;

          // Matter applies the global gravity inside Engine.update. This adds
          // only the difference needed for per-body gravity, including zero or
          // negative values for floating and balloon presets.
          var liftNoise = meta.naturalMotion * meta.liftVariation *
            smoothNoise(meta.seed + 31, timeSeconds * 0.42);
          var effectiveGravityScale = meta.gravityScale * (1 + liftNoise);
          var gravityDifference = effectiveGravityScale - 1;
          if (gravityDifference !== 0) {
            Body.applyForce(body, body.position, {
              x: body.mass * engine.gravity.x * engine.gravity.scale * gravityDifference,
              y: body.mass * engine.gravity.y * engine.gravity.scale * gravityDifference
            });
          }

          if (meta.naturalMotion > 0 && meta.turbulence > 0) {
            var drift = meta.turbulence * meta.naturalMotion * (
              smoothNoise(meta.seed + 71, timeSeconds * 0.55) * 0.72 +
              smoothNoise(meta.seed + 211, timeSeconds * 1.13) * 0.28
            );
            Body.applyForce(body, body.position, {
              x: body.mass * drift / 1000000,
              y: 0
            });
          }

          if (meta.naturalMotion > 0 && meta.wobble > 0 &&
              body.inertia !== Infinity) {
            var angularAcceleration = radians(meta.wobble) * meta.naturalMotion *
              smoothNoise(meta.seed + 401, timeSeconds * 0.68);
            body.torque += body.inertia * angularAcceleration / 1000000;
          }

          var wind = number(scene.wind, 0);
          if (wind !== 0) {
            Body.applyForce(body, body.position, {
              x: body.mass * wind / 1000000,
              y: 0
            });
          }
        }

        Engine.update(engine, delta);
        for(var q=0;q<pending.length;q++)pending[q]();
        pending.length=0;
      }
      captureFrame();
    }

    return {
      compId: scene.compId, start: number(scene.start, 0),
      fps: fps,
      frameDuration: 1 / fps,
      frameCount: frameCount,
      width: scene.width,
      height: scene.height,
      contacts:contacts, bodies: records
    };
  }

  // Keep the same frame indices for both transforms. Always preserve impacts.
  function tracks(sim, tolerance) {
    return sim.bodies.filter(function(b){return b.bodyType==='dynamic';}).map(function(b){
      var points=b.positions.map(function(p,i){
        var o=Matter.Vector.rotate({x:b.offsetX,y:b.offsetY},radians(b.angles[i]));
        return [p[0]-o.x,p[1]-o.y];
      });
      var keep=points.map(function(_,i){return !tolerance || i===0 || i===points.length-1 || b.hits.indexOf(i)!==-1;});
      var stack=[],last=0;
      keep.forEach(function(k,i){if(k && i){if(i>last+1) stack.push([last,i]);last=i;}});
      while(stack.length){
        var span=stack.pop(), a=span[0], z=span[1], worst=tolerance, split=-1;
        for(var i=a+1;i<z;i++){
          var u=(i-a)/(z-a);
          var dx=points[i][0]-lerp(points[a][0],points[z][0],u);
          var dy=points[i][1]-lerp(points[a][1],points[z][1],u);
          var error=Math.max(Math.sqrt(dx*dx+dy*dy),2*Math.abs(b.angles[i]-lerp(b.angles[a],b.angles[z],u)));
          if(error>worst){worst=error;split=i;}
        }
        if(split>=0){keep[split]=true;stack.push([a,split],[split,z]);}
      }
      var frames=[];
      keep.forEach(function(k,i){if(k)frames.push(i);});
      return {name:b.name,index:b.index,hits:b.hits,frames:frames,
        positions:frames.map(function(i){return points[i];}),rotations:frames.map(function(i){return b.angles[i];})};
    });
  }

  return {
    geometry:geometry, tracks: tracks,
    simulate: simulate,
    _pathState: pathState,
    _createBody: createBody,
    _smoothNoise: smoothNoise
  };
}));

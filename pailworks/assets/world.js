/* Pailworks — a small voxel world, ray-traced in a fragment shader.
   Everything is drawn in code: no textures, no images, no game assets.
   <canvas data-world="golden|dusk"> gets a live render; without WebGL2 the CSS background stays. */
(function () {
  'use strict';

  var VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

  var FRAG = [
    '#version 300 es',
    'precision highp float;precision highp int;',
    'uniform vec2 uRes;uniform float uTime;uniform vec3 uCam;uniform mat3 uRot;uniform vec3 uSun;',
    'uniform vec3 uSkyTop;uniform vec3 uSkyLow;uniform vec3 uSunCol;uniform float uExpo;uniform int uSteps;',
    'out vec4 o;',
    'const float WATER=11.;',

    // integer hashes: exact for any block coordinate
    'uint hu(uint x){x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return x;}',
    'float h2(vec2 p){ivec2 i=ivec2(floor(p));return float(hu(uint(i.x)*1597334677U^hu(uint(i.y)+0x9e3779b9U)))*(1./4294967295.);}',
    'float h3(vec3 p){ivec3 i=ivec3(floor(p));return float(hu(uint(i.x)*1597334677U^hu(uint(i.y)*3812015801U^hu(uint(i.z)+0x9e3779b9U))))*(1./4294967295.);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    '  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}',

    'float terrain(vec2 c){',
    '  float n=fbm(c*.018);float m=fbm(c*.0052+31.);',
    '  return floor(13.+(n-.5)*36.+smoothstep(.42,.78,m)*32.);}',

    // block ids: 0 air 1 grass 2 dirt 3 stone 4 sand 5 water 6 log 7 leaves 8 snow 9 gravel
    'int block(vec3 p){',
    '  float h=terrain(p.xz);',
    '  if(p.y<=h){',
    '    if(h<=WATER+1.) return p.y>h-3.?(h<WATER-3.?9:4):3;',
    '    if(p.y==h) return h>39.?8:(h>31.&&h3(p)>.45?3:1);',
    '    if(p.y>h-3.) return h>31.?3:2;',
    '    return 3;}',
    '  if(p.y<h+9.){',
    '    vec2 reg=floor(p.xz/7.);float r=h2(reg*1.7+vec2(3.,11.));',
    '    if(r<.42){',
    '      vec2 tp=reg*7.+2.+floor(vec2(h2(reg+vec2(9.,1.)),h2(reg+vec2(4.,7.)))*3.);',
    '      float th=terrain(tp);',
    '      if(th>WATER+1.&&th<29.){',
    '        float tr=4.+floor(r*7.);vec3 d=vec3(p.x-tp.x,p.y-th,p.z-tp.y);',
    '        if(d.x==0.&&d.z==0.&&d.y>=1.&&d.y<=tr) return 6;',
    '        float ly=d.y-tr;',
    '        if(ly>=-2.&&ly<=1.){float rad=ly>=0.?1.:2.;',
    '          if(abs(d.x)<=rad&&abs(d.z)<=rad){',
    '            if(abs(d.x)==rad&&abs(d.z)==rad&&(ly>=0.||h3(p)<.45)) return 0;',
    '            return 7;}}}}}',
    '  if(p.y<=WATER) return 5;',
    '  return 0;}',

    // voxel DDA
    'bool trace(vec3 ro,vec3 rd,int steps,float maxT,bool water,out float t,out vec3 n,out vec3 cell,out int m){',
    '  cell=floor(ro);vec3 s=sign(rd);vec3 td=abs(1./rd);',
    '  vec3 tm=(s*(cell-ro)+s*.5+.5)*td;n=vec3(0,1,0);t=0.;m=0;',
    '  for(int i=0;i<600;i++){',
    '    if(i>=steps||t>maxT) break;',
    '    if(cell.y>62.&&rd.y>0.) break;',
    '    if(cell.y<-1.) break;',
    '    m=block(cell);',
    '    if(m!=0&&(water||m!=5)) return true;',
    '    if(tm.x<tm.y&&tm.x<tm.z){t=tm.x;tm.x+=td.x;cell.x+=s.x;n=vec3(-s.x,0,0);}',
    '    else if(tm.y<tm.z){t=tm.y;tm.y+=td.y;cell.y+=s.y;n=vec3(0,-s.y,0);}',
    '    else{t=tm.z;tm.z+=td.z;cell.z+=s.z;n=vec3(0,0,-s.z);}',
    '  }',
    '  m=0;return false;}',

    'vec3 sky(vec3 rd){',
    '  float y=max(rd.y,0.);',
    '  vec3 c=mix(uSkyLow,uSkyTop,pow(y,.55));',
    '  float s=max(dot(rd,uSun),0.);',
    '  c+=uSunCol*(pow(s,6.)*.35+pow(s,48.)*.6)+uSunCol*smoothstep(.9994,.9997,s)*8.;',
    // flat, blocky clouds drifting overhead
    '  if(rd.y>.01){float ct=(118.-uCam.y)/rd.y;vec2 cp=(uCam.xz+rd.xz*ct)/12.+vec2(uTime*.05,0.);',
    '    float cl=step(.62,vn(floor(cp)*.23));float fade=exp(-ct*.0021);',
    '    vec3 cc=mix(uSkyLow*1.05,vec3(1.),.55)+uSunCol*.25*pow(s,3.);',
    '    c=mix(c,cc,cl*fade*.85);}',
    '  return c;}',

    // block colour, per texel (16 texels per block face)
    'vec3 albedo(int m,vec3 cell,vec3 pos,vec3 n){',
    '  vec2 uv=abs(n.y)>.5?pos.xz:(abs(n.x)>.5?pos.zy:pos.xy);',
    '  vec2 tx=floor(fract(uv)*16.);',
    '  float r=h3(vec3(cell*17.)+vec3(tx,dot(n,vec3(1,2,3))*31.));',
    '  float r2=h3(vec3(cell*7.)+vec3(tx.yx,5.));',
    '  float v=.84+.32*r;',
    '  if(m==1){',
    '    if(n.y>.5) return vec3(.30,.52,.17)*(.8+.4*r);',
    '    float edge=13.-floor(r2*2.5);',
    '    if(n.y<-.5||tx.y<edge) return vec3(.40,.29,.2)*v;',
    '    return vec3(.30,.52,.17)*(.8+.4*r);}',
    '  if(m==2) return vec3(.40,.29,.2)*v;',
    '  if(m==3) return vec3(.47,.47,.48)*(.78+.34*r)*(r2>.93?.72:1.);',
    '  if(m==4) return vec3(.86,.79,.58)*(.92+.14*r);',
    '  if(m==9) return vec3(.52,.49,.47)*(.7+.5*r);',
    '  if(m==6){if(abs(n.y)>.5){float d=max(abs(tx.x-7.5),abs(tx.y-7.5));return vec3(.64,.5,.31)*(mod(d,3.)<1.?.82:1.)*(.9+.15*r);}',
    '    return vec3(.36,.26,.16)*(mod(tx.x,4.)<1.?.78:1.)*(.85+.25*r);}',
    '  if(m==7) return vec3(.20,.42,.13)*(r>.82?.55:(.75+.45*r2));',
    '  if(m==8) return vec3(.93,.95,.98)*(.95+.06*r);',
    '  return vec3(.5);}',

    'float solid(vec3 c){int b=block(c);return (b!=0&&b!=5)?1.:0.;}',
    'float vao(float a,float b,float c){return (a+b>1.5)?0.:(3.-(a+b+c))/3.;}',

    'vec3 shade(int m,vec3 cell,vec3 pos,vec3 n,vec3 rd,float t,bool full){',
    '  vec3 al=albedo(m,cell,pos,n);',
    '  float dif=max(dot(n,uSun),0.);',
    '  float sh=1.;',
    '  if(dif>0.){float st;vec3 sn,sc;int sm;',
    '    if(trace(pos+n*.002,uSun,full?110:50,90.,false,st,sn,sc,sm)) sh=0.;}',
    '  float ao=1.;',
    '  if(full){',
    '    vec3 tu=abs(n.x)>.5?vec3(0,0,1):vec3(1,0,0);vec3 tv=abs(n.y)>.5?vec3(0,0,1):vec3(0,1,0);',
    '    vec3 b=cell+n;vec2 f=vec2(dot(fract(pos),tu),dot(fract(pos),tv));',
    '    float a0=solid(b-tu),a1=solid(b+tu),b0=solid(b-tv),b1=solid(b+tv);',
    '    float v00=vao(a0,b0,solid(b-tu-tv)),v10=vao(a1,b0,solid(b+tu-tv)),v01=vao(a0,b1,solid(b-tu+tv)),v11=vao(a1,b1,solid(b+tu+tv));',
    '    ao=mix(mix(v00,v10,f.x),mix(v01,v11,f.x),f.y);ao=.38+.62*ao;}',
    '  vec3 amb=mix(uSkyLow*.8,uSkyTop,.5+.5*n.y)*(.26+.12*n.y);',
    '  vec3 bounce=uSunCol*vec3(.35,.28,.2)*max(-n.y,0.)*.4;',
    '  vec3 c=al*(uSunCol*dif*sh*2.1+amb*ao+bounce*ao);',
    '  if(m==7) c+=al*uSunCol*.18*max(dot(rd,uSun),0.)*sh;',
    '  return c;}',

    'vec3 fog(vec3 c,vec3 rd,float t){',
    '  float f=1.-exp(-pow(t*.0036,2.));',
    '  vec3 fc=mix(uSkyLow,uSunCol*.9,pow(max(dot(rd,uSun),0.),5.)*.45);',
    '  return mix(c,fc,f);}',

    'vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}',

    'void main(){',
    '  vec2 q=(gl_FragCoord.xy-.5*uRes)/uRes.y;',
    '  vec3 rd=normalize(uRot*vec3(q,1.35));',
    '  rd+=vec3(1e-5);',
    '  vec3 ro=uCam;',
    '  float t;vec3 n,cell;int m;vec3 col;',
    '  if(trace(ro,rd,uSteps,300.,true,t,n,cell,m)){',
    '    vec3 pos=ro+rd*t;',
    '    if(m==5){',
    '      float w=uTime*.9;vec2 wp=pos.xz;',
    '      vec3 wn=normalize(vec3((vn(wp*.7+w)-.5)*.16+(vn(wp*2.1-w*1.3)-.5)*.08,1.,(vn(wp*.7+37.-w)-.5)*.16+(vn(wp*2.3+w)-.5)*.08));',
    '      vec3 rr=reflect(rd,wn);float fr=.03+.97*pow(1.-max(dot(-rd,wn),0.),5.);',
    '      vec3 rc;float rt;vec3 rn,rcl;int rm;',
    '      if(trace(pos+vec3(0,.002,0),rr,90,120.,false,rt,rn,rcl,rm)) rc=fog(shade(rm,rcl,pos+rr*rt,rn,rr,rt,false),rr,rt+t);',
    '      else rc=sky(rr);',
    '      float bt;vec3 bn,bc;int bm;vec3 deep=vec3(.03,.12,.16);vec3 under=deep;',
    '      vec3 rdw=normalize(rd*vec3(1,1.6,1));',
    '      if(trace(pos+vec3(0,-.002,0),rdw,40,30.,false,bt,bn,bc,bm)){',
    '        vec3 bp=pos+rdw*bt;vec3 bcol=albedo(bm,bc,bp,bn)*(uSunCol*.9*max(dot(bn,uSun),0.)+.25);',
    '        under=mix(bcol*vec3(.55,.85,.9),deep,1.-exp(-bt*.42));}',
    '      float sp=pow(max(dot(rr,uSun),0.),320.)*6.;',
    '      col=mix(under,rc,fr)+uSunCol*sp;',
    '    }else col=shade(m,cell,pos,n,rd,t,true);',
    '    col=fog(col,rd,t);',
    '  }else col=sky(rd);',
    '  col*=uExpo;',
    '  col=aces(col);',
    '  col=mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.12);',
    '  vec2 uv=gl_FragCoord.xy/uRes;col*=.86+.14*pow(16.*uv.x*uv.y*(1.-uv.x)*(1.-uv.y),.22);',
    '  col=pow(col,vec3(1./2.2));',
    '  o=vec4(col,1.);',
    '}'
  ].join('\n');

  // looks: sun direction, sky, light colour, exposure
  var LOOKS = {
    golden: { sun: [-0.5, 0.24, 0.83], skyTop: [0.22, 0.40, 0.72], skyLow: [1.0, 0.72, 0.50], sunCol: [1.0, 0.70, 0.44], expo: 1.12, start: 152, yaw: 0.35 },
    dusk:   { sun: [0.62, 0.12, 0.78], skyTop: [0.16, 0.22, 0.42], skyLow: [0.96, 0.55, 0.38], sunCol: [1.0, 0.56, 0.32], expo: 1.25, start: 140, yaw: 0.62 }
  };

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }

  // the same terrain as the shader, so the camera can fly over the hills without touching them
  function hu(x) {
    x = x >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16;
    return x >>> 0;
  }
  function h2(x, y) {
    var ix = Math.floor(x) | 0, iy = Math.floor(y) | 0;
    return hu(Math.imul(ix, 1597334677) ^ hu((iy + 0x9e3779b9) >>> 0)) / 4294967295;
  }
  function vn(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
  }
  function fbm(x, y) {
    var s = 0, a = 0.5;
    for (var i = 0; i < 4; i++) { s += a * vn(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 7.1; a *= 0.5; }
    return s;
  }
  function smooth(e0, e1, x) { var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
  function terrain(x, z) {
    x = Math.floor(x); z = Math.floor(z);
    var n = fbm(x * 0.018, z * 0.018), m = fbm(x * 0.0052 + 31, z * 0.0052 + 31);
    return Math.floor(13 + (n - 0.5) * 36 + smooth(0.42, 0.78, m) * 32);
  }

  // camera path: position and heading at time t (seconds)
  function path(t, look) {
    var x = 2000 + Math.sin(t * 0.011) * 40;
    var z = 2000 + t * 1.15;
    var yaw = look.yaw + Math.sin(t * 0.017) * 0.22;
    return { x: x, z: z, yaw: yaw };
  }
  // flying height: clear the highest ground around and ahead of the camera, with a soft weighting
  function clearance(t, look) {
    var hi = 11, sum = 0, wsum = 0;
    for (var k = -4; k <= 16; k += 2) {
      var p = path(t + k, look);
      var g = 0;
      for (var dx = -8; dx <= 8; dx += 8) for (var dz = -8; dz <= 8; dz += 8) g = Math.max(g, terrain(p.x + dx, p.z + dz));
      var w = Math.exp(-(k - 4) * (k - 4) / 60);
      sum += g * w; wsum += w;
      if (k >= -2 && k <= 6) hi = Math.max(hi, g);
    }
    return Math.max(sum / wsum + 14, hi + 9);
  }

  function World(canvas) {
    var gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return null;
    var look = LOOKS[canvas.dataset.world] || LOOKS.golden;

    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    var U = {};
    ['uRes', 'uTime', 'uCam', 'uRot', 'uSun', 'uSkyTop', 'uSkyLow', 'uSunCol', 'uExpo', 'uSteps'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    gl.uniform3fv(U.uSun, norm(look.sun));
    gl.uniform3fv(U.uSkyTop, look.skyTop);
    gl.uniform3fv(U.uSkyLow, look.skyLow);
    gl.uniform3fv(U.uSunCol, look.sunCol);
    gl.uniform1f(U.uExpo, look.expo);

    var scale = Number(canvas.dataset.scale) || 0.55;
    var steps = 340;
    var running = false, visible = false, raf = 0, last = 0, slowFrames = 0, fastFrames = 0;
    var t0 = performance.now();
    var camY = null, jump = true;
    var start = Number(canvas.dataset.t) || look.start;

    function resize() {
      var r = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(2, Math.round(r.width * dpr * scale));
      var h = Math.max(2, Math.round(r.height * dpr * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.uRes, w, h);
    }

    function frame(time) {
      var t = start + time;
      var p = path(t, look);
      var target = clearance(t, look);
      camY = camY == null || jump ? target : camY + (target - camY) * 0.06;
      jump = false;
      var yaw = p.yaw;
      var pitch = -0.27 + Math.sin(t * 0.023) * 0.03;
      var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      var f = [sy * cp, sp, cy * cp];
      var r = norm([f[2], 0, -f[0]]);
      var u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
      var x = p.x, z = p.z, y = camY;
      gl.uniformMatrix3fv(U.uRot, false, [r[0], r[1], r[2], u[0], u[1], u[2], f[0], f[1], f[2]]);
      gl.uniform3f(U.uCam, x, y, z);
      gl.uniform1f(U.uTime, t);
      gl.uniform1i(U.uSteps, steps);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function loop(now) {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      var dt = now - last;
      if (dt < 31) return; // ~30 fps is plenty for a slow camera
      last = now;
      frame((now - t0) / 1000);
      // adapt the resolution to the device
      if (dt > 60) { slowFrames++; fastFrames = 0; } else if (dt < 36) { fastFrames++; slowFrames = 0; }
      if (slowFrames > 8 && scale > 0.28) { scale = Math.max(0.28, scale * 0.8); steps = Math.max(200, steps - 40); slowFrames = 0; resize(); }
      if (fastFrames > 90 && scale < 0.7) { scale = Math.min(0.7, scale * 1.1); fastFrames = 0; resize(); }
    }

    function play() {
      if (running || reduceMotion || document.hidden || !visible) return;
      running = true; last = 0; raf = requestAnimationFrame(loop);
    }
    function pause() { running = false; cancelAnimationFrame(raf); }

    resize();
    frame(0);
    canvas.classList.add('is-live');

    new ResizeObserver(function () { resize(); if (!running) frame((performance.now() - t0) / 1000); }).observe(canvas);
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) play(); else pause();
    }, { rootMargin: '80px' }).observe(canvas);
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else play(); });

    // test hook: render one exact frame
    canvas.__renderAt = function (sec) { pause(); resize(); jump = true; frame(sec); };
    return {};
  }

  function boot() {
    document.querySelectorAll('canvas[data-world]').forEach(function (c) {
      try { World(c); } catch (e) { console.warn(e); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

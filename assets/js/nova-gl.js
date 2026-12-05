/* PetroNova WebGL
   1) heroScenes: full-bleed photo scenes that change with an "ember burn" dissolve.
   2) globe: a real Earth (NASA day, night-lights, clouds, ocean glint, atmosphere) or a holographic one.
   No libraries. Every function returns null if WebGL is unavailable so the page falls back to plain images. */
window.NovaGL = (() => {
  'use strict';

  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const DPR = (cap) => Math.min(window.devicePixelRatio || 1, cap);
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';

  function setup(canvas, fs, opts = {}) {
    let gl = null;
    try { gl = canvas.getContext('webgl', { antialias: false, alpha: !!opts.alpha, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    if (!gl) return null;
    const ext = opts.derivatives ? gl.getExtension('OES_standard_derivatives') : null;
    const src = (ext ? '#extension GL_OES_standard_derivatives : enable\n#define HAS_DERIV 1\n' : '') + fs;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; } return o; };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, src);
    if (!v || !f) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; const u = n => (U[n] ??= gl.getUniformLocation(pr, n));
    return { gl, u };
  }

  function tex(gl, img, unit, { flip = false, mip = false, repeat = false } = {}) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }

  /* ============ HERO SCENES: ember-burn dissolve ============ */
  const HERO_FS = `precision highp float;
  varying vec2 v; uniform sampler2D tA, tB; uniform vec2 res, sA, sB, mouse; uniform float prog, time, zA, zB;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
  vec2 cover(vec2 uv,vec2 img,float z){vec2 r=res/img;float s=max(r.x,r.y);vec2 sz=img*s;vec2 o=(sz-res)*.5;vec2 t=(uv*res+o)/sz;return (t-.5)/z+.5;}
  void main(){
    vec2 uv=v; vec2 par=(mouse-.5)*vec2(.014,.01);
    float asp=res.x/res.y;
    float d=fbm(uv*vec2(asp,1.)*2.6+vec2(0.,time*.03))*.75+(1.-uv.x)*.35+uv.y*.12;
    float e=mix(-.15,1.35,prog);
    float m=smoothstep(e-.018,e+.018,d);
    float g=1.-smoothstep(0.,.09,abs(d-e));
    float live=step(.001,prog)*step(prog,.999);
    vec2 heat=vec2(0.,g*.012*live);
    vec3 A=texture2D(tA,clamp(cover(uv,sA,zA)-par+heat,.001,.999)).rgb;
    vec3 B=texture2D(tB,clamp(cover(uv,sB,zB)-par-heat,.001,.999)).rgb;
    vec3 col=mix(B,A,m);
    vec3 ember=mix(vec3(1.,.28,.04),vec3(1.,.82,.35),pow(g,3.));
    col+=ember*pow(g,1.6)*1.6*live;
    col+=vec3(1.,.55,.15)*pow(g,8.)*.8*live*step(.5,h(floor(uv*res/3.)+floor(time*12.)));
    gl_FragColor=vec4(col,1.);
  }`;

  function heroScenes(canvas, srcs, opts = {}) {
    const ctx = setup(canvas, HERO_FS);
    if (!ctx) return null;
    const { gl, u } = ctx;
    const imgs = [], texs = [];
    let cur = 0, next = 1, prog = 0, mouse = [.5, .5], mt = [.5, .5], visible = true, ready = false;
    let zoom = [1.12, 1.12], born = performance.now();
    const resize = () => {
      const d = DPR(window.innerWidth < 760 ? 1.25 : 1.6);
      canvas.width = Math.round(canvas.clientWidth * d); canvas.height = Math.round(canvas.clientHeight * d);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u('res'), canvas.width, canvas.height);
    };
    const bind = () => {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[cur]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[next] || texs[cur]);
      gl.uniform1i(u('tA'), 0); gl.uniform1i(u('tB'), 1);
      gl.uniform2f(u('sA'), imgs[cur].naturalWidth, imgs[cur].naturalHeight);
      const nb = imgs[next] || imgs[cur]; gl.uniform2f(u('sB'), nb.naturalWidth, nb.naturalHeight);
    };
    const add = (img, i) => { imgs[i] = img; texs[i] = tex(gl, img, 2, { flip: true }); };
    const api = {
      el: canvas,
      get index() { return cur; },
      setProgress(p) { prog = p; },
      prepare(i) { next = i; zoom[1] = 1.12; bind(); },
      commit() {
        cur = next; prog = 0; bind();
        // keep the Ken Burns zoom continuous across the swap
        const z = Math.max(1.0005, zoom[1]); born = performance.now() + 6000 * Math.log((z - 1) / .12) ;
      },
      has(i) { return !!texs[i]; },
      setMouse(x, y) { mt = [x, y]; },
    };
    loadImg(srcs[0]).then(img => {
      add(img, 0); resize(); next = 0; bind(); ready = true;
      requestAnimationFrame(frame); opts.onReady && opts.onReady();
      srcs.slice(1).forEach((s, k) => loadImg(s).then(im => add(im, k + 1)).catch(() => {}));
    }).catch(() => {});
    window.addEventListener('resize', resize);
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && ready) requestAnimationFrame(frame); }).observe(canvas);
    function frame(now) {
      if (!visible) return;
      mouse[0] += (mt[0] - mouse[0]) * .05; mouse[1] += (mt[1] - mouse[1]) * .05;
      const age = (now - born) / 1000;
      zoom[0] = 1 + .12 * Math.exp(-age / 6);
      if (prog > 0) zoom[1] = Math.max(1, zoom[1] - .0004);
      gl.uniform1f(u('prog'), prog); gl.uniform1f(u('time'), now / 1000);
      gl.uniform1f(u('zA'), zoom[0]); gl.uniform1f(u('zB'), zoom[1]);
      gl.uniform2f(u('mouse'), mouse[0], mouse[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      requestAnimationFrame(frame);
    }
    return api;
  }

  /* ============ GLOBE ============ */
  const GLOBE_FS = `precision highp float;
  varying vec2 v; uniform vec2 res; uniform mat3 rot; uniform float R, time, holo;
  uniform sampler2D tDay, tNight, tClouds, tWater; uniform vec3 sun;
  const float PI=3.14159265;
  vec2 sph(vec3 w){ float lon=atan(w.x,w.z); float lat=asin(clamp(w.y,-1.,1.)); return vec2(lon/(2.*PI)+.5, .5-lat/PI); }
  vec4 samp(sampler2D t, vec2 uv){
  #ifdef HAS_DERIV
    vec2 uv2=vec2(fract(uv.x+.5)-.5,uv.y);
    return fwidth(uv.x)<=fwidth(uv2.x)+1e-6 ? texture2D(t,uv) : texture2D(t,uv2);
  #else
    return texture2D(t,uv);
  #endif
  }
  void main(){
    float m=min(res.x,res.y);
    vec2 p=(v*res-res*.5)/(m*.5);
    float r=length(p);
    float px=2./m;
    vec3 atmo=mix(vec3(.25,.55,1.),vec3(.2,1.,.65),holo);
    if(r>R){
      float t=(r-R)/(R*.22);
      float halo=pow(clamp(1.-t,0.,1.),2.6)*mix(.55,.7,holo);
      gl_FragColor=vec4(atmo*halo,halo);
      return;
    }
    float z=sqrt(max(R*R-r*r,0.))/R;
    vec3 nv=vec3(p/R,z);
    vec3 w=rot*nv;
    vec2 uv=sph(w);
    float edge=smoothstep(R,R-px*1.5,r);
    float fres=pow(1.-z,2.4);
    if(holo>.5){
      float water=samp(tWater,uv).r;
      float land=1.-smoothstep(.3,.7,water);
      vec2 g=uv*vec2(220.,110.);
      vec2 f=fract(g)-.5;
      float cell=1.-smoothstep(.18,.34,length(f));
      float lat=abs(fract(uv.y*18.)-.5), lon=abs(fract(uv.x*36.)-.5);
      float grid=(1.-smoothstep(0.,.04,lat))*.18+(1.-smoothstep(0.,.03,lon))*.12;
      float scan=smoothstep(.0,.02,abs(fract(v.y*1.-time*.12)-.5)-.47);
      float band=.5+.5*sin(v.y*m*.9);
      vec3 c=vec3(.15,1.,.6)*cell*land*1.25+vec3(.2,.8,1.)*grid;
      c+=vec3(.1,.6,1.)*.08;
      c*=.85+.15*band; c+=vec3(.4,1.,.8)*(1.-scan)*.35;
      c+=atmo*fres*1.3;
      float a=clamp(.25+cell*land+grid+fres,0.,1.)*edge;
      gl_FragColor=vec4(c*edge,a);
      return;
    }
    vec3 day=samp(tDay,uv).rgb;
    vec3 night=samp(tNight,uv).rgb;
    float cl=samp(tClouds,uv+vec2(time*.002,0.)).r;
    float water=samp(tWater,uv).r;
    float l=dot(nv,sun);
    float dayAmt=smoothstep(-.12,.28,l);
    vec3 col=day*(.06+1.05*max(l,0.));
    col=mix(col,col+vec3(.03,.06,.12),water*.6);
    vec3 nl=pow(night,vec3(1.25))*vec3(1.6,1.15,.75)*1.9;
    col=mix(nl+day*.025,col,dayAmt);
    col=mix(col,vec3(1.)*(.08+.95*max(l,0.)),cl*.85*smoothstep(-.2,.3,l));
    vec3 h=normalize(sun+vec3(0.,0.,1.));
    float spec=pow(max(dot(nv,h),0.),60.)*water*(1.-cl)*.9;
    col+=vec3(1.,.85,.6)*spec;
    float term=exp(-pow(l*7.,2.))*.25;
    col+=vec3(1.,.45,.15)*term*(1.-cl*.5);
    col+=atmo*fres*(.35+.9*max(l+.25,0.));
    gl_FragColor=vec4(col*edge,edge);
  }`;

  function mat(yaw, pitch) {
    // world = rot * view  (view -> world): Ry(yaw)^T * Rx(pitch)^T
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // view = Rx(p) * Ry(y) * world ; inverse = Ry(-y) * Rx(-p)
    // Rx(-p) = [1,0,0; 0,cp,sp; 0,-sp,cp]   Ry(-y) = [cy,0,-sy; 0,1,0; sy,0,cy]
    const a = [cy, 0, -sy, 0, 1, 0, sy, 0, cy], b = [1, 0, 0, 0, cp, sp, 0, -sp, cp];
    const m = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    // column-major for GLSL
    return new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
  }

  function globe(canvas, o) {
    const ctx = setup(canvas, GLOBE_FS, { alpha: true, derivatives: true });
    if (!ctx) return null;
    const { gl, u } = ctx;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const R = o.radius || .8;
    const D = Math.PI / 180;
    let yaw = (o.lon != null ? -o.lon : 0) * D, pitch = (o.lat || 0) * D;
    let tYaw = null, tPitch = null, vy = 0, vp = 0, drag = false, idle = 0, visible = true, ready = false, w = 1, h = 1;
    const resize = () => {
      const d = DPR(o.dprCap || 2);
      w = canvas.width = Math.max(2, Math.round(canvas.clientWidth * d)); h = canvas.height = Math.max(2, Math.round(canvas.clientHeight * d));
      gl.viewport(0, 0, w, h); gl.uniform2f(u('res'), w, h);
    };
    const sunV = o.sun || [-.62, .38, .55];
    const sl = Math.hypot(...sunV);
    gl.uniform3f(u('sun'), sunV[0] / sl, sunV[1] / sl, sunV[2] / sl);
    gl.uniform1f(u('R'), R); gl.uniform1f(u('holo'), o.holo ? 1 : 0);
    const names = o.holo ? ['tWater'] : ['tDay', 'tNight', 'tClouds', 'tWater'];
    const srcs = o.holo ? [o.tex.water] : [o.tex.day, o.tex.night, o.tex.clouds, o.tex.water];
    Promise.all(srcs.map(loadImg)).then(list => {
      list.forEach((img, i) => { tex(gl, img, i, { mip: true, repeat: true }); gl.uniform1i(u(names[i]), i); });
      // unused samplers point at unit 0
      ['tDay', 'tNight', 'tClouds', 'tWater'].filter(n => !names.includes(n)).forEach(n => gl.uniform1i(u(n), 0));
      resize(); ready = true; canvas.classList.add('is-ready'); requestAnimationFrame(frame);
      o.onReady && o.onReady();
    }).catch(() => {});
    window.addEventListener('resize', resize);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && ready) requestAnimationFrame(frame); }, { rootMargin: '120px' }).observe(canvas);

    if (o.interactive) {
      const tgt = o.dragTarget || canvas;
      let lx = 0, ly = 0;
      tgt.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; tYaw = tPitch = null; tgt.setPointerCapture(e.pointerId); });
      tgt.addEventListener('pointermove', e => {
        if (!drag) return;
        const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
        vy = dx * .005; vp = dy * .005; yaw += vy; pitch = Math.max(-1.1, Math.min(1.1, pitch + vp)); idle = performance.now() + 4000;
      });
      const up = () => { drag = false; };
      tgt.addEventListener('pointerup', up); tgt.addEventListener('pointercancel', up);
    }

    const vec = (lat, lon) => { const la = lat * D, lo = lon * D; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; };
    const project = (lat, lon) => projectV(...vec(lat, lon));
    const projectV = (x, y, z) => {
      // view = Rx(pitch) * Ry(yaw) * world
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const m = Math.min(w, h) * .5 * R;
      return { x: (w / 2 + x1 * m) / w, y: (h / 2 - y2 * m) / h, z: z2, vx: x1, vy: y2 };
    };

    let last = performance.now();
    function frame(now) {
      if (!visible) return;
      const dt = Math.min(50, now - last); last = now;
      if (!drag) {
        if (tYaw !== null) {
          yaw += (tYaw - yaw) * .06; pitch += (tPitch - pitch) * .06;
          if (Math.abs(tYaw - yaw) < .0005 && Math.abs(tPitch - pitch) < .0005) tYaw = tPitch = null;
        } else if (Math.abs(vy) > .0001 || Math.abs(vp) > .0001) { yaw += vy; pitch = Math.max(-1.1, Math.min(1.1, pitch + vp)); vy *= .94; vp *= .94; }
        else if (now > idle && !o.still) yaw += dt * (o.speed || .00006);
      }
      gl.uniformMatrix3fv(u('rot'), false, mat(yaw, pitch));
      gl.uniform1f(u('time'), now / 1000);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      o.onFrame && o.onFrame(api, now);
      requestAnimationFrame(frame);
    }
    const api = {
      project, projectV, vec,
      focus(lat, lon) {
        let ty = -lon * D; const d = Math.atan2(Math.sin(ty - yaw), Math.cos(ty - yaw)); tYaw = yaw + d; tPitch = Math.max(-1, Math.min(1, lat * D));
        idle = performance.now() + 6000;
      },
      get size() { return { w, h, r: Math.min(w, h) * .5 * R }; },
    };
    return api;
  }

  return { heroScenes, globe };
})();

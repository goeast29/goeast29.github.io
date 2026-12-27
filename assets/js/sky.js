/* 하늘과 바다. t: 0 새벽, 1 일출, 2 아침, 3 노을 */
window.makeSky = (canvas) => {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return null;
  const vert = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const frag = `
  precision highp float;
  uniform vec2 R; uniform float t, time, shade; uniform vec3 S0;
  float k(float a, float b, float c, float d){ return t < 1. ? mix(a,b,t) : t < 2. ? mix(b,c,t-1.) : mix(c,d,t-2.); }
  vec3 k(vec3 a, vec3 b, vec3 c, vec3 d){ return t < 1. ? mix(a,b,t) : t < 2. ? mix(b,c,t-1.) : mix(c,d,t-2.); }
  float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return .55*noise(p) + .3*noise(p*2.1+7.) + .15*noise(p*4.3+3.); }
  vec3 sky(vec2 q, float h, vec3 sun, float d){
    float e = max(q.y-h, 0.);
    vec3 low = k(vec3(.50,.33,.25), vec3(.96,.68,.42), vec3(.95,.93,.87), vec3(.70,.38,.24));
    vec3 mid = k(vec3(.11,.19,.25), vec3(.42,.56,.62), vec3(.84,.91,.93), vec3(.13,.22,.29));
    vec3 top = k(vec3(.025,.055,.09), vec3(.10,.24,.34), vec3(.66,.82,.89), vec3(.03,.075,.12));
    vec3 c = mix(low, mid, smoothstep(0., k(.20,.22,.45,.26), e));
    c = mix(c, top, smoothstep(.10, k(.62,.75,1.05,.62), e));
    float cl = fbm(vec2(q.x*1.6 + time*.006, e*9.));
    c += k(.05,.07,.05,.05) * (cl-.45) * smoothstep(0.,.06,e) * smoothstep(k(.45,.5,1.,.45),.08,e);
    c += k(vec3(.62,.25,.08)/clamp(.104/S0.z,1.,1.9), vec3(.50,.28,.10), vec3(.10,.08,.04), vec3(.50,.21,.08)) * exp(-d*k(5.5*clamp(.104/S0.z,1.,3.),4.2,1.8,5.5));
    return c;
  }
  void main(){
    vec2 q = gl_FragCoord.xy / R.y; float w = R.x / R.y;
    float h = k(S0.y - S0.z*.80, .80, -.08, .15);
    float s = clamp(w/1.2, .6, 1.);
    vec3 sun = k(S0, vec3(w*.80, .80+.065*s, .062*s), vec3(w*.60, .84, .085*s), vec3(w*.34, .165, .042*s));
    float dist = distance(q, sun.xy);
    /* 작은 휴대폰은 약력이 하늘까지 올라와서 소개 장면에서만 배경을 어둡게 하고(해는 그대로), 넘어가며 서서히 걷음 */
    float veil = shade * (1. - smoothstep(0., t < 1. ? .5 : .75, abs(t - 1.))) * smoothstep(.1, .22, 1. - q.y);
    vec3 night = vec3(.024,.07,.106);
    vec3 c;
    if (q.y >= h) {
      c = mix(sky(q, h, sun, max(dist-sun.z, 0.)), night, .6 * veil);
      float disc = smoothstep(sun.z+.0016, sun.z-.0016, dist);
      vec3 sc = k(vec3(1.,.64,.30), vec3(1.,.97,.84), vec3(1.,.98,.92), vec3(1.,.66,.34));
      sc = mix(sc, k(vec3(.98,.42,.18), vec3(1.,.90,.66), vec3(1.,.97,.88), vec3(.99,.46,.20)), clamp((sun.y-q.y)/sun.z*.5+.5, 0., 1.));
      c = mix(c, sc, disc*k(1.,1.,.75,1.));
    } else {
      float dep = h - q.y, z = 1./(dep+.035);
      vec2 wv = vec2(q.x*z*.55, z*2.6);
      float n = fbm(vec2(wv.x*2.2, wv.y*2.2 + time*.35)) ;
      float ch = fbm(vec2(q.x*(9.+z*1.5) + time*.12, dep*(60.+z*14.) - time*.25));
      vec2 m = vec2(q.x + (n-.5)*.10, h + dep*.75 + (n-.5)*.06);
      vec3 ref = sky(m, h, sun, max(distance(m, sun.xy)-sun.z, 0.));
      vec3 deep = k(vec3(.018,.045,.07), vec3(.03,.095,.135), vec3(.40,.60,.68), vec3(.018,.045,.07));
      c = mix(ref*.75, deep, smoothstep(0., k(.24,.34,.4,.13), dep));
      c += (ch-.5) * k(.035,.045,.05,.03);
      float width = sun.z*.75 + dep*.22;
      float path = exp(-pow(abs(q.x-sun.x + (n-.5)*.05)/width, 2.));
      float glint = smoothstep(.50, .68, ch) * path * exp(-dep*k(4.2,3.6,2.,7.));
      c += k(vec3(1.,.50,.20), vec3(1.,.70,.38), vec3(.5), vec3(1.,.50,.22)) * glint * k(.95,.85,.2,.75);
      c = mix(c, night, .72 * veil);
    }
    c += (hash(gl_FragCoord.xy + fract(time)*61.) - .5) * .028;
    gl_FragColor = vec4(c, 1.);
  }`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  try { gl.attachShader(pr, make(gl.VERTEX_SHADER, vert)); gl.attachShader(pr, make(gl.FRAGMENT_SHADER, frag)); } catch (e) { console.warn(e); return null; }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p');
  const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(pr, n), uR = u('R'), uT = u('t'), uTime = u('time'), uS = u('S0'), uShade = u('shade'), small = matchMedia('(max-width: 44rem) and (max-height: 740px)');
  let sun = [0.5, 0.35, 0.1];
  return {
    size(el, scrolled) {
      const W = canvas.clientWidth, H = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); gl.viewport(0, 0, canvas.width, canvas.height);
      if (el) { const b = el.getBoundingClientRect(), y = b.top + scrolled; sun = [(b.left + b.width / 2) / H, 1 - (y + b.height / 2) / H, b.width / 2 / H]; }
    },
    draw(t, ms) { gl.uniform2f(uR, canvas.width, canvas.height); gl.uniform1f(uT, t); gl.uniform1f(uShade, small.matches ? 1 : 0); gl.uniform1f(uTime, (ms / 1000) % 600); gl.uniform3fv(uS, sun); gl.drawArrays(gl.TRIANGLES, 0, 3); },
  };
};

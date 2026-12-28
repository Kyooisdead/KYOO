window.addEventListener("load", () => {
  const powerBtn = document.getElementById("power-btn");
  const bootOverlay = document.getElementById("boot-overlay");
  const canvas = document.getElementById("crt-overlay-canvas");
  const gl = canvas.getContext("webgl", { alpha: true });

  const bgMusic = document.getElementById("bg-music");
  const musicBtn = document.getElementById("music-btn");
  const musicStatus = document.getElementById("music-status");
  const volumeSlider = document.getElementById("volume-slider");

  bgMusic.volume = volumeSlider.value;

  musicBtn.addEventListener("click", () => {
    if (bgMusic.paused) {
      bgMusic.play();
      musicBtn.textContent = "[ ❚❚ PAUSE ]";
      musicStatus.textContent = "MUSIC.MP3 // PLAYING";
    } else {
      bgMusic.pause();
      musicBtn.textContent = "[ ▶ PLAY ]";
      musicStatus.textContent = "MUSIC.MP3 // PAUSED";
    }
  });

  volumeSlider.addEventListener("input", () => {
    bgMusic.volume = volumeSlider.value;
  });

  function playBootAndHum() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const clickBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.04, ctx.sampleRate);
    const clickData = clickBuffer.getChannelData(0);
    for (let i = 0; i < clickData.length; i++) {
      clickData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.006));
    }
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = clickBuffer;
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.6, now);
    clickSrc.connect(clickGain).connect(ctx.destination);
    clickSrc.start(now);

    const degaussOsc = ctx.createOscillator();
    const degaussGain = ctx.createGain();
    degaussOsc.type = "sawtooth";
    degaussOsc.frequency.setValueAtTime(55, now + 0.05);
    degaussOsc.frequency.exponentialRampToValueAtTime(160, now + 0.35);
    degaussOsc.frequency.exponentialRampToValueAtTime(48, now + 1.1);
    degaussGain.gain.setValueAtTime(0.001, now + 0.05);
    degaussGain.gain.linearRampToValueAtTime(0.18, now + 0.15);
    degaussGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    degaussOsc.connect(degaussGain).connect(ctx.destination);
    degaussOsc.start(now + 0.05);
    degaussOsc.stop(now + 1.2);

    const beepOsc = ctx.createOscillator();
    const beepGain = ctx.createGain();
    beepOsc.type = "square";
    beepOsc.frequency.setValueAtTime(980, now + 0.65);
    beepGain.gain.setValueAtTime(0.001, now + 0.65);
    beepGain.gain.setValueAtTime(0.09, now + 0.66);
    beepGain.gain.setValueAtTime(0.001, now + 0.82);
    beepOsc.connect(beepGain).connect(ctx.destination);
    beepOsc.start(now + 0.65);
    beepOsc.stop(now + 0.85);

    const humOsc = ctx.createOscillator();
    const humGain = ctx.createGain();
    humOsc.type = "sine";
    humOsc.frequency.setValueAtTime(60, now + 0.4);
    humGain.gain.setValueAtTime(0.001, now + 0.4);
    humGain.gain.linearRampToValueAtTime(0.035, now + 1.5);
    humOsc.connect(humGain).connect(ctx.destination);
    humOsc.start(now + 0.4);

    const noiseSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, noiseSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(420, now);
    filter.Q.setValueAtTime(1.5, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now + 0.4);
    noiseGain.gain.linearRampToValueAtTime(0.025, now + 1.5);

    whiteNoise.connect(filter).connect(noiseGain).connect(ctx.destination);
    whiteNoise.start(now + 0.4);
  }

  powerBtn.addEventListener("click", () => {
    playBootAndHum();
    bootOverlay.classList.add("hidden");
    document.body.classList.add("powered-on");
  });

  if (!gl) return;

  const vsSource = [
    "attribute vec2 a_pos;",
    "varying vec2 v_uv;",
    "void main() {",
    "  v_uv = a_pos * 0.5 + 0.5;",
    "  gl_Position = vec4(a_pos, 0.0, 1.0);",
    "}"
  ].join("\n");

  const fsSource = [
    "precision mediump float;",
    "uniform float u_time;",
    "varying vec2 v_uv;",
    "vec2 barrel(vec2 uv) {",
    "  vec2 c = uv - 0.5;",
    "  float r2 = dot(c, c);",
    "  return 0.5 + c * (1.0 + 0.14 * r2 + 0.05 * r2 * r2);",
    "}",
    "float rand(vec2 co) {",
    "  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);",
    "}",
    "void main() {",
    "  vec2 uv = barrel(v_uv);",
    "  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {",
    "    gl_FragColor = vec4(0.02, 0.02, 0.02, 1.0);",
    "    return;",
    "  }",
    "  float glitchLine = step(0.965, rand(vec2(floor(uv.y * 85.0), floor(u_time * 22.0))));",
    "  float rgbNoise = rand(vec2(uv.x * 40.0, u_time * 15.0));",
    "  vec3 glitchColor = vec3(0.0);",
    "  float alpha = 0.0;",
    "  if (glitchLine > 0.5) {",
    "    glitchColor = (rgbNoise > 0.5) ? vec3(1.0, 0.0, 0.25) : vec3(0.0, 0.95, 1.0);",
    "    alpha = 0.22;",
    "  }",
    "  vec2 vig = uv * (1.0 - uv.yx);",
    "  float v = pow(vig.x * vig.y * 28.0, 0.22);",
    "  float edgeDarkness = clamp(1.0 - v, 0.0, 0.72);",
    "  gl_FragColor = vec4(glitchColor, max(alpha, edgeDarkness));",
    "}"
  ].join("\n");

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const loc = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const timeLoc = gl.getUniformLocation(prog, "u_time");

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function loop(t) {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(timeLoc, t * 0.001);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(loop);
  }

  resize();
  requestAnimationFrame(loop);
  window.addEventListener("resize", resize);
});

// voice messages sound like they came from space: made once, while recording, so only this ever gets saved (the
// voice as it was is never kept, not even here). a random pitch shift (never the same twice), radio beeps at the
// start and the end, the radio's band with faint static under it, a light robotic edge and a short faint echo. all
// the browser's own audio nodes: light for any phone
(function () {
  'use strict';

  const START_HZ = 2525; // the beeps: like the old space radio's
  const END_HZ = 2475;
  const BEEP = 0.25;
  const MAX_SECONDS = 60; // the longest one
  const BITS = 32000; // what it's saved at: speech in the radio's band needs little

  // how far the pitch moves: 2 to 4.5 semitones, up or down, picked again for every message
  function shift() {
    const s = 2 + Math.random() * 2.5;
    return Math.random() < 0.5 ? -s : s;
  }

  // a ramp the delay follows, and the fade that hides its jump, one period long
  function curves(ctx, period, up) {
    const n = Math.max(2, Math.round(period * ctx.sampleRate));
    const ramp = ctx.createBuffer(1, n, ctx.sampleRate);
    const fade = ctx.createBuffer(1, n, ctx.sampleRate);
    const r = ramp.getChannelData(0), f = fade.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const p = i / n;
      r[i] = up ? 1 - p : p;
      f[i] = Math.sin(Math.PI * p) * Math.sin(Math.PI * p);
    }
    return {ramp, fade};
  }

  // the pitch shift: two delays sliding at once, half a period apart, each heard only while it's not jumping back
  function shifter(ctx, semitones, at) {
    const ratio = Math.pow(2, semitones / 12);
    const most = 0.04;
    const period = most / Math.abs(ratio - 1);
    const c = curves(ctx, period, ratio > 1);
    const input = ctx.createGain(), output = ctx.createGain();
    const sources = [];
    [0, period / 2].forEach(function (offset) {
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0;
      const depth = ctx.createGain();
      depth.gain.value = most;
      const amp = ctx.createGain();
      amp.gain.value = 0;
      const ramp = ctx.createBufferSource(), fade = ctx.createBufferSource();
      ramp.buffer = c.ramp;
      fade.buffer = c.fade;
      ramp.loop = fade.loop = true;
      ramp.connect(depth).connect(delay.delayTime);
      fade.connect(amp.gain);
      input.connect(delay).connect(amp).connect(output);
      ramp.start(at, offset);
      fade.start(at, offset);
      sources.push(ramp, fade);
    });
    return {input, output, sources};
  }

  function tone(ctx, into, hz, at, level) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.008);
    g.gain.setValueAtTime(level, at + BEEP - 0.008);
    g.gain.linearRampToValueAtTime(0, at + BEEP);
    o.connect(g).connect(into);
    o.start(at);
    o.stop(at + BEEP + 0.01);
  }

  function filter(ctx, type, hz) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = 0.707;
    return f;
  }

  // the whole sound between a voice and where it's saved. at: when the start beep plays; the voice joins after it.
  // end(t): the end beep at t, and when it's over
  function chain(ctx, at, semitones) {
    const input = ctx.createGain(), output = ctx.createGain();
    // never louder than the file holds: a quick limiter last
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -6;
    limit.knee.value = 3;
    limit.ratio.value = 20;
    limit.attack.value = 0.002;
    limit.release.value = 0.1;
    const result = ctx.createGain();
    output.connect(limit).connect(result);
    const shifted = shifter(ctx, semitones === undefined ? shift() : semitones, at);
    input.gain.value = 0;
    input.gain.setValueAtTime(0, at);
    input.gain.setValueAtTime(1, at + BEEP);
    input.connect(shifted.input);
    // the radio's band, steep enough to hear it
    const band = [filter(ctx, 'highpass', 300), filter(ctx, 'highpass', 300), filter(ctx, 'lowpass', 3000), filter(ctx, 'lowpass', 3000)];
    band.reduce(function (a, b) { return a.connect(b); }, shifted.output);
    const voice = band[band.length - 1];
    // the robotic edge: a little of it ring modulated, most of it as it is
    const dry = ctx.createGain(), ring = ctx.createGain(), ringMix = ctx.createGain();
    dry.gain.value = 0.75;
    ring.gain.value = 0;
    ringMix.gain.value = 0.45;
    const carrier = ctx.createOscillator();
    carrier.frequency.value = 55;
    carrier.connect(ring.gain);
    voice.connect(dry);
    voice.connect(ring).connect(ringMix);
    const mixed = ctx.createGain();
    dry.connect(mixed);
    ringMix.connect(mixed);
    // a short faint echo
    const echo = ctx.createDelay(1), back = ctx.createGain(), wet = ctx.createGain();
    echo.delayTime.value = 0.09;
    back.gain.value = 0.2;
    wet.gain.value = 0.16;
    mixed.connect(echo).connect(back).connect(echo);
    echo.connect(wet).connect(output);
    // brought back up: the band takes some of its loudness
    const lift = ctx.createGain();
    lift.gain.value = 1.4;
    mixed.connect(lift).connect(output);
    // static: faint noise in the same band, from the first beep to the last
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
    const hiss = ctx.createBufferSource();
    hiss.buffer = noise;
    hiss.loop = true;
    const hissBand = filter(ctx, 'bandpass', 1500);
    hissBand.Q.value = 0.5;
    const hissLevel = ctx.createGain();
    hissLevel.gain.value = 0.012;
    hiss.connect(hissBand).connect(hissLevel).connect(output);
    hiss.start(at);
    carrier.start(at);
    tone(ctx, output, START_HZ, at, 0.22);
    const sources = shifted.sources.concat([hiss, carrier]);
    return {
      input, output: result,
      end: function (t) {
        input.gain.cancelScheduledValues(t);
        input.gain.setValueAtTime(0, t);
        tone(ctx, output, END_HZ, t + 0.05, 0.22);
        const over = t + 0.05 + BEEP + 0.05;
        sources.forEach(function (s) { s.stop(over); });
        return over;
      }
    };
  }

  // what this browser saves voices as
  function kind() {
    const all = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4'];
    return window.MediaRecorder ? all.filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0] || '' : '';
  }

  // recording from a microphone's stream: the recorder only ever hears the voice from space. stop() gives the saved
  // file (a Blob); it also stops by itself at the longest
  function record(stream, done) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const mic = ctx.createMediaStreamSource(stream);
    const out = ctx.createMediaStreamDestination();
    const at = ctx.currentTime + 0.05;
    const fx = chain(ctx, at);
    mic.connect(fx.input);
    fx.output.connect(out);
    const type = kind();
    const rec = new MediaRecorder(out.stream, Object.assign({audioBitsPerSecond: BITS}, type ? {mimeType: type} : {}));
    const parts = [];
    rec.ondataavailable = function (e) {
      if (e.data && e.data.size) {
        parts.push(e.data);
      }
    };
    let stopping = null;
    const saved = new Promise(function (resolve) {
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        ctx.close();
        resolve(new Blob(parts, {type: rec.mimeType || type || 'audio/webm'}));
      };
    });
    function stop() {
      if (!stopping) {
        mic.disconnect();
        const over = fx.end(ctx.currentTime);
        stopping = setTimeout(function () { rec.stop(); }, (over - ctx.currentTime) * 1000 + 60);
        saved.then(done || function () {});
      }
      return saved;
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    rec.start();
    const longest = setTimeout(stop, MAX_SECONDS * 1000);
    saved.then(function () { clearTimeout(longest); });
    return {stop: stop, type: type};
  }

  window.doremiVoice = {chain: chain, record: record, shift: shift, kind: kind, MAX_SECONDS: MAX_SECONDS, BITS: BITS};
})();

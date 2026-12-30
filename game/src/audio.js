window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  let audioCtx = null;
  let masterGain = null;
  let muted = false;
  let noiseBuffer = null;

  // Active slide state
  let slideSource = null;
  let slideFilter = null;
  let slideGain = null;
  let isSliding = false;

  let lastSweepTime = 0;

  function hasAudio() {
    try {
      return !!(window.AudioContext || window.webkitAudioContext);
    } catch (e) {
      return false;
    }
  }

  function initAudio() {
    if (!hasAudio()) return false;
    try {
      if (!audioCtx) {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioCtxClass();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = muted ? 0 : 1;
        masterGain.connect(audioCtx.destination);

        const resumeGesture = () => {
          if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
          }
        };
        ['pointerdown', 'keydown', 'touchstart', 'click'].forEach(evt => {
          window.addEventListener(evt, resumeGesture, { once: true });
        });
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function isMuted() {
    if (window.SLUICE && window.SLUICE.state && typeof window.SLUICE.state.audioMuted === 'boolean') {
      muted = window.SLUICE.state.audioMuted;
    }
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    if (window.SLUICE && window.SLUICE.state) {
      window.SLUICE.state.audioMuted = muted;
    }
    if (masterGain && audioCtx) {
      try {
        masterGain.gain.setValueAtTime(muted ? 0 : 1, audioCtx.currentTime);
      } catch (e) {}
    }
    return muted;
  }

  function getNoiseBuffer() {
    if (!audioCtx) return null;
    if (!noiseBuffer) {
      try {
        const bufferSize = audioCtx.sampleRate * 2;
        noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }
      } catch (e) {
        noiseBuffer = null;
      }
    }
    return noiseBuffer;
  }

  function playSlide(speed) {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) {
      stopSlide();
      return;
    }
    if (speed <= 0.05) {
      stopSlide();
      return;
    }

    try {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const now = audioCtx.currentTime;

      if (!isSliding || !slideSource) {
        slideSource = audioCtx.createBufferSource();
        slideSource.buffer = buf;
        slideSource.loop = true;

        slideFilter = audioCtx.createBiquadFilter();
        slideFilter.type = 'lowpass';

        slideGain = audioCtx.createGain();
        slideGain.gain.setValueAtTime(0, now);

        slideSource.connect(slideFilter);
        slideFilter.connect(slideGain);
        slideGain.connect(masterGain);

        slideSource.start();
        isSliding = true;
      }

      const targetFreq = Math.min(1500, Math.max(120, speed * 300));
      const targetGain = Math.min(0.35, speed * 0.08);

      slideFilter.frequency.setTargetAtTime(targetFreq, now, 0.05);
      slideGain.gain.setTargetAtTime(targetGain, now, 0.05);
    } catch (e) {}
  }

  function stopSlide() {
    if (!isSliding) return;
    isSliding = false;
    if (audioCtx && slideGain && slideSource) {
      try {
        const now = audioCtx.currentTime;
        slideGain.gain.setValueAtTime(slideGain.gain.value, now);
        slideGain.gain.linearRampToValueAtTime(0, now + 0.1);
        setTimeout(() => {
          if (slideSource) {
            try { slideSource.stop(); slideSource.disconnect(); } catch (e) {}
            slideSource = null;
          }
          if (slideFilter) {
            try { slideFilter.disconnect(); } catch (e) {}
            slideFilter = null;
          }
          if (slideGain) {
            try { slideGain.disconnect(); } catch (e) {}
            slideGain = null;
          }
        }, 120);
      } catch (e) {
        slideSource = null;
        slideFilter = null;
        slideGain = null;
      }
    } else {
      slideSource = null;
      slideFilter = null;
      slideGain = null;
    }
  }

  function playSweep() {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) return;
    const nowPerf = performance.now();
    if (nowPerf - lastSweepTime < 90) return;
    lastSweepTime = nowPerf;

    try {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const now = audioCtx.currentTime;

      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.loop = false;
      src.start(now, Math.random() * 1.5);

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 3.0;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.linearRampToValueAtTime(0, now + 0.08);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      src.stop(now + 0.09);
      setTimeout(() => {
        try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch (e) {}
      }, 100);
    } catch (e) {}
  }

  function playCollision(impact) {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) return;
    try {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const now = audioCtx.currentTime;
      const force = Math.min(3.0, Math.max(0.2, typeof impact === 'number' ? impact : 1.0));

      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.start(now, Math.random() * 1.0);

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 600;

      const gain = audioCtx.createGain();
      const peakGain = Math.min(0.5, force * 0.2);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      src.stop(now + 0.06);

      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + force * 80, now);

      const oscGain = audioCtx.createGain();
      oscGain.gain.setValueAtTime(0, now);
      oscGain.gain.linearRampToValueAtTime(peakGain * 0.6, now + 0.008);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(oscGain);
      oscGain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.09);

      setTimeout(() => {
        try {
          src.disconnect(); filter.disconnect(); gain.disconnect();
          osc.disconnect(); oscGain.disconnect();
        } catch (e) {}
      }, 120);
    } catch (e) {}
  }

  function playGateWater() {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) return;
    try {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const now = audioCtx.currentTime;

      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.start(now, Math.random() * 0.5);

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(150, now);
      filter.frequency.linearRampToValueAtTime(900, now + 0.6);
      filter.frequency.linearRampToValueAtTime(200, now + 1.2);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.4);
      gain.gain.linearRampToValueAtTime(0, now + 1.2);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      src.stop(now + 1.25);
      setTimeout(() => {
        try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch (e) {}
      }, 1350);
    } catch (e) {}
  }

  function playThrow() {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) return;
    try {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const now = audioCtx.currentTime;

      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.start(now, Math.random() * 0.5);

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(300, now);
      filter.frequency.linearRampToValueAtTime(600, now + 0.1);
      filter.frequency.linearRampToValueAtTime(200, now + 0.25);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.08);
      gain.gain.linearRampToValueAtTime(0, now + 0.25);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      src.stop(now + 0.28);
      setTimeout(() => {
        try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch (e) {}
      }, 300);
    } catch (e) {}
  }

  function playScore(points) {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) return;
    try {
      const now = audioCtx.currentTime;
      const count = Math.max(1, Math.min(8, typeof points === 'number' ? points : 1));
      const freqs = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50, 1318.51];

      for (let i = 0; i < count; i++) {
        const noteTime = now + i * 0.1;
        const freq = freqs[i % freqs.length];

        const osc = audioCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, noteTime);

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0, noteTime);
        gain.gain.linearRampToValueAtTime(0.2, noteTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.35);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(noteTime);
        osc.stop(noteTime + 0.4);

        setTimeout(() => {
          try { osc.disconnect(); gain.disconnect(); } catch (e) {}
        }, (i * 100) + 450);
      }
    } catch (e) {}
  }

  function playSteal() {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) return;
    try {
      const now = audioCtx.currentTime;
      const freqs = [311.13, 261.63];

      for (let i = 0; i < 2; i++) {
        const noteTime = now + i * 0.15;
        const freq = freqs[i];

        const osc = audioCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, noteTime);

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0, noteTime);
        gain.gain.linearRampToValueAtTime(0.25, noteTime + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.4);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(noteTime);
        osc.stop(noteTime + 0.45);

        setTimeout(() => {
          try { osc.disconnect(); gain.disconnect(); } catch (e) {}
        }, (i * 150) + 500);
      }
    } catch (e) {}
  }

  window.SLUICE.audio = {
    initAudio,
    isMuted,
    toggleMute,
    playSlide,
    stopSlide,
    playSweep,
    playCollision,
    playGateWater,
    playThrow,
    playScore,
    playSteal
  };

})();

let ctx, prefs, noise, engine
export const audio = {
  enable(p) {
    prefs = p
    if (!ctx) {
      ctx = new AudioContext()
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const a = noise.getChannelData(0)
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume()
  },
  motor(kind, speed = 0) {
    if (!ctx) return
    const t = ctx.currentTime
    if (!engine) {
      const gain = ctx.createGain(),
        filter = ctx.createBiquadFilter(),
        osc = ctx.createOscillator(),
        sub = ctx.createOscillator()
      gain.gain.value = 0
      filter.frequency.value = 380
      osc.type = 'sawtooth'
      sub.type = 'triangle'
      osc.connect(filter)
      sub.connect(filter)
      filter.connect(gain).connect(ctx.destination)
      osc.start()
      sub.start()
      engine = { osc, sub, filter, gain }
    }
    const f =
      ({ marine: 38, engine: 48, rotor: 25, drone: 194 }[kind] || 30) +
      Math.abs(speed) * (kind === 'marine' ? 1.4 : 2.5)
    engine.gain.gain.setTargetAtTime(!kind || prefs.mute ? 0 : (0.094 * prefs.volume) / 100, t, 0.08)
    engine.osc.frequency.setTargetAtTime(f, t, 0.08)
    engine.sub.frequency.setTargetAtTime(f * (kind === 'drone' ? 1.053 : 1.51), t, 0.08)
    engine.filter.frequency.setTargetAtTime(f * 4, t, 0.1)
  },
  play(kind, volume = 1, weapon = 0) {
    if (!ctx || prefs.mute) return
    const [freq, duration, level, tone] = {
      shot: [
        [1300, 1810, 850, 2140, 680, 1660, 760, 1010, 430][weapon],
        [0.36, 0.26, 0.51, 0.19, 0.72, 0.28, 0.47, 0.39, 0.14][weapon],
        weapon === 8 ? 0.38 : 1.5,
      ],
      echo: [500, 0.6, 0.55],
      click: [820, 0.06, 0.09, 1],
      step: [420, 0.16, 0.36],
      kit: [2600, 0.23, 0.21],
      hit: [1250, 0.13, 0.14, 1],
      wind: [315, 2.9, 0.18],
      rain: [4200, 2.8, 0.12],
      sea: [700, 2.9, 0.22],
    }[kind]
    const t = ctx.currentTime,
      g = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      s = tone ? ctx.createOscillator() : ctx.createBufferSource()
    if (tone) s.frequency.value = freq
    else s.buffer = noise
    f.type = 'lowpass'
    f.frequency.value = freq * (0.9 + Math.random() * 0.25)
    if (kind === 'shot') f.frequency.exponentialRampToValueAtTime(90, t + 0.32)
    g.gain.value = 0
    g.gain.linearRampToValueAtTime((level * volume * prefs.volume) / 100, t + (duration > 2 ? 1.15 : 0.004))
    g.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    s.connect(f).connect(g).connect(ctx.destination)
    s.start()
    s.stop(t + duration)
  },
}

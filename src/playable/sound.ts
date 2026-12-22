import type { WeatherType, ZoneId } from './types.ts';

export class PlayableAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private surfGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private cricketGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = false;
  private ready = false;
  private initializedOnce = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  private init() {
    if (this.ready) return;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);

    // Reusable brown/pink noise buffer for organic surf, rain, fire & footsteps
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, sr * 3.0, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const w = Math.random() * 2 - 1;
      data[i] = (last + 0.032 * w) / 1.032;
      last = data[i];
      data[i] *= 2.4;
    }
    this.noiseBuf = buf;

    // 1. Ocean surf ambience
    const surf = this.ctx.createBufferSource();
    surf.buffer = buf;
    surf.loop = true;
    const surfFilter = this.ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.value = 240;
    this.surfGain = this.ctx.createGain();
    this.surfGain.gain.value = 0.14;
    surf.connect(surfFilter);
    surfFilter.connect(this.surfGain);
    this.surfGain.connect(this.master);
    surf.start();

    // 2. Tropical rain / storm wind layer
    const rain = this.ctx.createBufferSource();
    rain.buffer = buf;
    rain.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1550;
    rainFilter.Q.value = 0.65;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.master);
    rain.start();

    // 3. Campfire crackle bed (distance-attenuated!)
    const fire = this.ctx.createBufferSource();
    fire.buffer = buf;
    fire.loop = true;
    const fireFilter = this.ctx.createBiquadFilter();
    fireFilter.type = 'bandpass';
    fireFilter.frequency.value = 820;
    fireFilter.Q.value = 1.1;
    this.fireGain = this.ctx.createGain();
    this.fireGain.gain.value = 0;
    fire.connect(fireFilter);
    fireFilter.connect(this.fireGain);
    this.fireGain.connect(this.master);
    fire.start();

    // 4. Night insect hum bed
    const cricket = this.ctx.createOscillator();
    cricket.type = 'sine';
    cricket.frequency.value = 3950;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 14;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.008;
    this.cricketGain = this.ctx.createGain();
    this.cricketGain.gain.value = 0;
    lfo.connect(lfoGain);
    lfoGain.connect(this.cricketGain.gain);
    cricket.connect(this.cricketGain);
    this.cricketGain.connect(this.master);
    cricket.start();
    lfo.start();

    this.ready = true;
  }

  public enableOnGesture(): boolean {
    if (this.initializedOnce) {
      if (this.ctx && this.ctx.state === 'suspended' && this.enabled) {
        void this.ctx.resume();
      }
      return this.enabled;
    }
    this.initializedOnce = true;
    this.init();
    this.enabled = true;
    if (this.ctx && this.master) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.master.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.2);
    }
    return this.enabled;
  }

  public toggle(): boolean {
    this.initializedOnce = true;
    this.init();
    this.enabled = !this.enabled;
    if (this.ctx && this.master) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.master.gain.setTargetAtTime(this.enabled ? 0.55 : 0, this.ctx.currentTime, 0.16);
    }
    return this.enabled;
  }

  public syncAmbience(weather: WeatherType, fireProximity: number, isNight: boolean, nearShore: boolean) {
    if (!this.ctx || !this.rainGain || !this.surfGain || !this.fireGain || !this.cricketGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const rainTarget =
      weather === 'Tormenta' ? 0.26 : weather === 'Lluvia tropical' ? 0.15 : 0;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.35);

    const surfTarget =
      (weather === 'Tormenta' ? 0.28 : 0.12) * (nearShore ? 1.35 : 0.55);
    this.surfGain.gain.setTargetAtTime(surfTarget, now, 0.45);

    this.fireGain.gain.setTargetAtTime(Math.max(0, Math.min(1, fireProximity)) * 0.22, now, 0.25);
    this.cricketGain.gain.setTargetAtTime(
      isNight && weather !== 'Tormenta' ? 0.012 : 0,
      now,
      0.8,
    );
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + dur);
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(vol, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(env);
    env.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noiseBurst(freq: number, q: number, dur: number, vol: number, delay = 0) {
    if (!this.ctx || !this.master || !this.noiseBuf || !this.enabled) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(vol, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    src.start(now, Math.random() * 1.5, dur + 0.02);
  }

  public playFootstep(zone: ZoneId, sprinting: boolean) {
    const vol = sprinting ? 0.14 : 0.075;
    if (zone === 'Playa') {
      this.noiseBurst(950 + Math.random() * 260, 0.9, 0.07, vol);
    } else if (zone === 'Acantilado' || zone === 'Cueva') {
      this.tone(180 + Math.random() * 40, 85, 0.04, 'triangle', vol * 0.85);
      this.noiseBurst(1600, 1.4, 0.04, vol * 0.55);
    } else if (zone === 'Manglar') {
      this.noiseBurst(480 + Math.random() * 180, 1.2, 0.09, vol * 1.1);
      this.tone(130, 75, 0.06, 'sine', vol * 0.5);
    } else {
      // Selva / Campamento grass & dry leaves
      this.noiseBurst(720 + Math.random() * 240, 0.8, 0.06, vol * 0.95);
    }
  }

  public playChop() {
    this.tone(185, 58, 0.1, 'triangle', 0.22);
    this.noiseBurst(640, 1.5, 0.07, 0.16);
  }

  public playMine() {
    this.tone(720, 420, 0.09, 'square', 0.065);
    this.tone(1180, 680, 0.06, 'triangle', 0.09);
    this.noiseBurst(1800, 2.0, 0.06, 0.11);
  }

  public playRustle() {
    this.noiseBurst(1250 + Math.random() * 350, 0.9, 0.12, 0.12);
  }

  public playDrink() {
    this.tone(360, 520, 0.08, 'sine', 0.09);
    this.tone(420, 620, 0.09, 'sine', 0.09, 0.09);
    this.noiseBurst(1100, 1.4, 0.12, 0.07);
  }

  public playEat() {
    this.noiseBurst(580, 1.0, 0.07, 0.14);
    this.noiseBurst(680, 1.1, 0.07, 0.12, 0.08);
  }

  public playEquip() {
    this.tone(460, 690, 0.055, 'triangle', 0.085);
    this.noiseBurst(2200, 2.4, 0.04, 0.05);
  }

  public playDrop() {
    this.tone(145, 72, 0.09, 'triangle', 0.11);
    this.noiseBurst(500, 1.1, 0.05, 0.07);
  }

  public playPickup() {
    this.tone(460, 740, 0.1, 'triangle', 0.11);
    this.tone(620, 920, 0.07, 'sine', 0.07, 0.04);
  }

  public playCraft() {
    this.tone(310, 465, 0.12, 'triangle', 0.12);
    this.tone(465, 620, 0.18, 'triangle', 0.11, 0.08);
    this.noiseBurst(1100, 1.6, 0.06, 0.08, 0.04);
  }

  public playDash() {
    this.noiseBurst(420, 0.7, 0.16, 0.19);
    this.tone(240, 95, 0.14, 'sine', 0.09);
  }

  public playGrowl() {
    this.tone(92, 54, 0.24, 'sawtooth', 0.14);
    this.noiseBurst(340, 1.2, 0.18, 0.1);
  }

  public playUiClick() {
    this.tone(540, 640, 0.04, 'triangle', 0.06);
  }

  public playHurt() {
    this.tone(150, 48, 0.24, 'sawtooth', 0.2);
    this.noiseBurst(320, 0.8, 0.14, 0.16);
  }

  public playSwing() {
    this.noiseBurst(900, 1.1, 0.09, 0.11);
    this.tone(280, 110, 0.08, 'sine', 0.075);
  }

  public playBird() {
    this.tone(1450, 1980, 0.11, 'sine', 0.032);
    this.tone(1820, 1340, 0.12, 'sine', 0.028, 0.11);
  }

  public playThunder() {
    this.tone(68, 28, 1.5, 'sawtooth', 0.24);
    this.noiseBurst(180, 0.6, 1.2, 0.22);
  }

  public playVictory() {
    this.tone(330, 330, 0.26, 'triangle', 0.14);
    this.tone(440, 440, 0.26, 'triangle', 0.14, 0.15);
    this.tone(554, 659, 0.45, 'triangle', 0.16, 0.3);
    this.tone(659, 880, 0.65, 'sine', 0.14, 0.5);
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

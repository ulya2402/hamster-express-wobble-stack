/**
 * Zero-asset Web Audio synthesizer & cozy 16-bar Sunny Delivery Town soundtrack.
 * Strictly obeys YouTube Playables mute state (ytAudioAllowed), user toggle (userMuted),
 * and lifecycle pause (paused).
 */
class SoundFXManager
{
    constructor ()
    {
        this.ctx = null;
        this.masterGain = null;
        this.bgmGain = null;
        this.noiseBuffer = null;
        this.ytAudioAllowed = true;
        this.userMuted = false;
        this.paused = false;
        this._bgmTimer = null;
        this._bgmActive = false;
        this._bgmStep = 0;
    }

    _ensureCtx ()
    {
        if (this.ctx)
        {
            return true;
        }

        const AudioCtx = (typeof window !== 'undefined')
            ? (window.AudioContext || window.webkitAudioContext)
            : null;

        if (!AudioCtx)
        {
            return false;
        }

        try
        {
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.isAudible() ? 0.36 : 0;
            this.masterGain.connect(this.ctx.destination);

            this.bgmGain = this.ctx.createGain();
            this.bgmGain.gain.value = 0.65;
            this.bgmGain.connect(this.masterGain);

            // Tiny cached white-noise buffer for soft toy hi-hat / shaker percussion
            const len = Math.floor(this.ctx.sampleRate * 0.045);
            const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++)
            {
                data[i] = (Math.random() * 2 - 1) * (1 - i / len);
            }
            this.noiseBuffer = buf;

            return true;
        }
        catch
        {
            return false;
        }
    }

    unlock ()
    {
        if (!this._ensureCtx())
        {
            return;
        }

        try
        {
            if (this.ctx.state === 'suspended' && this.isAudible())
            {
                this.ctx.resume().catch(() => {});
            }
        }
        catch
        {
            // Ignore browser autoplay restrictions
        }
    }

    isAudible ()
    {
        return Boolean(this.ytAudioAllowed && !this.userMuted && !this.paused);
    }

    setYouTubeAudioEnabled (enabled)
    {
        this.ytAudioAllowed = Boolean(enabled);
        this._syncGain();
    }

    setUserMuted (muted)
    {
        this.userMuted = Boolean(muted);
        this._syncGain();
    }

    setPaused (paused)
    {
        this.paused = Boolean(paused);
        this._syncGain();
    }

    _syncGain ()
    {
        if (!this.ctx || !this.masterGain)
        {
            return;
        }

        try
        {
            const now = this.ctx.currentTime;
            const target = this.isAudible() ? 0.36 : 0;
            this.masterGain.gain.setTargetAtTime(target, now, 0.02);

            if (this.paused || !this.ytAudioAllowed)
            {
                if (this.ctx.state === 'running')
                {
                    this.ctx.suspend().catch(() => {});
                }
            }
            else if (this.ctx.state === 'suspended')
            {
                this.ctx.resume().catch(() => {});
            }
        }
        catch
        {
            // Ignore audio state errors
        }
    }

    _tone (freq, duration = 0.1, type = 'triangle', vol = 0.25, slideTo = null, delay = 0, dest = null)
    {
        if (!this.isAudible() || !this._ensureCtx())
        {
            return;
        }

        try
        {
            if (this.ctx.state === 'suspended')
            {
                this.ctx.resume().catch(() => {});
            }

            const now = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            if (slideTo)
            {
                osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
            }

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(vol, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

            osc.connect(gain);
            gain.connect(dest || this.masterGain);

            osc.start(now);
            osc.stop(now + duration + 0.02);
        }
        catch
        {
            // Safe no-op if browser blocks playback
        }
    }

    _softKick ()
    {
        this._tone(112, 0.11, 'sine', 0.11, 46, 0, this.bgmGain);
    }

    _softShaker ()
    {
        if (!this.isAudible() || !this.ctx || !this.noiseBuffer) return;
        try
        {
            const now = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuffer;

            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(3400, now);
            bp.Q.setValueAtTime(1.1, now);

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.024, now + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

            src.connect(bp);
            bp.connect(g);
            g.connect(this.bgmGain);
            src.start(now);
        }
        catch {}
    }

    _warmChord (notes, duration = 1.24, vol = 0.028)
    {
        if (!this.isAudible() || !this.ctx || !notes) return;
        try
        {
            const now = this.ctx.currentTime;
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(980, now);

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(vol, now + 0.14);
            g.gain.setValueAtTime(vol * 0.85, now + Math.max(0.2, duration - 0.34));
            g.gain.exponentialRampToValueAtTime(0.001, now + duration);

            lp.connect(g);
            g.connect(this.bgmGain);

            for (let i = 0; i < notes.length; i++)
            {
                const osc = this.ctx.createOscillator();
                osc.type = i % 2 === 0 ? 'sine' : 'triangle';
                osc.frequency.setValueAtTime(notes[i], now);
                osc.connect(lp);
                osc.start(now);
                osc.stop(now + duration + 0.04);
            }
        }
        catch {}
    }

    _leadNote (freq, duration = 0.36, vol = 0.075, withEcho = true)
    {
        if (!this.isAudible() || !this.ctx) return;
        try
        {
            const playLayer = (delaySec, layerVol, cutoff) => {
                const now = this.ctx.currentTime + delaySec;
                const osc = this.ctx.createOscillator();
                const sub = this.ctx.createOscillator();
                const lp = this.ctx.createBiquadFilter();
                const g = this.ctx.createGain();
                const subGain = this.ctx.createGain();

                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now);
                sub.type = 'triangle';
                sub.frequency.setValueAtTime(freq, now);
                subGain.gain.setValueAtTime(0.35, now);

                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(cutoff, now);

                g.gain.setValueAtTime(0.001, now);
                g.gain.linearRampToValueAtTime(layerVol, now + 0.022);
                g.gain.setValueAtTime(layerVol * 0.78, now + Math.max(0.04, duration * 0.52));
                g.gain.exponentialRampToValueAtTime(0.001, now + duration);

                osc.connect(lp);
                sub.connect(subGain);
                subGain.connect(lp);
                lp.connect(g);
                g.connect(this.bgmGain);

                osc.start(now);
                sub.start(now);
                osc.stop(now + duration + 0.03);
                sub.stop(now + duration + 0.03);
            };

            playLayer(0, vol, 1450);
            if (withEcho)
            {
                playLayer(0.18, vol * 0.22, 1100);
            }
        }
        catch {}
    }

    playClick ()
    {
        this._tone(520, 0.06, 'triangle', 0.22, 680);
    }

    playCoin ()
    {
        this._tone(880, 0.07, 'sine', 0.24, 980, 0);
        this._tone(1320, 0.12, 'triangle', 0.22, 1360, 0.05);
    }

    playBump ()
    {
        this._tone(210, 0.13, 'triangle', 0.28, 390, 0);
        this._tone(330, 0.1, 'sine', 0.18, 440, 0.04);
    }

    playSplash ()
    {
        this._tone(480, 0.09, 'sine', 0.2, 220, 0);
        this._tone(640, 0.08, 'sine', 0.16, 300, 0.04);
    }

    playWind ()
    {
        this._tone(360, 0.18, 'sine', 0.15, 250, 0);
    }

    playFlipLaunch ()
    {
        this._tone(340, 0.16, 'triangle', 0.25, 720, 0);
        this._tone(510, 0.16, 'sine', 0.2, 960, 0.05);
    }

    playFlipCatch (combo = 1)
    {
        const boost = Math.min(6, Math.max(0, combo - 1)) * 55;
        this._tone(523 + boost, 0.09, 'triangle', 0.26, null, 0);
        this._tone(659 + boost, 0.09, 'triangle', 0.26, null, 0.06);
        this._tone(784 + boost, 0.18, 'sine', 0.28, null, 0.12);
    }

    playSave ()
    {
        this._tone(440, 0.08, 'triangle', 0.24, null, 0);
        this._tone(587, 0.08, 'triangle', 0.24, null, 0.06);
        this._tone(880, 0.15, 'sine', 0.26, null, 0.12);
    }

    playPickup ()
    {
        this._tone(523, 0.08, 'triangle', 0.24, null, 0);
        this._tone(659, 0.08, 'triangle', 0.24, null, 0.05);
        this._tone(1046, 0.18, 'triangle', 0.26, null, 0.1);
    }

    playGate ()
    {
        const notes = [523, 659, 784, 1046];
        notes.forEach((n, idx) => {
            this._tone(n, 0.14, 'triangle', 0.25, null, idx * 0.07);
        });
    }

    playTumble ()
    {
        this._tone(420, 0.12, 'sawtooth', 0.14, 210, 0);
        this._tone(280, 0.16, 'triangle', 0.2, 130, 0.08);
    }

    playGameOver ()
    {
        this._tone(440, 0.14, 'triangle', 0.24, 392, 0);
        this._tone(370, 0.14, 'triangle', 0.24, 330, 0.14);
        this._tone(294, 0.26, 'sine', 0.26, 220, 0.28);
    }

    playUnlock ()
    {
        const notes = [587, 740, 880, 1175];
        notes.forEach((n, idx) => {
            this._tone(n, 0.12, 'triangle', 0.24, null, idx * 0.06);
        });
    }

    playBananaSlip ()
    {
        this._tone(740, 0.12, 'sine', 0.24, 240, 0);
        this._tone(290, 0.14, 'triangle', 0.24, 920, 0.09);
        this._tone(640, 0.11, 'sine', 0.2, 320, 0.18);
    }

    playMimicReveal ()
    {
        this._tone(310, 0.09, 'sawtooth', 0.14, 520, 0);
        this._tone(540, 0.08, 'triangle', 0.22, 410, 0.07);
        this._tone(660, 0.11, 'triangle', 0.22, 480, 0.14);
    }

    playMimicChomp ()
    {
        this._tone(240, 0.08, 'sawtooth', 0.22, 95, 0);
        this._tone(160, 0.1, 'triangle', 0.26, 75, 0.05);
    }

    playMimicYeet ()
    {
        this._tone(420, 0.13, 'triangle', 0.24, 960, 0);
        this._tone(1046, 0.16, 'sine', 0.24, 1320, 0.09);
    }

    startBgm ()
    {
        if (this._bgmActive)
        {
            return;
        }

        this._bgmActive = true;
        this._bgmStep = 0;

        // 128-step (16-bar) Cozy Delivery Stroll Theme (~94 BPM, 160ms per 8th note)
        // Warm Royal Road (Fmaj7 -> G6 -> Em7 -> Am7 -> Dm7 -> G7 -> Cmaj7) A + B form
        const STEP_MS = 160;
        const lead = [
            // Bar 1-4 (A section): iconic sunny whistling motif
            659.3, 0, 784.0, 0, 880.0, 0, 784.0, 659.3,
            587.3, 0, 0, 659.3, 587.3, 0, 392.0, 0,
            493.9, 0, 523.3, 0, 659.3, 0, 587.3, 523.3,
            440.0, 0, 0, 523.3, 659.3, 0, 0, 0,
            // Bar 5-8 (A' section): gentle answer & turnaround
            587.3, 0, 659.3, 0, 698.5, 0, 659.3, 587.3,
            523.3, 0, 587.3, 0, 784.0, 0, 659.3, 0,
            523.3, 0, 0, 392.0, 440.0, 523.3, 659.3, 0,
            587.3, 0, 523.3, 0, 392.0, 0, 0, 0,
            // Bar 9-12 (B section): warm nostalgic chorus lift
            880.0, 0, 784.0, 659.3, 523.3, 0, 659.3, 0,
            784.0, 0, 659.3, 587.3, 523.3, 0, 587.3, 0,
            659.3, 0, 587.3, 523.3, 493.9, 0, 523.3, 659.3,
            440.0, 0, 0, 659.3, 784.0, 0, 0, 0,
            // Bar 13-16 (A'' section): serene sunset cadence home
            698.5, 0, 659.3, 587.3, 523.3, 0, 587.3, 0,
            659.3, 0, 587.3, 0, 493.9, 0, 587.3, 0,
            523.3, 0, 0, 0, 659.3, 0, 784.0, 0,
            659.3, 0, 587.3, 0, 523.3, 0, 0, 0
        ];

        // Slow warm maj7/m7 chord pads (one chord change per bar = 16 chords)
        const chords = [
            [174.6, 220.0, 261.6, 329.6], // Fmaj7
            [196.0, 246.9, 293.7, 329.6], // G6
            [164.8, 196.0, 246.9, 293.7], // Em7
            [220.0, 261.6, 329.6, 392.0], // Am7
            [146.8, 174.6, 220.0, 261.6], // Dm7
            [196.0, 246.9, 293.7, 349.2], // G7
            [130.8, 164.8, 196.0, 246.9], // Cmaj7
            [130.8, 164.8, 196.0, 233.1], // C7
            [174.6, 220.0, 261.6, 329.6], // Fmaj7
            [196.0, 246.9, 293.7, 329.6], // G6
            [164.8, 196.0, 246.9, 293.7], // Em7
            [220.0, 261.6, 329.6, 392.0], // Am7
            [146.8, 174.6, 220.0, 329.6], // Dm9
            [196.0, 246.9, 329.6, 349.2], // G13
            [130.8, 164.8, 196.0, 246.9], // Cmaj7
            [196.0, 246.9, 293.7, 329.6]  // G6 turnaround
        ];

        // Warm rounded sine bass on beats 1 & 3 (slot 0 root, slot 4 fifth)
        const bassRoots = [
            [174.6, 261.6], [196.0, 293.7], [164.8, 246.9], [220.0, 329.6],
            [146.8, 220.0], [196.0, 293.7], [130.8, 196.0], [130.8, 196.0],
            [174.6, 261.6], [196.0, 293.7], [164.8, 246.9], [220.0, 329.6],
            [146.8, 220.0], [196.0, 293.7], [130.8, 196.0], [196.0, 146.8]
        ];

        const tick = () => {
            if (!this._bgmActive)
            {
                return;
            }

            if (this.isAudible() && this.ctx && this.ctx.state === 'running')
            {
                const idx = this._bgmStep % lead.length;
                const barIdx = Math.floor(idx / 8);
                const beatSlot = idx % 8;

                // Expressive legato lead note scaled to upcoming rests
                if (lead[idx] > 0)
                {
                    let rests = 0;
                    for (let r = 1; r <= 3; r++)
                    {
                        if (lead[(idx + r) % lead.length] === 0)
                        {
                            rests++;
                        }
                        else
                        {
                            break;
                        }
                    }
                    const noteDur = 0.24 + rests * 0.14;
                    this._leadNote(lead[idx], noteDur, 0.072, rests >= 1);
                }

                // Warm chord pad swell once per bar
                if (beatSlot === 0)
                {
                    this._warmChord(chords[barIdx], 1.24, 0.028);
                    this._tone(bassRoots[barIdx][0], 0.48, 'sine', 0.11, null, 0, this.bgmGain);
                    this._softKick();
                }
                else if (beatSlot === 4)
                {
                    this._tone(bassRoots[barIdx][1], 0.42, 'sine', 0.085, null, 0, this.bgmGain);
                    this._softKick();
                }
                else if (beatSlot === 2 || beatSlot === 6)
                {
                    this._softShaker();
                }

                this._bgmStep++;
            }

            this._bgmTimer = setTimeout(tick, STEP_MS);
        };

        this._bgmTimer = setTimeout(tick, STEP_MS);
    }

    stopBgm ()
    {
        this._bgmActive = false;
        if (this._bgmTimer)
        {
            clearTimeout(this._bgmTimer);
            this._bgmTimer = null;
        }
    }
}

export const SoundFX = new SoundFXManager();

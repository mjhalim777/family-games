/* The host's sound: Christmas tunes as dance music, played by a small synthesizer, so there are no files to load.
   All tunes are far out of copyright: Jingle Bells (1857), Deck the Halls (traditional), Good King Wenceslas (traditional). */
const Music = (() => {
    'use strict';
    // One text per bar: notes with their length in sixteenths (16 in a bar), '-' is a rest. chords: one per bar, or two with a slash.
    const TUNES = [
        { name: 'Jingle Bells',
            notes: ['E5 4 E5 4 E5 8', 'E5 4 E5 4 E5 8', 'E5 4 G5 4 C5 6 D5 2', 'E5 16', 'F5 4 F5 4 F5 6 F5 2', 'F5 4 E5 4 E5 4 E5 2 E5 2', 'E5 4 D5 4 D5 4 E5 4', 'D5 8 G5 8',
                'E5 4 E5 4 E5 8', 'E5 4 E5 4 E5 8', 'E5 4 G5 4 C5 6 D5 2', 'E5 16', 'F5 4 F5 4 F5 6 F5 2', 'F5 4 E5 4 E5 4 E5 2 E5 2', 'G5 4 G5 4 F5 4 D5 4', 'C5 16'],
            chords: 'C C C C F C D G C C C C F C G C' },
        { name: 'Deck the Halls',
            notes: ['G5 6 F5 2 E5 4 D5 4', 'C5 4 D5 4 E5 4 C5 4', 'D5 2 E5 2 F5 2 D5 2 E5 6 D5 2', 'C5 4 B4 4 C5 8', 'G5 6 F5 2 E5 4 D5 4', 'C5 4 D5 4 E5 4 C5 4', 'D5 2 E5 2 F5 2 D5 2 E5 6 D5 2', 'C5 4 B4 4 C5 8',
                'D5 6 E5 2 F5 4 D5 4', 'E5 6 F5 2 G5 4 D5 4', 'E5 2 F#5 2 G5 4 A5 2 B5 2 C6 4', 'B5 4 A5 4 G5 8', 'G5 6 F5 2 E5 4 D5 4', 'C5 4 D5 4 E5 4 C5 4', 'A5 2 A5 2 A5 2 A5 2 G5 6 F5 2', 'E5 4 D5 4 C5 8'],
            chords: 'C C G/C G/C C C G/C G/C G C/G C D/G C C F/C G/C' },
        { name: 'Good King Wenceslas',
            notes: ['C5 4 C5 4 C5 4 D5 4', 'C5 4 C5 4 G4 8', 'A4 4 G4 4 A4 4 B4 4', 'C5 8 C5 8', 'C5 4 C5 4 C5 4 D5 4', 'C5 4 C5 4 G4 8', 'A4 4 G4 4 A4 4 B4 4', 'C5 8 C5 8',
                'G5 4 F5 4 E5 4 D5 4', 'E5 4 D5 4 C5 8', 'A4 4 G4 4 A4 4 B4 4', 'C5 8 C5 8', 'G4 4 G4 4 A4 4 B4 4', 'C5 4 C5 4 D5 8', 'G5 4 F5 4 E5 4 D5 4', 'C5 8 F5 8', 'C5 16', '- 16'],
            chords: 'C C F/G C C C F/G C C/G C F/G C C/G C/G C/G C/F C G' },
    ].map((t) => {
        const lead = {};
        t.notes.forEach((bar, b) => { let at = b * 16; const p = bar.split(' '); for (let i = 0; i < p.length; i += 2) { if (p[i] !== '-') lead[at] = [p[i], +p[i + 1]]; at += +p[i + 1]; } });
        return { name: t.name, bars: t.notes.length, lead, chords: t.chords.split(' ').flatMap((c) => { const [a, b = a] = c.split('/'); return [a, b]; }) };
    });
    const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const hz = (note, octave = +note.slice(-1)) => 440 * 2 ** ((NAMES.indexOf(note.replace(/\d$/, '')) - 9) / 12 + octave - 4);
    // the bass per sixteenth: 0 rest (room for the drum), 1 the root, 2 an octave higher
    const BASS = [0, 0, 1, 1, 0, 1, 2, 1, 0, 0, 1, 1, 0, 2, 1, 2];

    /** The instruments, playing into `out`. Works for a live and for an offline context. */
    function band(ctx, out) {
        const noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate), data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const pump = ctx.createGain();   // everything but the drums steps back at every beat: that is what makes it bounce
        pump.connect(out);
        const fade = (to, at, vol, sec) => { const g = ctx.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + sec); g.connect(to); return g; };
        const osc = (to, type, f, at, sec, detune = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.detune.value = detune; o.connect(to); o.start(at); o.stop(at + sec); return o; };
        const filter = (to, type, f, q = 0.7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
        const hiss = (at, sec, vol, type, f, q) => { const s = ctx.createBufferSource(); s.buffer = noise; s.connect(filter(fade(out, at, vol, sec), type, f, q)); s.start(at, Math.random() * 0.2, sec); };

        const kick = (at) => {
            osc(fade(out, at, 0.95, 0.34), 'sine', 160, at, 0.36).frequency.exponentialRampToValueAtTime(47, at + 0.09);
            hiss(at, 0.02, 0.25, 'highpass', 2500);
            pump.gain.setValueAtTime(0.3, at); pump.gain.linearRampToValueAtTime(1, at + 0.2);
        };
        const clap = (at, vol = 0.5) => { for (const d of [0, 0.012, 0.024]) hiss(at + d, d ? 0.16 : 0.03, vol, 'bandpass', 1700, 1.1); };
        const hat = (at, vol) => hiss(at, 0.05, vol, 'highpass', 8000);
        const sleigh = (at) => { for (const f of [5200, 6700, 8100]) osc(fade(out, at, 0.022, 0.09), 'triangle', f, at, 0.1); };
        const bass = (at, f, sec) => {
            osc(fade(pump, at, 0.62, sec * 1.3), 'sine', f, at, sec * 1.3);   // felt on big speakers
            const low = filter(fade(pump, at, 0.42, sec * 1.2), 'lowpass', 900, 5);   // heard on small ones
            low.frequency.setValueAtTime(1100, at); low.frequency.exponentialRampToValueAtTime(180, at + sec);
            osc(low, 'sawtooth', f, at, sec * 1.2); osc(low, 'sawtooth', f * 2, at, sec * 1.2, 7);
        };
        const stab = (at, root) => { const to = filter(fade(pump, at, 0.09, 0.2), 'lowpass', 2600); for (const r of [1, 2 ** (4 / 12), 2 ** (7 / 12)]) for (const d of [-9, 9]) osc(to, 'sawtooth', root * r, at, 0.22, d); };
        const lead = (at, f, sec) => {
            const g = ctx.createGain(), len = Math.min(sec, 0.9);
            g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.24, at + 0.008); g.gain.setValueAtTime(0.24, at + len * 0.55); g.gain.exponentialRampToValueAtTime(0.001, at + len * 0.95);
            g.connect(pump);
            const to = filter(g, 'lowpass', 4200);
            osc(to, 'square', f, at, len, -6); osc(to, 'sawtooth', f, at, len, 6);
            osc(fade(pump, at, 0.13, 0.5), 'sine', f * 2, at, 0.5);   // a bell on top
        };

        /** Plays sixteenth number `n` of the tune at time `at`; `len` is the length of a sixteenth. */
        return (tune, n, at, len) => {
            const s = n % 16, bar = Math.floor(n / 16), chord = tune.chords[bar * 2 + (s >= 8 ? 1 : 0)], fill = bar % 8 === 7 && s >= 8;
            if (s % 4 === 0) kick(at);
            if (s % 8 === 4) clap(at);
            if (fill && s % 2 === 1) clap(at, 0.12 + 0.03 * (s - 8));
            if (s % 4 === 2) hat(at, 0.45); else if (s % 2) hat(at, 0.15);
            if (s % 2 === 0) sleigh(at);
            const root = hz(chord, NAMES.indexOf(chord) >= 4 ? 1 : 2);   // 41 to 78 Hz
            if (BASS[s]) bass(at, root * BASS[s], len);
            if (s % 4 === 2) stab(at, hz(chord, 4));
            const note = tune.lead[n];
            if (note) lead(at, hz(note[0]), note[1] * len);
        };
    }

    /** The way out: loud, but never over the limit, where speakers crackle. */
    function desk(ctx) {
        const press = ctx.createDynamicsCompressor(), half = ctx.createGain(), round = ctx.createWaveShaper();
        press.threshold.value = -10; press.ratio.value = 8; press.attack.value = 0.004; press.release.value = 0.12;
        half.gain.value = 0.45;
        round.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.92 * Math.tanh(2 * (i / 1024 - 1)));   // bends peaks instead of cutting them
        press.connect(half).connect(round).connect(ctx.destination);
        return press;
    }

    const LEVELS = { full: [0.85, 18000], soft: [0.4, 700] };   // volume, and how much of the high notes: soft sounds like the party next door
    let ctx = null, master = null, bus = null, tone = null, timer = null, turn = -1, level = '', speed = 126;
    function on() {
        if (!ctx) {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            master = desk(ctx);
        }
        ctx.resume();
    }
    /** Starts the next tune, or only changes the level and the speed (beats per minute) of the one that plays. */
    function play(how = 'full', bpm = 126) {
        if (!ctx) return;
        const [vol, bright] = LEVELS[how];
        speed = bpm;
        if (!timer) {
            bus = ctx.createGain(); bus.gain.value = vol;
            tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = bright;
            tone.connect(bus).connect(master);
            const strike = band(ctx, tone);
            let n = 0, at = ctx.currentTime + 0.03;
            turn = (turn + 1) % TUNES.length;
            const ahead = () => {   // notes are set a little ahead, so that a busy browser does not stumble
                if (at < ctx.currentTime) at = ctx.currentTime + 0.03;
                const len = 15 / speed;
                while (at < ctx.currentTime + 0.2) {
                    strike(TUNES[turn], n, at, len);
                    at += len;
                    if (++n === TUNES[turn].bars * 16) { n = 0; turn = (turn + 1) % TUNES.length; }
                }
            };
            ahead(); timer = setInterval(ahead, 50);
        } else if (how !== level) {
            bus.gain.setTargetAtTime(vol, ctx.currentTime, 0.15); tone.frequency.setTargetAtTime(bright, ctx.currentTime, 0.15);
        }
        level = how;
    }
    const beep = (f, sec, type = 'triangle', vol = 0.3) => {
        if (!ctx) return;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + sec);
        o.connect(g).connect(master); o.start(); o.stop(ctx.currentTime + sec);
    };
    /** Silence at once, also for the notes already set. */
    function stop(buzz) {
        if (!timer) return;
        clearInterval(timer); timer = null;
        const old = bus;
        old.gain.cancelScheduledValues(ctx.currentTime); old.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
        setTimeout(() => old.disconnect(), 80);
        if (buzz) beep(110, 0.7, 'sawtooth', 0.4);
    }
    return {
        on, play, stop, band, desk, TUNES,
        get ready() { return ctx?.state === 'running'; },
        get playing() { return timer ? level : ''; },
        tick(high) { beep(high ? 1047 : 523, 0.2); },
        fanfare(text) {
            [523, 659, 784, 1047, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, i === 5 ? 1 : 0.25), i * 160));
            setTimeout(() => { try { speechSynthesis.speak(new SpeechSynthesisUtterance(text)); } catch (e) { /* no voice on this device */ } }, 1500);
        },
    };
})();

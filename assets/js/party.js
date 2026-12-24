/* The party page: #host makes a game (big screen), #CODE plays it (each phone). Rounds and timing: party-core.js. */
(() => {
    'use strict';
    const app = $('app');
    const SYNC_LIMIT = 1500;    // a device clock further off than this is corrected with the web server's
    const GRACE = 1200;         // freeze: time to come to rest, and for phones that run a little behind the music
    const DANCE_MIN = 1.0;      // freeze: average movement (m/s2) that counts as dancing
    let offset = 0;
    const now = () => Date.now() + offset;
    let screen = null;          // the running screen's update function, called 20 times a second

    async function syncClock() {
        try {
            const sent = Date.now(), r = await fetch('party.html', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(4000) }), got = Date.now();
            const server = Date.parse(r.headers.get('Date')) + 500;   // the header has whole seconds
            const diff = server - (sent + got) / 2;
            offset = Math.abs(diff) > SYNC_LIMIT ? diff : 0;
        } catch (e) { /* offline: the device's own clock */ }
    }
    const keepAwake = () => navigator.wakeLock?.request('screen').catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden && screen) keepAwake(); });

    const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    /** Full-screen view. `tone`: go, stop, wait, out, win. The bar shows the time left of a step. */
    function stage(tone, html, key) {
        if (app.dataset.key === key) return false;
        app.dataset.key = key;
        app.className = 'stage ' + tone;
        app.innerHTML = html;
        return true;
    }
    const bar = '<div class="bar"><i></i></div>';
    function moveBar(step, t) {
        const i = app.querySelector('.bar i');
        if (i) i.style.width = `${Math.max(0, 100 * (step.end - t) / (step.end - step.at))}%`;
    }
    /** A button that asks once more, without a pop-up that would stop the game. */
    function twoTaps(selector, again, act) {
        const b = app.querySelector(selector);
        if (!b) return;
        const text = b.textContent;
        let armed = false;
        b.addEventListener('click', () => {
            if (armed) return act();
            armed = true; b.textContent = again;
            setTimeout(() => { armed = false; b.textContent = text; }, 3000);
        });
    }

    // ---------- start page and host

    function plain(html) { screen = null; app.dataset.key = ''; app.className = 'card game-panel'; app.innerHTML = html; }

    function home(error = '') {
        plain(`<h1>🎄 Party games</h1>
            <p class="hint">Everyone plays on their own phone. Last one left wins!</p>
            <form id="join" class="actions"><input type="text" id="code" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code" aria-label="Game code">
            <button class="btn">Join</button></form>
            <p class="status lose" role="alert"></p>
            <div class="actions"><a class="btn btn-secondary" href="#host">Host a game</a></div>`);
        app.querySelector('[role=alert]').textContent = error;
        $('join').addEventListener('submit', (e) => {
            e.preventDefault();
            const g = Party.decode($('code').value, now());
            if (!g) return home('That code is not right. It has 5 letters or numbers: check it on the big screen.');
            location.hash = g.code;
        });
    }

    function hostForm() {
        plain(`<h1>🎅 Host a game</h1><p class="hint">Use a laptop, TV or tablet that everyone can see and hear.</p>
            <form id="host"><div class="picks">${Party.GAMES.map((g, i) => `<label><input type="radio" name="game" value="${g.id}" ${i ? '' : 'checked'}>
                <span><b>${g.icon} ${g.name}</b>${g.how}</span></label>`).join('')}</div>
            <div class="actions"><select id="wait" aria-label="Time to join">${[1, 2, 3, 5, 10].map((m) => `<option value="${m}" ${m === 2 ? 'selected' : ''}>Starts in ${m} minute${m > 1 ? 's' : ''}</option>`).join('')}</select>
            <button class="btn">Show the code</button></div></form>`);
        $('host').addEventListener('submit', async (e) => {
            e.preventDefault();
            music.on();
            const game = new FormData(e.target).get('game'), wait = $('wait').value * 60000;
            e.target.querySelector('.btn').disabled = true;
            await syncClock();
            location.hash = 'host-' + Party.encode(game, now() + wait);
        });
    }

    /** "Jingle Bells" (1857) while people dance, a low buzz when they must freeze. */
    const music = (() => {
        const TUNE = 'E4 E4 E8 E4 E4 E8 E4 G4 C6 D2 E9 F4 F4 F6 F2 F4 E4 E4 E2 E2 E4 D4 D4 E4 D8 G8'.split(' ');
        const HZ = { C: 523.3, D: 587.3, E: 659.3, F: 698.5, G: 784 };
        let ctx = null, timer = null, pos = 0;
        const beep = (hz, sec, type = 'triangle', vol = 0.25) => {
            if (!ctx) return;
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.type = type; o.frequency.value = hz;
            g.gain.setValueAtTime(vol, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + sec);
            o.connect(g).connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + sec);
        };
        const next = () => { const [n, len] = TUNE[pos++ % TUNE.length], ms = len * 60; beep(HZ[n], ms / 1000); beep(HZ[n] / 2, ms / 1000, 'sine', 0.2); timer = setTimeout(next, ms); };
        return {
            on() { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); },
            get ready() { return ctx?.state === 'running'; },
            play() { if (!timer) { pos = 0; next(); } },
            stop(buzz) { if (!timer) return; clearTimeout(timer); timer = null; if (buzz) beep(110, 0.7, 'sawtooth', 0.35); },
            tick(high) { beep(high ? 1047 : 523, 0.2); },
        };
    })();

    function hostScreen({ code, game, start }) {
        const list = Party.rounds(game.id, code), link = location.href.split('#')[0] + '#' + code;
        const foot = `<div class="foot"><span>${game.icon} ${game.name} · code ${code}</span><button type="button" id="sound">🔊 Turn on sound</button><button type="button" id="again">New game</button></div>`;
        let ticked = 0;
        const view = (tone, html, key) => {
            if (!stage(tone, html + foot, key)) return;
            twoTaps('#again', 'Stop this one? Tap again', () => { music.stop(); location.hash = 'host'; });
            $('sound').addEventListener('click', () => music.on());
        };
        const texts = (r, step) => {
            const a = step.name === 'answer';
            if (game.id === 'freeze') return step.name === 'dance' ? ['go', '<div class="huge">🕺💃</div><h1>Dance!</h1>'] : ['stop', '<div class="huge">⛄</div><h1>Freeze!</h1>'];
            if (game.id === 'coal') return a ? ['stop', `<div class="huge">${Party.PRESENTS[r.coal]}</div><h1>had the coal!</h1><p>Picked it? You are out.</p>`]
                : ['wait', `<div class="huge">${Party.PRESENTS.join(' ')}</div><h1>Pick a present</h1><p>One of them hides coal.</p>`];
            if (game.id === 'quick') return [a ? 'stop' : 'go', `<h1>${a ? 'Time!' : step.name === 'ready' ? 'Find this one' : 'Tap it!'}</h1><div class="huge">${r.target}</div>`];
            return a ? ['stop', `<h1>${r.truth ? '✅ True!' : '❌ False!'}</h1><p>${r.text}</p><p>${r.why}</p>`] : ['wait', `<h1>${r.text}</h1><p>True or false?</p>`];
        };
        screen = () => {
            const t = now() - start, cur = Party.at(list, t);
            if (t < 0) {
                view('wait lobby', `<div class="qr">${qr(link)}</div><div><h1>${game.icon} ${game.name}</h1><p>${game.how}</p>
                    <p>Scan, or open<br><b>${link.replace(/^https?:\/\//, '').split('#')[0]}</b><br>and type</p><div class="code">${code}</div><p>Starts in <b id="left"></b></p></div>`, 'lobby');
                $('left').textContent = clock(-t);
                const s = Math.ceil(-t / 1000);
                if (s <= 5 && s !== ticked) { ticked = s; music.tick(false); }
            } else if (cur) {
                const { round, step } = cur, [tone, html] = texts(round, step), key = `${round.n} ${step.name}`;
                if (app.dataset.key !== key && game.id !== 'freeze') music.tick(step.name === 'ask');
                view(tone, `<p class="round">Round ${round.n}</p>${html}${game.id === 'freeze' ? '' : bar}`, key);
                moveBar(step, t);
                if (step.name === 'dance') music.play(); else music.stop(true);
            } else {
                music.stop();
                view('win', '<div class="huge">🏆</div><h1>That was the last round!</h1><p>Still in? Come to the front with your phone.</p>', 'end');
            }
            $('sound').hidden = music.ready;
        };
    }
    function qr(text) {
        const q = qrcode(0, 'M');
        q.addData(text); q.make();
        return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
    }

    // ---------- the movement sensor (Freeze!)

    const motion = { seen: false, listener: null };
    async function motionOn() {
        if (typeof DeviceMotionEvent === 'undefined') return false;
        if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission().catch(() => 'denied') !== 'granted') return false;   // iPhone asks
        if (!motion.listener) {
            let slow = null;
            motion.listener = (e) => {
                let a = e.acceleration;
                if (!a || a.x === null) {   // only a reading with gravity in it: take the slow part away
                    const g = e.accelerationIncludingGravity;
                    if (!g || g.x === null) return;
                    slow = slow ? { x: slow.x * 0.8 + g.x * 0.2, y: slow.y * 0.8 + g.y * 0.2, z: slow.z * 0.8 + g.z * 0.2 } : { x: g.x, y: g.y, z: g.z };
                    a = { x: g.x - slow.x, y: g.y - slow.y, z: g.z - slow.z };
                }
                motion.seen = true;
                motion.felt?.(Math.hypot(a.x, a.y, a.z));
            };
            addEventListener('devicemotion', motion.listener);
        }
        for (let i = 0; i < 15 && !motion.seen; i++) await new Promise((r) => setTimeout(r, 100));
        return motion.seen;
    }

    // ---------- a player's phone

    function joinPage({ code, game, start }) {
        const left = start - now();
        if (left < -3600000 || left > 3600000) return home(`No game starts soon with the code ${code}. Check it with the host.`);
        if (left <= 0) return plain(`<h1>🙈 Too late</h1><p class="status">${game.name} has already started. Join the next one!</p><div class="actions"><a class="btn" href="#">OK</a></div>`);
        plain(`<h1>${game.icon} ${game.name}</h1><p>${game.how}</p><p class="status lose" role="alert"></p>
            <div class="actions"><button class="btn big" type="button" id="in">I'm in!</button></div><p class="hint">Starts in <b id="left"></b></p>`);
        $('in').addEventListener('click', async () => {
            $('in').disabled = true;
            if (game.id === 'freeze' && !await motionOn()) {
                app.querySelector('[role=alert]').textContent = 'This phone does not share its movement with this page. Allow it when asked, or open the link in Safari or Chrome itself (not inside Messenger or Facebook).';
                $('in').disabled = false;
                return;
            }
            if (now() >= start) return route();
            play({ code, game, start }, { code, judged: 0, out: null, why: '', won: false, picks: {} });
        });
        screen = () => { if (now() >= start && !$('in').disabled) return route(); $('left').textContent = clock(start - now()); };
    }

    function play({ code, game, start }, me) {
        const list = Party.rounds(game.id, code), mine = Party.random(code + Math.random());   // my own order of the pictures
        const save = () => store.save('party', me);
        const loadedAt = now() - start;
        let dance = { n: 0, sum: 0, count: 0 }, hits = 0;
        save(); keepAwake();

        const out = (round, why) => {
            if (me.out || me.won) return;
            me.out = round.n; me.why = why; save();
            navigator.vibrate?.([200, 100, 400]);
        };
        /** Rounds whose answer time has come, one after the other (also those that passed while the phone was asleep). */
        const judge = (t) => {
            for (const r of list) {
                const end = r.steps.at(-1);
                if (r.n <= me.judged || t < end.at) continue;
                me.judged = r.n; save();
                if (me.out) continue;
                const pick = me.picks[r.n];
                if (game.id === 'freeze') {
                    if (loadedAt > r.at) continue;   // the page was opened again during this dance
                    if (dance.n !== r.n || !dance.count || dance.sum / dance.count < DANCE_MIN) out(r, 'You did not dance!');
                } else if (pick === undefined) out(r, 'Too late!');
                else if (game.id === 'coal' && pick === r.coal) out(r, 'You got the coal!');
                else if (game.id === 'quick' && pick !== r.target) out(r, 'Wrong one!');
                else if (game.id === 'quiz' && pick !== r.truth) out(r, `It is ${r.truth}. ${r.why}`);
            }
        };
        motion.felt = (m) => {
            const t = now() - start, cur = Party.at(list, t);
            if (!cur || me.out || me.won || game.id !== 'freeze') return;
            const { round, step } = cur;
            if (step.name === 'dance') {
                if (dance.n !== round.n) { dance = { n: round.n, sum: 0, count: 0 }; hits = 0; }
                if (t > step.at + 1000) { dance.sum += m; dance.count++; }
            } else if (t > step.at + GRACE && t < step.end - 200 && round.n > (me.back || 0)) {
                hits = m > round.limit ? hits + 1 : Math.max(0, hits - 1);
                if (hits >= 3) out(round, 'You moved!');
            }
        };

        const safe = (r, text) => ['go', `<div class="huge">✅</div><h1>Still in!</h1><p>${text}</p><button type="button" id="last">I am the last one left</button>`];
        const options = (r, list, cls) => `<div class="${cls}">${list.map(([v, label]) => `<button type="button" data-v="${v}">${label}</button>`).join('')}</div>`;
        const pickHandlers = (r, read, final) => app.querySelectorAll('[data-v]').forEach((b) => {
            const mark = () => b.setAttribute('aria-pressed', String(me.picks[r.n]) === String(read(b.dataset.v)));
            mark();
            b.addEventListener('click', () => {
                if (final && me.picks[r.n] !== undefined) return;
                me.picks[r.n] = read(b.dataset.v); save();
                app.querySelectorAll('[data-v]').forEach((o) => o.setAttribute('aria-pressed', o === b));
                if (final) app.querySelectorAll('[data-v]').forEach((o) => { o.disabled = true; });
                navigator.vibrate?.(30);
            });
        });

        screen = () => {
            const t = now() - start;
            judge(t);
            if (me.won) {
                stage('win', `<div class="huge">🏆</div><h1>Winner!</h1><p>${game.icon} ${game.name}</p><p id="stamp"></p><a href="#">Done</a>`, 'won');
                $('stamp').textContent = `${code} · ${new Date(now()).toLocaleTimeString()}`;   // it moves: a picture of this screen does not
                return;
            }
            const cur = Party.at(list, t);
            if (me.out) {
                if (stage('out', `<div class="huge">❌</div><h1>Out!</h1><p>Round ${me.out}. ${me.why}</p>${cur ? '<button type="button" id="back">The host says I am back in</button>' : ''}<a href="#">Leave</a>`, `out ${me.out} ${!!cur}`)) {
                    twoTaps('#back', 'Did the host say so? Tap again', () => {
                        const c = Party.at(list, now() - start);
                        if (!c) return;
                        me.out = null; me.judged = me.back = c.round.n; save();   // from the next round on
                    });
                }
                return;
            }
            if (t < 0) {
                const asleep = game.id === 'freeze' && !motion.listener;   // the page was reloaded: the sensor needs a new tap
                if (stage('wait', `<div class="huge">${game.icon}</div><h1>You are in!</h1><p>${game.how}</p><div class="code" id="left"></div><p>Keep this page open.</p>${asleep ? '<button type="button" id="sensor">Tap to go on playing</button>' : ''}`, 'lobby' + asleep)) $('sensor')?.addEventListener('click', motionOn);
                $('left').textContent = clock(-t);
                return;
            }
            if (!cur) return void stage('win', '<div class="huge">🏆</div><h1>You survived every round!</h1><p>Go to the host, and take your phone.</p><a href="#">Done</a>', 'end');

            const { round: r, step } = cur, key = `${r.n} ${step.name}`, head = `<p class="round">Round ${r.n}</p>`;
            if (step.name !== 'answer' && r.n <= (me.back || 0)) return void stage('wait', `${head}<h1>Back in!</h1><p>You play again from the next round.</p>`, 'back');
            if (game.id === 'freeze') {
                const lost = !motion.listener ? '<button type="button" id="sensor">Tap to go on playing</button>' : '';
                const d = step.name === 'dance';
                if (stage(d ? 'go' : 'stop', head + (d ? '<div class="huge">🕺💃</div><h1>Dance!</h1>' : '<div class="huge">⛄</div><h1>Freeze!</h1>')
                    + (lost || (d ? '<button type="button" id="last">I am the last one left</button>' : '')), key + !!lost)) $('sensor')?.addEventListener('click', motionOn);
            } else if (step.name === 'answer') {
                const [tone, html] = safe(r, game.id === 'coal' ? `The coal was in ${Party.PRESENTS[r.coal]}` : game.id === 'quiz' ? `${r.truth ? 'True' : 'False'}! ${r.why}` : 'Next one is faster.');
                stage(tone, head + html, key);
            } else if (game.id === 'coal') {
                if (stage('wait', `${head}<h1>Pick a present</h1>${options(r, Party.PRESENTS.map((p, i) => [i, p]), 'choices')}<p>One of them hides coal.</p>${bar}`, key)) pickHandlers(r, Number, false);
            } else if (game.id === 'quiz') {
                if (stage('wait', `${head}<h1 class="question">${r.text}</h1>${options(r, [[true, 'True'], [false, 'False']], 'choices words')}${bar}`, key)) pickHandlers(r, (v) => v === 'true', false);
            } else if (step.name === 'ready') {
                stage('wait', `${head}<h1>Find</h1><div class="huge">${r.target}</div>`, key);
            } else {
                const others = Party.shuffle(Party.PICTURES.filter((p) => p !== r.target), mine).slice(0, r.cells - 1);
                if (stage('wait', `${head}${options(r, Party.shuffle([r.target, ...others], mine).map((p) => [p, p]), r.cells > 9 ? 'grid4' : 'grid3')}${bar}`, key)) pickHandlers(r, String, true);
            }
            moveBar(step, t);
            const last = $('last');
            if (last && !last.dataset.on) { last.dataset.on = '1'; twoTaps('#last', 'Really the last one? Tap again', () => { me.won = true; save(); }); }
        };
    }

    // ---------- which page

    async function route() {
        const hash = decodeURIComponent(location.hash.slice(1));
        screen = null; music.stop(); motion.felt = null;
        if (!hash) return home();
        if (hash === 'host') return hostForm();
        await syncClock();
        if (decodeURIComponent(location.hash.slice(1)) !== hash) return;   // left meanwhile
        const host = hash.startsWith('host-'), g = Party.decode(host ? hash.slice(5) : hash, now());
        if (!g) return home('That code is not right. It has 5 letters or numbers: check it on the big screen.');
        if (host) { hostScreen(g); keepAwake(); return; }
        const me = store.load('party', (v) => v.code === g.code && v.picks && Number.isInteger(v.judged));
        if (me && Math.abs(now() - g.start) < 3600000) play(g, me); else joinPage(g);   // the page was closed or reloaded: go on
    }
    addEventListener('hashchange', route);
    setInterval(() => screen?.(), 50);
    route();
})();

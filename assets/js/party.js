/* The party page: #host makes a game (big screen), #CODE plays it (each phone). Rounds and timing: party-core.js. */
(() => {
    'use strict';
    const app = $('app');
    const SYNC_LIMIT = 1500;    // a device clock further off than this is corrected with the web server's
    const GONE = 30000;         // a phone not heard for so long is no longer counted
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

    const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    /** "Ana, Ben, Carl and 4 more", safe to use as html. */
    const names = (list, most = 8) => list.slice(0, most).map(esc).join(', ') + (list.length > most ? ` and ${list.length - most} more` : '');
    const people = (n) => `${n} player${n === 1 ? '' : 's'}`;
    const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const early = new Map();   // code: when it really starts, because the host tapped "Start now" before the time in the code
    const setEarly = (code, start, state) => { const at = state?.begin; if (Number.isFinite(at) && at < start && at > start - 7200000) early.set(code, at); return early.get(code) ?? start; };
    const LONG = 11 * 60000;   // longer than any countdown to choose: the host starts by hand
    // A room is the first game's code. The host may go on to other games in it: each has its own code, which nobody needs to see,
    // and `next` in the state of the first and of the last game leads there. `room` and `g` below: { code, game, start }.
    const ROOM_AGE = 3.5 * 3600000;   // codes repeat after 8:40 hours, so an old room gets the code of its next game
    const nextOf = (state, code) => { const g = state?.next && Party.decode(state.next, now()); return g && g.code !== code ? g : null; };
    /** The game that is on in the room now, and its state (fails without internet). */
    async function current(g) {
        for (let i = 0; ; i++) {
            const state = await Live.get(Live.path(g.code, g.start) + '/state'), next = i < 50 && nextOf(state, g.code);
            if (!next) { setEarly(g.code, g.start, state); return g; }
            g = next;
        }
    }
    const spaced = (code) => `${code.slice(0, 3)} ${code.slice(3)}`;
    /** Full-screen view. `tone`: go, stop, wait, out, win. The bar shows the time left of a step. */
    function stage(tone, html, key) {
        if (app.dataset.key === key) return false;
        app.dataset.key = key;
        app.className = 'stage ' + tone;
        app.innerHTML = html;
        return true;
    }
    const bar = '<div class="bar"><i></i></div>', LEVEL = '<div class="level"><i></i></div>';
    const LAST = '<button type="button" id="last">I am the last one left</button>', WAKE = '<button type="button" id="sensor">Tap to go on playing</button>', TURN_ON = '<button type="button" class="begin" id="sensor">👆 Tap here to play</button>';   // the movement sensor needs a tap
    function moveBar(step, t) {
        const i = app.querySelector('.bar i');
        if (i) i.style.width = `${Math.max(0, 100 * (step.end - t) / (step.end - step.at))}%`;
    }
    /** The tutorial while everybody waits: its steps one after the other; all of them once more in the last 8 seconds. */
    const TEACH = '<div class="teach"></div>', LAST_LOOK = 8000;
    function teach(game, t) {
        const box = app.querySelector('.teach'), steps = Party.STEPS[game.id], n = steps.length;
        const i = Math.min(n - 1, t > -LAST_LOOK ? Math.floor((t + LAST_LOOK) * n / LAST_LOOK) : Math.floor(now() / 3000) % n);
        if (box.dataset.i === String(i)) return;
        box.dataset.i = i;
        box.innerHTML = `<span>${steps[i][0]}</span><b>${steps[i][1]}</b>`;
    }
    /** In round 1: what to do now. The delay keeps the flashing even when the page is drawn again. */
    const hint = (game, round, step) => {
        const s = round.n === 1 && Party.STEPS[game.id].find((x) => x[2] === step.name);
        return s ? `<p class="now" style="animation-delay:-${Math.floor(now() % 1000)}ms">${s[0]} ${s[1]}</p>` : '';
    };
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
            <form id="join" class="actions"><input type="text" id="code" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="6 numbers" aria-label="Game code">
            <button class="btn">Join</button></form>
            <p class="status lose" role="alert"></p>
            <div class="actions"><a class="btn btn-secondary" href="#host">Host a game</a></div>`);
        app.querySelector('[role=alert]').textContent = error;
        $('join').addEventListener('submit', (e) => {
            e.preventDefault();
            const g = Party.decode($('code').value, now());
            if (!g) return home('That code is not right. It has 6 numbers: check them on the big screen.');
            location.hash = g.code;
        });
    }

    const used = new Set();   // codes of this page, so that two games in a room never share one
    /** The choice of a game. `inRoom`: { room, live, start }, for the next game of a room: the players stay. */
    function hostForm(inRoom) {
        plain(`${inRoom ? `<h1>🎅 Next game</h1><p class="hint">Room ${spaced(inRoom.room.code)}: everybody who has joined stays in.</p>` : '<h1>🎅 Host a game</h1><p class="hint">Use a laptop, TV or tablet that everyone can see and hear.</p>'}
            <form id="host"><fieldset class="picks"><label><input type="radio" name="game" value="any" ${inRoom ? 'checked' : ''}><span><b>🎁 Surprise me</b>Any game that works without the movement sensor.</span></label></fieldset>${Object.entries(Party.KINDS).map(([kind, title]) => `<fieldset class="picks"><legend>${title}</legend>${Party.GAMES.filter((g) => g.kind === kind).map((g) => `<label><input type="radio" name="game" value="${g.id}" ${!inRoom && g.id === 'coal' ? 'checked' : ''}>
                <span><b>${g.icon} ${g.name}</b>${g.how}</span></label>`).join('')}</fieldset>`).join('')}
            <div class="actions start"><select id="wait" aria-label="Time to join"><option value="30">Starts when I tap Start</option>${[1, 2, 3, 5, 10].map((m) => `<option value="${m}">Starts in ${m} minute${m > 1 ? 's' : ''}</option>`).join('')}</select>
            <select id="style" aria-label="Music">${Object.entries(STYLES).map(([v, label]) => `<option value="${v}" ${v === musicChoice() ? 'selected' : ''}>🎵 Music: ${label}</option>`).join('')}</select>
            <button class="btn">${inRoom ? 'Go to this game' : 'Show the code'}</button>${inRoom ? '<button type="button" class="btn btn-secondary" id="stay">Back</button>' : ''}</div><p class="status lose" role="alert"></p>
            <div id="tube-row" hidden><input type="text" id="link" inputmode="url" autocomplete="off" aria-label="YouTube link" placeholder="YouTube link">
            <p class="hint">Any YouTube video or playlist: a long nonstop mix is best. The player stays on the screen, and YouTube may show ads.</p></div></form>`);
        const style = $('style'), link = $('link');
        const pickStyle = () => { $('tube-row').hidden = style.value !== 'youtube'; link.setCustomValidity(style.value !== 'youtube' || Tube.parse(link.value) ? '' : 'Paste the address of a YouTube video or playlist.'); };
        link.value = tubeLink();
        style.addEventListener('change', pickStyle); link.addEventListener('input', pickStyle); pickStyle();
        if (inRoom) {
            $('stay').addEventListener('click', route);
            screen = () => {   // the players are still counted, and the music goes on
                inRoom.live.tick(now() - inRoom.start()); $('board').hidden = true;
                if (musicChoice() in Music.CHOICES) Music.play('soft', 0); else sound.stop();
            };
        }
        $('host').addEventListener('submit', async (e) => {
            e.preventDefault();
            Music.on(); store.save('music', style.value);
            if (style.value === 'youtube') store.save('youtube', link.value.trim());
            const picked = new FormData(e.target).get('game'), last = store.load('last-game', (v) => typeof v === 'string');
            const game = picked === 'any' ? pickOne(Party.GAMES.filter((g) => !g.sensor && g.id !== last)).id : picked, wait = $('wait').value * 60000;
            const go = e.target.querySelector('.btn'), here = screen;
            go.disabled = true;
            await syncClock();
            let at = now() + wait;
            while (used.has(Party.encode(game, at))) at += 10000;
            const code = Party.encode(game, at);
            if (!inRoom) { used.add(code); store.save('last-game', game); location.hash = 'host-' + code; return; }
            const { room, live } = inRoom;
            app.querySelector('[role=alert]').textContent = '';
            try { await live.leave(room, code); } catch (err) {
                if (screen === here) { app.querySelector('[role=alert]').textContent = 'That did not work. Check the internet and try again.'; go.disabled = false; }
                return;
            }
            used.add(code); store.save('last-game', game);
            if (screen === here) location.hash = `host-${code}-${now() - room.start > ROOM_AGE ? code : room.code}`;
        });
    }

    /** What the host wants to hear: a key of Music.CHOICES or 'off'. */
    const musicChoice = () => store.load('music', (v) => v === 'off' || v === 'youtube' || (typeof v === 'string' && v in Music.CHOICES)) ?? 'mix';
    const savedLink = () => store.load('youtube', (v) => typeof v === 'string' && Tube.parse(v)), tubeLink = () => savedLink() ?? Tube.EXAMPLE;
    const NEXT = '<button type="button" class="begin" id="next">▶ Next game</button>';
    const STYLES = { ...Music.CHOICES, youtube: 'YouTube', off: 'Off' };
    /** The music of the host: the built-in one, or YouTube as long as that works. */
    const sound = {
        play(how, round) {
            if (musicChoice() === 'youtube' && !Tube.failed) { Music.stop(); Tube.play(tubeLink(), how === 'full' ? 100 : 30); } else { Tube.hide(); Music.play(how, round); }
        },
        stop(buzz) { if (Tube.pause() && buzz) Music.buzz(); Music.stop(buzz); },
    };

    function hostScreen({ code, game, start }, room) {
        used.add(code).add(room.code);
        app.dataset.key = '';   // draw it, also when the last game's page had the same key
        const list = Party.rounds(game.id, code), link = location.href.split('#')[0] + '#' + room.code;
        const foot = `<div class="foot"><span>${game.icon} ${game.name} · code ${spaced(room.code)}</span><button type="button" id="sound">🔊 Turn on sound</button><button type="button" id="music" title="Change the music"></button><button type="button" id="skip">⏭ Next song</button><button type="button" id="again">Change game</button></div>`;
        const cue = PLAY[game.id].music;   // in these games the music is a sign: it plays in this step only, always
        let wonAt = 0;
        const signs = () => !!cue && now() >= start && now() - start < list.at(-1).end;   // no switching off now
        const live = referee(code, start, list), change = () => hostForm({ room, live, start: () => start });
        let ticked = 0;
        const view = (tone, html, key) => {
            if (!stage(tone, html + foot, key)) return;
            if (key === 'lobby' || key === 'winner' || key === 'end') $('again').addEventListener('click', change); else twoTaps('#again', 'Stop this one? Tap again', change);
            $('next')?.addEventListener('click', change);
            $('sound').addEventListener('click', () => Music.on());
            $('music').addEventListener('click', () => {
                const all = Object.keys(STYLES).filter((k) => (k === 'off' ? !signs() : k !== 'youtube' || savedLink()));
                store.save('music', all[(all.indexOf(musicChoice()) + 1) % all.length]); Music.on();
            });
            $('skip').addEventListener('click', () => { if (musicChoice() === 'youtube' && !Tube.failed) Tube.next(); else Music.stop(); });   // the next one starts by itself
        };
        screen = () => {
            start = live.begin ?? start;
            const t = now() - start, cur = Party.at(list, t);
            live.tick(t);
            if (live.next) return location.replace(`#host-${live.next.code}-${room.code}`);   // an old address: the room has gone on
            const choice = musicChoice(), background = choice !== 'off';
            Music.choose(choice in Music.CHOICES ? choice : 'mix');
            if (choice !== 'youtube') Tube.hide();
            if (live.win) {
                const who = live.win.names;
                if (app.dataset.key !== 'winner') { sound.stop(); wonAt = now(); Music.fanfare(`${who.length > 1 ? 'The winners are' : 'The winner is'} ${who.slice(0, 5).join(', ')}`); }
                if (background && now() - wonAt > 5000) sound.play('full', 0); else sound.stop();
                view('win', `<div class="huge">🏆</div><h1>${names(who, 12)}</h1><h1>${who.length > 1 ? `${who.length} winners!` : 'wins!'}</h1>${live.runnersUp()}<p>${game.icon} ${game.name}</p>${NEXT}`, 'winner');
            } else if (t < 0) {
                if (background && t < -6000) sound.play('soft', 0); else sound.stop();   // quiet for the countdown
                view('wait lobby', `<div class="qr">${qr(link)}</div><div><h1>${game.icon} ${game.name}</h1>${TEACH}
                    <p>Scan, or open<br><b>${link.replace(/^https?:\/\//, '').split('#')[0]}</b><br>and type</p><div class="code">${room.code.slice(0, 3)}<i>${room.code.slice(3)}</i></div><p>Starts <b id="left"></b></p><button type="button" class="begin" id="begin">▶ Start now</button></div><div class="crowd" id="crowd"></div>`, 'lobby');
                teach(game, t);
                live.crowd($('crowd'));
                $('left').textContent = -t > LONG && live.online ? 'when you tap the button' : 'in ' + clock(-t);
                const b = $('begin');
                b.hidden = -t < 10000;
                b.disabled = !live.canBegin; b.textContent = live.beginText;
                b.onclick ??= () => { Music.on(); live.start(); };
                const s = Math.ceil(-t / 1000);
                if (s <= 5 && s !== ticked) { ticked = s; Music.tick(false); }
            } else if (cur) {
                const { round, step } = cur, [tone, html, part = ''] = PLAY[game.id].host(round, step.name, t - step.at), key = `${round.n} ${step.name}${part}`;
                if (app.dataset.key !== key && game.id !== 'freeze') Music.tick(step.name === 'ask');
                view(tone, `<p class="round">Round ${round.n}</p>${hint(game, round, step)}${html}`, key);
                moveBar(step, t);
                if (cue ? step.name === cue : background && !(game.id === 'clock' && step.name !== 'answer')) sound.play(cue || step.name === 'ask' ? 'full' : 'soft', round.n);
                else sound.stop(!!cue);   // Secret Seconds: a beat would do the counting
            } else {
                sound.stop();
                view('win', '<div class="huge">🏁</div><h1>That was the last round!</h1><p>Still in? Come to the front with your phone.</p>' + NEXT, 'end');
            }
            $('sound').hidden = Music.ready;
            $('music').textContent = `🎵 ${choice === 'youtube' && Tube.failed ? 'That video cannot play here: Mix' : background ? STYLES[choice] : signs() ? STYLES.mix : 'Music is off'}`;
            $('skip').hidden = !background;
        };
    }

    /** The host's count: reads all players once a second, tells the phones what follows. */
    function referee(code, start, list) {
        const path = Live.path(code, start), end = list.at(-1).end;
        const board = $('board'), all = new Map();
        let begin = null, starting = false, trouble = false, left = false, next = null;
        let backs = [], win = null, known = false, busy = false, asked = -Infinity, heard = -Infinity, writing = false, wrote = -Infinity, written = '';
        let news = [], steady = { key: '', since: 0 }, result = Live.referee([], [], false);

        async function read() {
            busy = true; asked = now();
            try {
                if (!known) {   // this page may have been reloaded in the middle of a game
                    const state = await Live.get(path + '/state');
                    backs = state?.backs ?? []; win = state?.win ?? null; begin = setEarly(code, start, state); next = nextOf(state, code); known = true;
                    Live.touch(code).catch(() => {});
                }
                const data = await Live.get(path + '/players') ?? {}, t = now(), gap = t - heard > 6000;   // after a gap of ours nobody is to blame for silence
                const first = heard === -Infinity;
                heard = t;
                for (const [id, raw] of Object.entries(data).slice(0, 2000)) {
                    const p = Live.player(id, raw), old = all.get(id);
                    p.seen = !old || gap || old.at !== p.at ? t : old.seen;
                    all.set(id, p);
                    if (old && !first && result.outIn(p) !== result.outIn(old)) news.push({ name: p.name, out: !!result.outIn(p), t });
                }
            } catch (e) { /* asked again in a second */ }
            busy = false;
        }
        function decide(t) {
            const crowd = [...all.values()];
            for (const p of crowd) {
                const away = now() - p.seen > GONE;
                if (away && !p.away && t > 0 && !result.outIn(p)) news.push({ name: p.name + ' (no signal)', out: true, t: now() });
                p.away = away;
            }
            result = Live.referee(crowd, backs, t > end + 3000);
            const v = t > 0 && now() - heard < 4000 ? result.verdict : null, key = v ? (v.back ?? v.win.map((p) => p.id).join()) + '' : '';
            if (key !== steady.key) steady = { key, since: now() };
            if (!v || now() - steady.since < 1500) return;   // a late report may still change it
            const next = v.back && list.find((r) => r.at > t + 4000);
            if (next) {
                news.push({ all: result.last, t: now() });
                backs = [...backs, { out: v.back, next: next.n }];
            } else {
                const who = v.win ?? crowd.filter((p) => !p.away && result.outIn(p) === v.back);
                win = { ids: who.map((p) => p.id), names: who.map((p) => p.name) };
            }
        }
        function write() {
            const state = { left: result.left.length, of: all.size, backs, win, begin }, text = JSON.stringify(state);
            if (writing || starting || left || next || !known || (text === written ? win || now() - wrote < 5000 : now() - wrote < 500)) return;
            writing = true; wrote = now();
            Live.put(path + '/state', state).then(() => { written = text; }, () => {}).finally(() => { writing = false; });
        }
        function show(t) {
            news = news.filter((x) => now() - x.t < 8000);
            const out = news.filter((x) => x.out).map((x) => x.name), back = news.filter((x) => x.name && !x.out).map((x) => x.name);
            const html = now() - heard > 6000 ? '<b>⚠️ No connection: players are not counted</b>'
                : `<b>👥 ${result.left.length} of ${all.size} left</b>${out.length ? `<span class="gone">❌ Out: ${names(out)}</span>` : ''}`
                + (news.some((x) => x.all) ? '<span>🔁 Nobody left! The last ones are back in</span>' : back.length ? `<span>🔁 Back in: ${names(back)}</span>` : '');
            board.hidden = t < 0 || !!win;
            if (board.dataset.html !== html) { board.dataset.html = html; board.innerHTML = html; }
        }
        return {
            get win() { return win; },
            get begin() { return begin; },
            get next() { return next; },
            /** Sends everybody on to the game `to`. From now on this one writes nothing. */
            async leave(room, to) {
                left = true;
                while (writing || starting) await new Promise((r) => setTimeout(r, 50));
                try {
                    if (room.code !== code) await Live.lead(Live.path(room.code, room.start), to);   // for who comes with the room's code
                    await Live.lead(path, to);
                } catch (e) { left = false; throw e; }
            },
            get online() { return now() - heard < 6000; },
            get canBegin() { return known && !starting && now() - heard < 6000 && result.left.length > 0; },
            get beginText() { return starting ? 'Starting…' : trouble ? '⚠️ That did not work. Try again' : now() - heard > 6000 ? 'Start now needs internet' : result.left.length ? '▶ Start now' : 'Start: when somebody has joined'; },
            /** Starts in a few seconds: every phone asks every 2 seconds, so all of them hear it in time. */
            async start() {
                if (starting) return;
                starting = true; trouble = false;
                while (writing) await new Promise((r) => setTimeout(r, 50));   // an older state must not arrive after this one
                const at = now() + 8000;
                try { await Live.put(path + '/state', { left: result.left.length, of: all.size, backs, win, begin: at }); begin = at; early.set(code, at); } catch (e) { trouble = true; }
                starting = false;
            },
            tick(t) {
                if (!win) {
                    if (!busy && now() - asked >= 1000) read();
                    if (known) decide(t);
                }
                write(); show(t);
            },
            /** The names of who has joined, on the page with the code. */
            crowd(box) {
                const here = [...all.values()].filter((p) => !p.away).map((p) => p.name).reverse();
                const html = now() - heard > 6000 ? (heard === -Infinity ? 'Connecting…' : '⚠️ No connection: players cannot be counted') : `<b>👥 ${people(here.length)}</b> ${names(here, 40)}`;
                if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; }
            },
            runnersUp() {
                const losers = [...all.values()].filter((p) => !win.ids.includes(p.id) && result.outIn(p)), last = Math.max(0, ...losers.map((p) => p.out));
                return last ? `<p>Runner-up: ${names(losers.filter((p) => p.out === last).map((p) => p.name))} (round ${last})</p>` : '';
            },
        };
    }
    function qr(text) {
        const q = qrcode(0, 'M');
        q.addData(text); q.make();
        return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
    }

    // ---------- the movement sensor (the games with `sensor`)

    const motion = { seen: false, listener: null };
    async function motionOn() {
        if (typeof DeviceMotionEvent === 'undefined') return false;
        if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission().catch(() => 'denied') !== 'granted') return false;   // iPhone asks
        if (!motion.listener) {
            let slow = null;   // the slow part of the reading: gravity, so which way is down
            motion.listener = (e) => {
                const g = e.accelerationIncludingGravity, a = e.acceleration, m = { move: 0, tilt: null, x: 0, y: 0 };
                const some = (v) => v && v.x !== null && v.x !== undefined;
                if (!some(g) && !some(a)) return;
                if (some(g)) {
                    slow = slow ? { x: slow.x * 0.8 + g.x * 0.2, y: slow.y * 0.8 + g.y * 0.2, z: slow.z * 0.8 + g.z * 0.2 } : { x: g.x, y: g.y, z: g.z };
                    m.move = Math.hypot(g.x - slow.x, g.y - slow.y, g.z - slow.z);
                    const size = Math.hypot(slow.x, slow.y, slow.z) || 1, sign = slow.z < 0 ? -1 : 1, deg = (v) => Math.asin(Math.max(-1, Math.min(1, v / size))) * 180 / Math.PI;
                    m.tilt = Math.acos(Math.min(1, Math.abs(slow.z) / size)) * 180 / Math.PI;   // 0 = flat; iPhones report the opposite sign
                    m.x = deg(slow.x * sign); m.y = deg(slow.y * sign);
                }
                if (some(a)) m.move = Math.hypot(a.x, a.y, a.z);   // without gravity: better, when the phone has it
                motion.seen = true;
                motion.felt?.(m);
            };
            addEventListener('devicemotion', motion.listener);
        }
        for (let i = 0; i < 15 && !motion.seen; i++) await new Promise((r) => setTimeout(r, 100));
        return motion.seen;
    }

    // ---------- the games: one entry each
    //   host(round, step, t)       [tone, html] of the big screen; a third text, starting with a blank, when it changes during the step (t: ms into it)
    //   phone(round, step, ui)     { html, tone?, key?, after? } of a player still in; `key` changes when the html must be drawn again,
    //                              `after` runs once it is on the page (the answer step has a view of its own: safe)
    //   lost(round, pick, ui)      why this player is out, '' = still in; called when the answer comes
    //   safe(round, pick, ui)      what a player still in reads with the answer

    const huge = (x) => `<div class="huge">${x}</div>`;
    const options = (list, cls) => `<div class="${cls}">${list.map(([v, label]) => `<button type="button" data-v="${v}">${label}</button>`).join('')}</div>`;
    const LATE = 'Too late!', HANDS = ['✊', '✋', '✌️'];   // each is beaten by the next one
    const painted = (r) => `<div class="painted ${r.ink}">${r.word}</div>`;
    const field = (r) => `<div class="field">${r.field.map((p) => `<span style="left:${p.x}%;top:${p.y}%">${p.who}</span>`).join('')}</div>`;
    const DANCE = ['go', huge('🕺💃') + '<h1>Dance!</h1>'], FREEZE = ['stop', huge('⛄') + '<h1>Freeze!</h1>'];
    const seconds = (ms) => (ms / 1000).toFixed(2);

    const PLAY = {
        freeze: {
            music: 'dance',
            host: (r, s) => (s === 'dance' ? DANCE : FREEZE),
            phone: (r, s) => { const [tone, html] = s === 'dance' ? DANCE : FREEZE; return { tone, html: html + (s === 'dance' ? LAST : '') }; },
            lost: (r, pick, ui) => (ui.loadedAt > r.at || ui.danced(r) ? '' : 'You did not dance!'),   // opened again during this dance: let it pass
            move(m, r, s, ui) {
                if (s.name === 'dance') ui.dance(r, m.move);
                else if (ui.t > s.at + GRACE && ui.t < s.end - 200 && ui.often(m.move > r.limit, 3)) ui.out(r, 'You moved!');
            },
        },
        coal: {
            host: (r, s) => (s === 'answer' ? ['stop', `${huge(Party.PRESENTS[r.coal])}<h1>had the coal!</h1><p>Picked it? You are out.</p>`]
                : ['wait', `${huge(Party.PRESENTS.join(' '))}<h1>Pick a present</h1><p>One of them hides coal.</p>${bar}`]),
            phone: (r, s, ui) => ({ html: `<h1>Pick a present</h1>${options(Party.PRESENTS.map((p, i) => [i, p]), 'choices')}<p>One of them hides coal.</p>${bar}`, after: () => ui.pickers(r, Number, false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick === r.coal ? 'You got the coal!' : ''),
            safe: (r) => `The coal was in ${Party.PRESENTS[r.coal]}`,
        },
        quick: {
            host: (r, s) => [s === 'answer' ? 'stop' : 'go', `<h1>${s === 'answer' ? 'Time!' : s === 'ready' ? 'Find this one' : 'Tap it!'}</h1>${huge(r.target)}${s === 'ask' ? bar : ''}`],
            phone(r, s, ui) {
                if (s === 'ready') return { html: `<h1>Find</h1>${huge(r.target)}` };
                const others = Party.shuffle(Party.PICTURES.filter((p) => p !== r.target), ui.mine).slice(0, r.cells - 1);
                return { html: options(Party.shuffle([r.target, ...others], ui.mine).map((p) => [p, p]), r.cells > 9 ? 'grid4' : 'grid3') + bar, after: () => ui.pickers(r, String, true) };
            },
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.target ? 'Wrong one!' : ''),
            safe: () => 'Next one is faster.',
        },
        quiz: {
            host: (r, s) => (s === 'answer' ? ['stop', `<h1>${r.truth ? '✅ True!' : '❌ False!'}</h1><p>${r.text}</p><p>${r.why}</p>`] : ['wait', `<h1>${r.text}</h1><p>True or false?</p>${bar}`]),
            phone: (r, s, ui) => ({ html: `<h1 class="question">${r.text}</h1>${options([[true, 'True'], [false, 'False']], 'choices words')}${bar}`, after: () => ui.pickers(r, (v) => v === 'true', false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.truth ? `It is ${r.truth}. ${r.why}` : ''),
            safe: (r) => `${r.truth ? 'True' : 'False'}! ${r.why}`,
        },
        says: {
            host: (r, s) => (s === 'answer' ? ['stop', `<h1>${r.says ? '🎅 Santa said so!' : '🙅 Santa did not say so!'}</h1><p>${r.says ? r.text : 'Tapped anything? You are out.'}</p>`] : ['wait', `<h1>${r.text}</h1>${bar}`]),
            phone: (r, s, ui) => ({ html: `<h1 class="question">${r.text}</h1>${options(Party.shuffle(Party.COLORS, ui.mine).map((c) => [c, c]), 'colors')}${bar}`, after: () => ui.pickers(r, String, true) }),
            lost(r, pick) {
                if (!r.says) return pick === undefined ? '' : 'Santa did not say so!';
                return pick === undefined ? LATE : (pick === r.color) === r.not ? 'Wrong colour!' : '';
            },
            safe: (r) => (r.says ? 'Santa said so.' : 'Santa did not say so. Well spotted!'),
        },
        list: {
            host: (r, s) => ({ show: ['wait', `${huge('👀')}<h1>Remember ${r.length} pictures</h1><p>They are on your own phone.</p>`], ask: ['go', `${huge('📜')}<h1>Tap them in the same order</h1>${bar}`], answer: ['stop', '<h1>Time!</h1><p>The next list is longer.</p>'] })[s],
            phone(r, s, ui) {
                const all = ui.pictures(r);
                if (s === 'show') {
                    const at = (ui.t - ui.step.at) / r.pace, i = Math.floor(at), on = at % 1 < 0.75;   // a short gap, or two the same would look like one
                    return { html: `<h1>Remember</h1>${huge(on ? all[i] : '&nbsp;')}<p>${i + 1} of ${r.length}</p>`, key: `${i}${on}` };
                }
                const tapped = ui.me.picks[r.n] ?? [], done = tapped.length === all.length || tapped.some((p, i) => p !== all[i]);
                if (done) return { html: `${huge('📜')}<h1>Wait for the others</h1>${bar}`, key: 'done' };
                return {
                    html: `<h1>Same order!</h1><p>${tapped.join(' ') || '&nbsp;'}</p>${options(Party.LIST.map((p) => [p, p]), 'grid3')}<p>${tapped.length} of ${r.length}</p>${bar}`, key: tapped.length,
                    after: () => ui.taps('[data-v]', (b) => ui.pick(r, [...(ui.me.picks[r.n] ?? []), b.dataset.v])),
                };
            },
            lost: (r, pick, ui) => { const all = ui.pictures(r); return pick?.join() === all.join() ? '' : `It was ${all.join(' ')}`; },
            safe: () => 'The next list is longer.',
        },
        clock: {
            host: (r, s) => ({ ready: ['wait', `${huge(r.secs)}<h1>seconds</h1><p>Count from "Go!" and tap. You may be ${seconds(r.slack)} seconds off.</p>`], ask: ['go', `<h1>Go!</h1>${huge('🤫')}<p>Tap after ${r.secs} seconds.</p>`], answer: ['stop', '<h1>Time!</h1><p>Look at your phone.</p>'] })[s],
            phone(r, s, ui) {
                if (s === 'ready') return { html: `<h1>Tap after</h1>${huge(r.secs)}<h1>seconds</h1><p>Start counting at "Go!". You may be ${seconds(r.slack)} seconds off.</p>` };
                if (ui.me.picks[r.n] !== undefined) return { html: `${huge('🤐')}<h1>Got it!</h1><p>Wait for the answer.</p>`, key: 'done' };
                return { tone: 'go', html: `<h1>Go!</h1><button type="button" class="pad" id="pad">Now!</button><p>Tap after ${r.secs} seconds.</p>`, after: () => ui.taps('#pad', () => ui.pick(r, now() - ui.start - ui.step.at)) };
            },
            lost: (r, pick) => (pick === undefined ? LATE : Math.abs(pick - r.secs * 1000) > r.slack ? `You tapped at ${seconds(pick)} seconds, not ${r.secs}.` : ''),
            safe: (r, pick) => `You tapped at ${seconds(pick)} seconds. The next one is stricter.`,
        },
        santa: {
            host: (r, s) => ({ ready: ['wait', `${huge('👀')}<h1>Get ready</h1><p>Look at your own phone.</p>`], ask: ['go', `${huge('🎅❓')}<h1>Tap only for Santa</h1>`], answer: ['stop', '<h1>Santa was here!</h1><p>The next one is faster.</p>'] })[s],
            phone(r, s, ui) {
                const pick = ui.me.picks[r.n];
                if (s === 'ready') return { html: `${huge('👀')}<h1>Tap only for Santa</h1>` };
                if (pick !== undefined) return { html: `${huge(pick < r.when ? '🙈' : '✋')}<h1>${pick < r.when ? 'That was not Santa!' : 'Tapped!'}</h1>`, key: 'done' };
                const t = ui.t - ui.step.at, i = r.shows.findLastIndex((x) => t >= x.at);
                return { html: `<button type="button" class="pad all" id="pad" aria-label="Tap for Santa">${i < 0 ? '…' : r.shows[i].who}</button>`, key: i, after: () => ui.taps('#pad', () => ui.pick(r, now() - ui.start - ui.step.at)) };
            },
            lost: (r, pick) => (pick === undefined ? 'Too slow!' : pick < r.when ? 'That was not Santa!' : pick > r.when + r.limit ? 'Too slow!' : ''),
            safe: (r, pick) => `${seconds(pick - r.when)} seconds. The next one is faster.`,
        },
        wrap: {
            host: (r, s) => ({ ready: ['wait', `${huge(r.need)}<h1>presents this time</h1><p>Fingers ready!</p>`], ask: ['go', `${huge('🎁')}<h1>Tap, tap, tap!</h1><p>Wrap ${r.need} presents.</p>${bar}`], answer: ['stop', `<h1>Stop!</h1><p>Fewer than ${r.need}? You are out.</p>`] })[s],
            phone(r, s, ui) {
                if (s === 'ready') return { html: `${huge(r.need)}<h1>presents to wrap</h1><p>Fingers ready!</p>` };
                return {
                    tone: 'go', html: `<button type="button" class="pad all" id="pad">🎁</button><h1><span id="count">${ui.me.picks[r.n] ?? 0}</span> of ${r.need}</h1>${bar}`,
                    after: () => ui.taps('#pad', () => { ui.pick(r, (ui.me.picks[r.n] ?? 0) + 1); $('count').textContent = ui.me.picks[r.n]; }),
                };
            },
            lost: (r, pick = 0) => (pick < r.need ? `You wrapped ${pick} of ${r.need}.` : ''),
            safe: (r, pick) => `${pick} wrapped! The next round needs more.`,
        },
        tray: {
            music: 'ask',
            host: (r, s) => ({ ready: ['wait', `${huge('🍹')}<h1>Phone flat on your open hand</h1><p>Next: ${r.order}</p>`], ask: ['go', `${huge('🍹')}<h1>${r.order}</h1><p>Do not spill!</p>`], answer: ['wait', '<h1>Well done!</h1><p>The next round is stricter.</p>'] })[s],
            phone: (r, s) => (s === 'ready' ? { html: `<h1>Hold it flat</h1><p>Next: ${r.order}</p>${LEVEL}` } : { tone: 'go', html: `<h1 class="question">${r.order}</h1>${LEVEL}` }),
            lost: (r, pick, ui) => (ui.loadedAt > r.at || pick ? '' : 'Your phone did not feel anything.'),
            safe: () => 'Nothing spilled! The next round is stricter.',
            move(m, r, s, ui) {
                if (m.tilt === null) return;
                const dot = app.querySelector('.level i');
                if (dot) {   // the edge of the ring is the most the tray may tilt
                    const px = (v) => Math.max(-90, Math.min(90, v / r.limit * 60));
                    dot.style.transform = `translate(${px(-m.x)}px, ${px(m.y)}px)`;
                    dot.classList.toggle('over', m.tilt > r.limit);
                }
                if (s.name !== 'ask' || ui.t < s.at + 1000) return;
                if (!ui.me.picks[r.n]) ui.pick(r, true);
                if (ui.often(m.tilt > r.limit, 15)) ui.out(r, 'You spilled it!');
            },
        },
        corners: {
            music: 'ask',
            host: (r, s) => (s === 'answer' ? ['stop', `${huge(r.bad.map((i) => Party.CORNERS[i][0]).join(' '))}<h1>${r.bad.map((i) => Party.CORNERS[i][1]).join(' and ')}: out!</h1><p>Everybody else is safe.</p>`]
                : ['wait', `${huge(Party.CORNERS.map((c) => c[0]).join(' '))}<h1>Go to a corner!</h1><p>${r.bad.length > 1 ? 'Two corners are' : 'One corner is'} unlucky. Tap yours on your phone.</p>${bar}`]),
            phone: (r, s, ui) => ({ html: `<h1>Which corner?</h1>${options(Party.CORNERS.map((c, i) => [i, `${c[0]} ${c[1]}`]), 'colors plain')}<p>Go and stand there.</p>${bar}`, after: () => ui.pickers(r, Number, false) }),
            lost: (r, pick) => (pick === undefined ? 'You were in no corner!' : r.bad.includes(pick) ? `The ${Party.CORNERS[pick][1]} corner was unlucky.` : ''),
            safe: (r) => `${r.bad.map((i) => Party.CORNERS[i][1]).join(' and ')} went out.`,
        },
        emoji: {
            host: (r, s) => (s === 'answer' ? ['stop', `<div class="huge small">${r.text}</div><h1>${r.name}</h1>`] : ['wait', `<div class="huge small">${r.text}</div><h1>Which song or film?</h1>${bar}`]),
            phone: (r, s, ui) => ({ html: `<div class="huge small">${r.text}</div>${options(Party.shuffle(r.names, ui.mine).map((n) => [n, n]), 'lines')}${bar}`, after: () => ui.pickers(r, String, false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.name ? `It was "${r.name}".` : ''),
            safe: (r) => `"${r.name}" it was.`,
        },
        sleigh: {
            host: (r, s) => ({ ready: ['wait', `${huge('🛷')}<h1>Get ready</h1><p>Look at your own phone.</p>`], ask: ['go', `${huge('🛷')}<h1>Stop it on the roof!</h1>${bar}`], answer: ['stop', '<h1>Time!</h1><p>The next roof is smaller.</p>'] })[s],
            phone(r, s, ui) {
                const pick = ui.me.picks[r.n], sky = (at) => `<div class="sky"><b style="left:${r.from}%;width:${r.width}%"></b><i style="left:${at}%">🛷</i></div>`;
                if (s === 'ready') return { html: `<h1>Stop it on the roof</h1>${sky(0)}<p>One tap. Get ready!</p>` };
                if (pick !== undefined) return { html: `<h1>${pick >= r.from && pick <= r.from + r.width ? 'On the roof!' : 'Missed!'}</h1>${sky(pick)}<p>Wait for the others.</p>`, key: 'done' };
                return {
                    tone: 'go', html: `<h1>Stop it on the roof</h1>${sky(0)}<button type="button" class="pad" id="pad">Stop!</button>${bar}`,
                    after() {
                        const i = app.querySelector('.sky i'), where = () => Party.sleighAt(r, now() - ui.start - r.steps[1].at);
                        const fly = () => { if (!i.isConnected) return; i.style.left = `${where()}%`; requestAnimationFrame(fly); };
                        fly();
                        ui.taps('#pad', () => { if (ui.me.picks[r.n] === undefined) ui.pick(r, where()); });
                    },
                };
            },
            lost: (r, pick) => (pick === undefined ? LATE : pick < r.from || pick > r.from + r.width ? 'You missed the roof!' : ''),
            safe: () => 'The next roof is smaller.',
        },
        odd: {
            host: (r, s) => (s === 'answer' ? ['stop', `<h1>Time!</h1>${huge(r.pair[1])}<p>was the odd one out.</p>`] : ['go', `${huge('🔍')}<h1>Find the odd one out</h1><p>On your own phone.</p>${bar}`]),
            phone(r, s, ui) {
                if (ui.me.picks[r.n] !== undefined) return { html: `${huge('✋')}<h1>Tapped!</h1>${bar}`, key: 'done' };
                const n = r.side * r.side, at = Math.floor(ui.mine() * n);
                return {
                    html: options(Array.from({ length: n }, (_, i) => { const p = r.pair[i === at ? 1 : 0]; return [p, p]; }), `grid3 side${r.side}`) + bar,
                    after: () => ui.taps('[data-v]', (b) => { if (ui.me.picks[r.n] === undefined) ui.pick(r, b.dataset.v); }),
                };
            },
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.pair[1] ? `Wrong one! It was ${r.pair[1]}` : ''),
            safe: () => 'Sharp eyes! The next one is faster.',
        },
        sums: {
            host: (r, s) => (s === 'answer' ? ['stop', `<h1>${r.text} = ${r.result}</h1>`] : ['wait', `${huge(r.text)}${bar}`]),
            phone: (r, s, ui) => ({ html: `<h1>${r.text}</h1>${options(Party.shuffle(r.results, ui.mine).map((n) => [n, n]), 'colors plain')}${bar}`, after: () => ui.pickers(r, Number, false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.result ? `${r.text} = ${r.result}` : ''),
            safe: (r) => `${r.text} = ${r.result}`,
        },
        shake: {
            music: 'ask',
            host: (r, s) => ({ ready: ['wait', `${huge(r.need)}<h1>shakes this time</h1><p>Hold your phone tight!</p>`], ask: ['go', `${huge('🌨️')}<h1>Shake, shake, shake!</h1>${bar}`], answer: ['stop', `<h1>Stop!</h1><p>Fewer than ${r.need}? You are out.</p>`] })[s],
            phone: (r, s, ui) => (s === 'ready' ? { html: `${huge(r.need)}<h1>shakes</h1><p>Hold your phone tight!</p>` }
                : { tone: 'go', html: `${huge('🌨️')}<h1><span id="count">${ui.me.picks[r.n] ?? 0}</span> of ${r.need}</h1>${bar}` }),
            lost: (r, pick = 0, ui) => (ui.loadedAt > r.at || pick >= r.need ? '' : `You shook it ${pick} of ${r.need} times.`),
            safe: (r) => `More than ${r.need} next time!`,
            move(m, r, s, ui) {
                if (!ui.peak(m.move) || s.name !== 'ask') return;
                ui.pick(r, (ui.me.picks[r.n] ?? 0) + 1);
                if ($('count')) $('count').textContent = ui.me.picks[r.n];
            },
        },
        rps: {
            host: (r, s) => (s === 'answer' ? ['stop', `<h1>Santa has</h1>${huge(HANDS[r.santa])}<p>${HANDS[(r.santa + 2) % 3]} is out.</p>`] : ['wait', `${huge(HANDS.join(' '))}<h1>Beat Santa!</h1><p>Lose and you are out. A draw is safe.</p>${bar}`]),
            phone: (r, s, ui) => ({ html: `<h1>Beat Santa!</h1>${options(HANDS.map((h, i) => [i, h]), 'choices')}<p>A draw is safe.</p>${bar}`, after: () => ui.pickers(r, Number, false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick === (r.santa + 2) % 3 ? `Santa's ${HANDS[r.santa]} beats your ${HANDS[pick]}.` : ''),
            safe: (r, pick) => (pick === r.santa ? `A draw: ${HANDS[pick]} and ${HANDS[pick]}.` : `Your ${HANDS[pick]} beats Santa's ${HANDS[r.santa]}!`),
        },
        higher: {
            host: (r, s) => (s === 'answer' ? ['stop', `<h1>${r.to > r.from ? '⬆️ Higher!' : '⬇️ Lower!'}</h1>${huge(r.to)}<p>It was ${r.from}.</p>`] : ['wait', `${huge(r.from)}<h1>Will the next be higher or lower?</h1><p>From 1 to 100</p>${bar}`]),
            phone: (r, s, ui) => ({ html: `${huge(r.from)}${options([[true, '⬆️ Higher'], [false, '⬇️ Lower']], 'choices words')}<p>The next number, from 1 to 100</p>${bar}`, after: () => ui.pickers(r, (v) => v === 'true', false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.to > r.from ? `It was ${r.to}.` : ''),
            safe: (r) => `It was ${r.to}.`,
        },
        ink: {
            host: (r, s) => (s === 'answer' ? ['stop', `<h1>${r.right}!</h1><p>The ${r.byInk ? 'paint' : 'word'} was asked.</p>`] : ['wait', `<h1>${r.byInk ? '🎨 Tap the PAINT' : '📖 Tap the WORD'}</h1>${painted(r)}${bar}`]),
            phone: (r, s, ui) => ({ html: `<h1 class="question">${r.byInk ? '🎨 Tap the PAINT' : '📖 Tap the WORD'}</h1>${painted(r)}${options(Party.shuffle(Party.COLORS, ui.mine).map((c) => [c, c]), 'colors plain')}${bar}`, after: () => ui.pickers(r, String, true) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.right ? `The ${r.byInk ? 'paint' : 'word'} was ${r.right}.` : ''),
            safe: () => 'The next one is faster.',
        },
        count: {
            host: (r, s) => ({ show: ['wait', `<h1>How many ${r.what}?</h1>${field(r)}`], ask: ['wait', `<h1>How many ${r.what} were there?</h1>${bar}`], answer: ['stop', `${huge(r.count)}<h1>${r.what}</h1>`] })[s],
            phone: (r, s, ui) => (s === 'show' ? { html: `<h1 class="question">How many ${r.what}?</h1>${field(r)}` }
                : { html: `<h1 class="question">How many ${r.what} were there?</h1>${options([...r.answers].sort((a, b) => a - b).map((n) => [n, n]), 'colors plain')}${bar}`, after: () => ui.pickers(r, Number, false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.count ? `There were ${r.count}.` : ''),
            safe: (r) => `${r.count} ${r.what} it was.`,
        },
        light: {
            host(r, s, t) {
                if (s !== 'ask') return s === 'ready' ? ['wait', `${huge('🚦')}<h1>${r.need} steps this time</h1><p>One tap is one step. Never on red!</p>`] : ['stop', `<h1>Stop!</h1><p>Fewer than ${r.need} steps, or a tap on red? You are out.</p>`];
                const red = Party.isRed(r, t);
                return [red ? 'stop' : 'go', `${huge(red ? '🛑' : '🟢')}<h1>${red ? 'Red light!' : 'Green light!'}</h1>${bar}`, red ? ' red' : ' green'];
            },
            phone(r, s, ui) {
                if (s === 'ready') return { html: `${huge('🚦')}<h1>${r.need} steps</h1><p>One tap is one step. Never on red!</p>` };
                const steps = () => ui.me.picks[r.n] ?? 0;
                if (steps() < 0) return { tone: 'stop', html: `${huge('🙈')}<h1>You moved on red!</h1>`, key: 'moved' };
                const red = Party.isRed(r, ui.t - ui.step.at);
                return {
                    tone: red ? 'stop' : 'go', key: red ? 'red' : 'green',
                    html: `<button type="button" class="pad" id="pad">${red ? '🛑 Stop!' : 'Go!'}</button><h1><span id="count">${steps()}</span> of ${r.need}</h1>${bar}`,
                    after: () => ui.taps('#pad', () => {
                        const t = now() - ui.start - ui.step.at;
                        if (t >= r.steps[1].end - r.steps[1].at || steps() < 0) return;
                        if (Party.isRed(r, t)) { if (Party.isRed(r, t - 350)) ui.pick(r, -1); return; }   // a moment to react
                        ui.pick(r, steps() + 1); $('count').textContent = steps();
                    }),
                };
            },
            lost: (r, pick = 0) => (pick < 0 ? 'You moved on red!' : pick < r.need ? `You took ${pick} of ${r.need} steps.` : ''),
            safe: (r, pick) => `${pick} steps! The next round is harder.`,
        },
        whack: {
            host: (r, s) => ({ ready: ['wait', `${huge('🧺')}<h1>Catch ${r.need} gifts</h1><p>Do not touch the 💣!</p>`], ask: ['go', `${huge('🎁💣')}<h1>Catch ${r.need} gifts!</h1><p>On your own phone.</p>${bar}`], answer: ['stop', `<h1>Time!</h1><p>Fewer than ${r.need}, or a bomb? You are out.</p>`] })[s],
            phone(r, s, ui) {
                if (s === 'ready') return { html: `${huge('🧺')}<h1>Catch ${r.need} gifts</h1><p>Do not touch the 💣!</p>` };
                const got = ui.me.picks[r.n] ?? [], t = ui.t - ui.step.at;
                if (got.includes(-1)) return { tone: 'stop', html: `${huge('💥')}<h1>That was a bomb!</h1>`, key: 'boom' };
                const here = r.pops.map((p, i) => ({ ...p, i })).filter((p) => t >= p.at && t < p.end && !got.includes(p.i)), cells = Array.from({ length: 12 }, (_, c) => here.find((p) => p.cell === c));
                return {
                    html: `<h1>${got.length} of ${r.need}</h1>${options(cells.map((p) => [p ? p.i : '', p ? (p.bomb ? '💣' : '🎁') : '']), 'grid3 catch')}${bar}`, key: `${here.map((p) => p.i)}/${got.length}`,
                    after: () => ui.taps('[data-v]:not([data-v=""])', (b) => { const i = +b.dataset.v, caught = ui.me.picks[r.n] ?? []; if (!caught.includes(i)) ui.pick(r, [...caught, r.pops[i].bomb ? -1 : i]); }),
                };
            },
            lost: (r, pick = []) => (pick.includes(-1) ? 'You touched a bomb!' : pick.length < r.need ? `You caught ${pick.length} of ${r.need}.` : ''),
            safe: (r, pick) => `${pick.length} caught! The next round is faster.`,
        },
        missing: {
            host: (r, s) => ({ show: ['wait', `<h1>Look well!</h1><div class="row">${r.all.join(' ')}</div>`], ask: ['wait', `<h1>Which one is gone?</h1><div class="row">${r.left.join(' ')}</div>${bar}`], answer: ['stop', `${huge(r.gone)}<h1>was gone!</h1>`] })[s],
            phone: (r, s, ui) => (s === 'show' ? { html: `<h1>Look well!</h1><div class="row">${r.all.join(' ')}</div>` }
                : { html: `<h1 class="question">Which one is gone?</h1><div class="row">${r.left.join(' ')}</div>${options(Party.shuffle(r.answers, ui.mine).map((p) => [p, p]), 'grid4')}${bar}`, after: () => ui.pickers(r, String, false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.gone ? `It was ${r.gone}` : ''),
            safe: (r) => `${r.gone} was gone.`,
        },
        words: {
            host: (r, s) => (s === 'answer' ? ['stop', `<h1>${r.word}</h1>`] : ['wait', `<h1 class="letters">${r.letters}</h1><p>Which word is it?</p>${bar}`]),
            phone: (r, s, ui) => ({ html: `<h1 class="letters">${r.letters}</h1>${options(Party.shuffle(r.words, ui.mine).map((w) => [w, w]), 'lines')}${bar}`, after: () => ui.pickers(r, String, false) }),
            lost: (r, pick) => (pick === undefined ? LATE : pick !== r.word ? `It was ${r.word}.` : ''),
            safe: (r) => `${r.word} it was.`,
        },
    };

    // ---------- a player's phone

    /** A player who is in the room already goes on to the game `g`, with the same name. */
    async function enter(g, room, who) {
        const here = screen;
        g = await current(g);
        if (screen !== here) return;   // left meanwhile
        motion.felt = null;
        if (now() >= (early.get(g.code) ?? g.start)) return late(g, room, who);
        play(g, { code: g.code, planned: g.start, room: room.code, roomAt: room.start, id: who.id, name: who.name, judged: 0, out: null, why: '', won: false, picks: {} }, room);
    }
    /** The game is on: this phone waits for the next one in the room. */
    function late(g, room, who) {
        plain(who ? `<h1>⏳ ${g.game.name}</h1><p class="status">This game started without you, ${esc(who.name)}. You are in the next one by yourself: keep this page open.</p><div class="actions"><a class="btn btn-secondary" href="#">Leave</a></div>`
            : `<h1>🙈 Too late</h1><p class="status">${g.game.name} has already started. Keep this page open: you can join when the host picks the next game.</p><div class="actions"><a class="btn btn-secondary" href="#">Leave</a></div>`);
        keepAwake();
        let asked = now(), busy = false;
        const here = screen = () => {
            if (busy || now() - asked < 2500) return;
            busy = true; asked = now();
            current(g).then((next) => { if (screen === here && next.code !== g.code) return who ? enter(next, room, who) : joinPage(next, room); }).catch(() => {}).finally(() => { busy = false; });
        };
    }

    function joinPage({ code, game, start: planned }, room, typed) {
        let start = early.get(code) ?? planned, asked = -Infinity;
        const path = Live.path(code, planned), left = start - now();
        if (left < -3600000 || left > 3600000) return home(`No game starts soon with the code ${room.code}. Check it with the host.`);
        if (left <= 0) return late({ code, game, start: planned }, room);
        plain(`<h1>${game.icon} ${game.name}</h1><p>${game.how}</p><p class="status lose" role="alert"></p>
            <form id="enter" class="actions"><input type="text" id="name" required maxlength="16" autocomplete="nickname" placeholder="Your name" aria-label="Your name">
            <button class="btn big" id="in">I'm in!</button></form><p class="hint">Everybody sees your name on the big screen. A nickname is fine.</p><p class="hint">Starts <b id="left"></b></p>`);
        $('name').value = typed ?? store.load('name', (v) => typeof v === 'string') ?? '';
        /** The host has picked another game meanwhile. */
        const moved = (state) => { const next = nextOf(state, code); if (next && $('enter')) joinPage(next, room, $('name').value); return !!next; };
        const problem = (text) => { app.querySelector('[role=alert]').textContent = text; $('in').disabled = false; };
        $('enter').addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = Live.cleanName($('name').value);
            if (!name) return problem('Please type your name.');
            $('in').disabled = true;
            if (game.sensor && !await motionOn()) {
                return problem('This phone does not share its movement with this page. Allow it when asked, or open the link in Safari or Chrome itself (not inside Messenger or Facebook).');
            }
            const [others, state] = await Promise.all(['/players', '/state'].map((x) => Live.get(path + x).catch(() => null)));
            if (screen !== here) return;   // left meanwhile
            if (moved(state)) return;
            start = setEarly(code, planned, state);
            if (Object.values(others ?? {}).some((p) => Live.cleanName(p?.name).toLowerCase() === name.toLowerCase())) return problem(`Somebody is already called ${name}. Add a letter of your last name.`);
            if (now() >= start) return route();
            store.save('name', name);
            play({ code, game, start: planned }, { code, planned, room: room.code, roomAt: room.start, name, judged: 0, out: null, why: '', won: false, picks: {} }, room);
        });
        const here = screen = () => {
            if (now() - asked > 2000) { asked = now(); Live.get(path + '/state').then((state) => { if (screen === here && !moved(state)) start = setEarly(code, planned, state); }, () => {}); }
            if (now() >= start && !$('in').disabled) return route();
            $('left').textContent = start - now() > LONG ? 'when the host taps Start' : 'in ' + clock(start - now());
        };
    }

    function play({ code, game, start }, me, room) {
        const list = Party.rounds(game.id, code), rules = PLAY[game.id];
        const dance = { n: 0, sum: 0, count: 0 };
        let hits = 0, high = false;
        const save = () => store.save('party', me);
        me.seed ??= Math.floor(Math.random() * 1e9);
        me.id ??= Array.from({ length: 12 }, () => pickOne([...'abcdefghijklmnopqrstuvwxyz0123456789'])).join('');
        save(); keepAwake();
        app.dataset.key = '';   // draw it, also when the last game's page had the same key

        const ui = {
            me, start, t: 0, step: null, loadedAt: now() - start,
            mine: Party.random(code + me.seed),   // this phone's own order of buttons
            pictures: (r) => Party.pictures(code, me.seed, r),
            pick(r, value) { me.picks[r.n] = value; save(); },
            out(round, why) {
                if (me.out || me.won) return;
                me.out = round.n; me.why = why; save();
                navigator.vibrate?.([200, 100, 400]);
            },
            /** Calls `act` for every finger that lands on `selector` (a click comes later, and only for one finger). */
            taps(selector, act) {
                app.querySelectorAll(selector).forEach((b) => {
                    b.addEventListener('pointerdown', (e) => { e.preventDefault(); act(b); });
                    b.addEventListener('keydown', (e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(b); } });
                });
            },
            /** Buttons with data-v: the tapped one is the pick of the round. `final`: the first tap counts. */
            pickers(r, read, final) {
                const all = [...app.querySelectorAll('[data-v]')];
                const show = () => all.forEach((b) => {
                    b.setAttribute('aria-pressed', me.picks[r.n] === read(b.dataset.v));
                    b.disabled = final && me.picks[r.n] !== undefined;
                });
                show();
                all.forEach((b) => b.addEventListener('click', () => { ui.pick(r, read(b.dataset.v)); show(); navigator.vibrate?.(30); }));
            },
            dance(r, move) {
                if (dance.n !== r.n) { dance.n = r.n; dance.sum = dance.count = 0; }
                if (ui.t > r.at + 1000) { dance.sum += move; dance.count++; }
            },
            danced: (r) => dance.n === r.n && dance.count > 0 && dance.sum / dance.count >= DANCE_MIN,
            /** true once for every hard shake: the phone must come nearly to rest in between */
            peak(move) { if (move < 6) high = false; else if (move > 12 && !high) return high = true; return false; },
            /** true once `bad` came `limit` readings more often than not: one jolt is not enough */
            often(bad, limit) { hits = bad ? hits + 1 : Math.max(0, hits - 1); return hits >= limit; },
        };
        const path = Live.path(code, start), planned = start, line = { sent: '', at: -Infinity, sending: false, tried: -Infinity, asked: -Infinity, asking: false, state: null, news: -Infinity };
        const hostSees = () => now() - line.at < 15000 && line.sent !== '', hostCounts = () => now() - line.news < 15000;
        /** Tells the host how this player is doing, and hears what the host decided. */
        const talk = (t) => {
            const over = me.winner || t > list.at(-1).end + 600000;   // then it only listens for the next game
            if (t > 4 * 3600000) return;
            const text = `${me.out || 0} ${me.judged}`;
            if (!over && !line.sending && now() - line.tried > (text === line.sent ? 8000 : 700)) {
                line.sending = true; line.tried = now();
                Live.put(`${path}/players/${me.id}`, { name: me.name, out: me.out || 0, judged: me.judged })
                    .then(() => { line.sent = text; line.at = now(); }, () => {}).finally(() => { line.sending = false; });
            }
            if (!line.asking && now() - line.asked > (over ? 3000 : 2000)) {
                line.asking = true; line.asked = now();
                Live.get(path + '/state').then(hear, () => {}).finally(() => { line.asking = false; });
            }
        };
        /** The host may start before the time in the code: all times of this page count from `start`. */
        const startAt = (at) => {
            if (at === start) return;
            ui.loadedAt += start - at; ui.start = start = at;
            me.begin = at; save();
        };
        if (me.begin ?? early.has(code)) startAt(me.begin ?? early.get(code));
        const hear = (state) => {
            if (!state || screen !== here) return;
            const next = nextOf(state, code);
            if (next) return enter(next, room, me).catch(() => {});   // heard again in 2 seconds
            if (me.winner) return;
            startAt(setEarly(code, planned, state));
            if (state.at !== line.state?.at) line.news = now();
            line.state = state;
            if (state.win) {
                me.winner = state.win.names ?? []; me.won = !!state.win.ids?.includes(me.id); save();
                if (me.won) navigator.vibrate?.([100, 60, 100, 60, 400]);
                return;
            }
            const back = me.out && state.backs?.find((b) => b.out === me.out);
            if (!back) return;
            const c = Party.at(list, now() - start);   // the last ones went out together: they go on, all from the same round
            me.back = Math.max(back.next - 1, c && c.round.n >= back.next && now() - start > c.round.at + 1000 ? c.round.n : 0);
            me.judged = Math.max(me.judged, me.back); me.out = null; me.why = ''; save();
        };
        /** Rounds whose answer time has come, one after the other (also those that passed while the phone was asleep). */
        const judge = (t) => {
            for (const r of list) {
                if (r.n <= me.judged || t < r.steps.at(-1).at) continue;
                me.judged = r.n; save();
                hits = 0;
                const why = me.out ? '' : rules.lost(r, me.picks[r.n], ui);
                if (why) ui.out(r, why);
            }
        };
        motion.felt = (m) => {
            ui.t = now() - start;
            const cur = Party.at(list, ui.t);
            if (cur && rules.move && !me.out && !me.won && cur.round.n > (me.back || 0)) rules.move(m, cur.round, cur.step, ui);
        };

        const here = screen = () => {
            const t = ui.t = now() - start;
            judge(t); talk(t);
            if (me.won) {
                stage('win', `<div class="huge">🏆</div><h1>Winner!</h1><h1>${esc(me.name)}</h1><p>${game.icon} ${game.name}</p><p id="stamp"></p><a href="#">Done</a>`, 'won');
                $('stamp').textContent = `${code} · ${new Date(now()).toLocaleTimeString()}`;   // it moves: a picture of this screen does not
                return;
            }
            if (me.winner) return void stage('out', `<div class="huge">🏆</div><h1>${names(me.winner, 5)}</h1><p>${me.winner.length > 1 ? 'are the winners' : 'is the winner'}!</p>${me.out ? `<p>You went out in round ${me.out}. ${me.why}</p>` : ''}<a href="#">Next game</a>`, 'winner');
            const cur = Party.at(list, t);
            const crowd = $('crowd');
            if (crowd) crowd.textContent = !hostSees() && t - ui.loadedAt > 5000 ? '⚠️ The host cannot see you: check your internet' : hostCounts() && t >= 0 ? `👥 ${line.state.left} of ${line.state.of} left` : '';
            if (me.out) {
                if (stage('out', `<div class="huge">❌</div><h1>Out!</h1><p>Round ${me.out}. ${me.why}</p><p id="crowd"></p>${cur ? '<button type="button" id="back">The host says I am back in</button>' : ''}<a href="#">Leave</a>`, `out ${me.out} ${!!cur}`)) {
                    twoTaps('#back', 'Did the host say so? Tap again', () => {
                        const c = Party.at(list, now() - start);
                        if (!c) return;
                        me.out = null; me.judged = me.back = c.round.n; save();   // from the next round on
                    });
                }
                return;
            }
            if (t < 0) {
                const asleep = game.sensor && !motion.listener;   // the page was reloaded: the sensor needs a new tap
                if (stage('wait', `<h1>${game.icon} ${game.name}</h1><p><b>✅ You are in, ${esc(me.name)}!</b></p>${TEACH}<div class="code" id="left"></div><p id="wait-text"></p><p>Keep this page open.</p><p id="crowd"></p>${asleep ? TURN_ON : ''}`, 'lobby' + asleep)) $('sensor')?.addEventListener('click', motionOn);
                teach(game, t);
                $('left').textContent = -t > LONG ? '⏳' : clock(-t);
                $('wait-text').textContent = -t > LONG ? 'The host will start the game.' : '';
                return;
            }
            if (!cur) return void stage('win', '<div class="huge">🏆</div><h1>You survived every round!</h1><p>Look at the big screen. No winner there? Go to the host, and take your phone.</p><a href="#">Done</a>', 'end');

            const { round: r, step } = cur, key = `${r.n} ${step.name}`, head = `<p class="round">Round ${r.n} <span id="crowd"></span></p>`;
            if (r.n <= (me.back || 0)) return void stage('wait', `${head}<h1>Back in!</h1><p>You play again from the next round.</p>`, 'back');
            ui.step = step;
            const v = step.name === 'answer' ? { tone: 'go', html: `${huge('✅')}<h1>Still in!</h1><p>${rules.safe(r, me.picks[r.n], ui)}</p>${LAST}` } : rules.phone(r, step.name, ui);
            const asleep = game.sensor && !motion.listener ? WAKE : '';
            if (stage(v.tone ?? 'wait', head + hint(game, r, step) + v.html + asleep, `${key} ${v.key ?? ''}${asleep && 'asleep'}`)) { v.after?.(); $('sensor')?.addEventListener('click', motionOn); }
            moveBar(step, t);
            const last = $('last');
            if (last) last.hidden = hostCounts();   // the host's screen finds the winner by itself
            if (last && !last.dataset.on) { last.dataset.on = '1'; twoTaps('#last', 'Really the last one? Tap again', () => { me.won = true; save(); }); }
        };
    }

    // ---------- which page

    async function route() {
        const hash = decodeURIComponent(location.hash.slice(1));
        screen = null; Music.stop(); Tube.hide(); motion.felt = null; $('board').hidden = true;
        if (!hash) return home();
        if (hash === 'host') return hostForm(null);
        await syncClock();
        if (decodeURIComponent(location.hash.slice(1)) !== hash) return;   // left meanwhile
        const host = hash.startsWith('host-'), [code, roomCode] = (host ? hash.slice(5) : hash).split('-'), g = Party.decode(code, now());
        if (!g) return home('That code is not right. It has 6 numbers: check them on the big screen.');
        if (host) { hostScreen(g, Party.decode(roomCode ?? code, now()) ?? g); keepAwake(); return; }
        const me = store.load('party', (v) => (v.room ?? v.code) === g.code && (v.roomAt ?? v.planned) === g.start && v.picks && Number.isInteger(v.judged)), mine = me && Party.decode(me.code, now());
        if (mine && Math.abs(now() - mine.start) < 3600000) return play(mine, me, g);   // the page was closed or reloaded: go on
        plain('<h1>🎄 One moment…</h1>');
        const here = screen = () => {}, game = await current(g).catch(() => g);
        if (screen !== here) return;
        if (me && game.code !== me.code) enter(game, g, me).catch(() => joinPage(game, g, me.name)); else joinPage(game, g);
    }
    addEventListener('hashchange', route);
    setInterval(() => screen?.(), 50);
    route();
})();

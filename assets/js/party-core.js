/* Party games without a server. The 5-character code holds the game and its start time, and is also the seed of every random
   choice, so all phones with the same code work out the same rounds by themselves, in time with each other. There is no limit to
   the number of players, and nothing is sent anywhere: who is out is known only to that player's own phone.
   No page code in here (tests load it in Node). */
const Party = (() => {
    'use strict';
    const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // no I, L, O, U
    const SLOT = 10000, SLOTS = 32768;   // the start time in steps of 10 s; the code repeats after about 3.8 days
    const GAMES = [
        { id: 'freeze', kind: 'move', icon: '⛄', name: 'Freeze!', how: 'Hold your phone and dance. When the music stops, freeze! Your phone feels it when you move, and when you do not dance.', sensor: true },
        { id: 'coal', kind: 'luck', icon: '🎁', name: 'Naughty or Nice', how: 'Pick one of three presents each round. One hides coal: whoever picked it is out. Pure luck.' },
        { id: 'quick', kind: 'speed', icon: '⚡', name: 'Quick Elf', how: 'Find and tap the right picture before the time runs out. Every round is faster. Wrong or late: out.' },
        { id: 'quiz', kind: 'brain', icon: '🎅', name: 'Christmas True or False', how: 'True or false? A wrong answer, or none, and you are out.' },
        { id: 'says', kind: 'brain', icon: '📣', name: 'Santa Says', how: 'Do it only when it starts with "Santa says". Tap when he did not say so, or miss it when he did, and you are out.' },
        { id: 'list', kind: 'brain', icon: '📜', name: "Santa's List", how: 'Remember the pictures and tap them in the same order. The list gets longer every round, and every phone has a different one.' },
        { id: 'clock', kind: 'speed', icon: '⏱️', name: 'Secret Seconds', how: 'Count the seconds in your head and tap at the right moment. Too far off and you are out.' },
        { id: 'santa', kind: 'speed', icon: '👀', name: 'Wait for Santa', how: 'Tap the moment Santa appears. Tap for anybody else, or too slowly, and you are out.' },
        { id: 'wrap', kind: 'speed', icon: '🎀', name: 'Wrap It!', how: 'Tap as fast as you can to wrap enough presents. Every round needs more. Use all your fingers!' },
        { id: 'tray', kind: 'move', icon: '🍹', name: 'Do Not Spill', how: 'Your phone is a tray: lay it flat on your open hand, screen up. Do what it says without tilting it.', sensor: true },
        { id: 'corners', kind: 'luck', icon: '🏃', name: 'Four Corners', how: 'Name the corners of the room: Tree, Star, Bell and Snowman. Go to one while the music plays and tap it on your phone. Unlucky corners are out.' },
        { id: 'emoji', kind: 'brain', icon: '🎬', name: 'Emoji Carols', how: 'Which Christmas song or film do the pictures show?' },
        { id: 'sleigh', kind: 'speed', icon: '🛷', name: 'Stop the Sleigh', how: 'The sleigh flies left and right. Tap to stop it on the roof. The roof gets smaller and the sleigh faster.' },
        { id: 'odd', kind: 'speed', icon: '🔍', name: 'Odd One Out', how: 'One picture is different. Find it and tap it before the time runs out.' },
        { id: 'sums', kind: 'brain', icon: '🧮', name: 'Santa Sums', how: 'Work out the sum and tap the answer. Less time every round.' },
        { id: 'shake', kind: 'move', icon: '🌨️', name: 'Snow Globe', how: 'Shake your phone like a snow globe, often enough before the time runs out. Hold it tight!', sensor: true },
    ];
    const KINDS = { luck: '🍀 Pure luck: big crowds', move: '🕺 Get moving', speed: '⚡ Fast fingers', brain: '🧠 Use your head' };
    const PRESENTS = ['🎁', '🧦', '🎄'];
    const PICTURES = ['🎄', '🎅', '🦌', '⛄', '🎁', '🔔', '⭐', '🍪', '🧦', '🕯️', '❄️', '🧣', '🍬', '🛷', '👼', '🧤'];
    const COLORS = ['Red', 'Green', 'Blue', 'Yellow'];
    const LIST = ['🎄', '🎅', '⛄', '🎁', '🔔', '⭐'];
    const ORDERS = ['Stand very still', 'Stand on one leg', 'Turn around once', 'Walk three steps and come back', 'Bend your knees, then stand up', 'Hold it above your head',
        'Touch your knee with your other hand', 'Take three steps backwards', 'Sing "Jingle Bells"', 'Shake hands with somebody', 'Wave to the host', 'Dance with your hips', 'Swap hands',
        'Stand on your toes', 'Touch the floor with your other hand', 'Turn around the other way'];
    const CORNERS = [['🎄', 'Tree'], ['⭐', 'Star'], ['🔔', 'Bell'], ['⛄', 'Snowman']];
    const PAIRS = [['🎅', '🤶'], ['⛄', '☃️'], ['⭐', '🌟'], ['🎄', '🌲'], ['🔔', '🛎️'], ['🎁', '📦'], ['😀', '😃'], ['🦌', '🐐'], ['😇', '🙂'], ['🍪', '🥮'], ['🧦', '🧤']];
    const EMOJI = [
        ['🔔🔔🎸', 'Jingle Bell Rock'], ['🤫🌙', 'Silent Night'], ['🔴👃🦌', 'Rudolph the Red-Nosed Reindeer'], ['⬜🎄', 'White Christmas'], ['😢🟦🎄', 'Blue Christmas'],
        ['🏠👦😱', 'Home Alone'], ['🥁👦', 'The Little Drummer Boy'], ['👀👩💋🎅', 'I Saw Mommy Kissing Santa Claus'], ['🎅➡️🏙️', "Santa Claus Is Comin' to Town"],
        ['1️⃣2️⃣📅🎄', 'The Twelve Days of Christmas'], ['⛄🎩🕺', 'Frosty the Snowman'], ['🚂❄️🎟️', 'The Polar Express'], ['💚😠🎁', 'How the Grinch Stole Christmas'],
        ['📯👼🎶', 'Hark! The Herald Angels Sing'], ['😀➡️🌍', 'Joy to the World'], ['👑👑👑', 'We Three Kings'], ['⏮️🎄❤️💔', 'Last Christmas'], ['🎁❌👉😍', 'All I Want for Christmas Is You'],
        ['🧝🗽🍝', 'Elf'], ['👻👻👻💰', 'A Christmas Carol'], ['👶🐄🌾', 'Away in a Manger'], ['🎄📥❤️❤️', 'Christmas in Our Hearts'], ['🎅👶💍', 'Santa Baby'],
    ];
    const QUIZ = [
        ["Rudolph's nose is green.", false, 'It is red.'],
        ['"Silent Night" was first sung in Austria.', true, 'In Oberndorf, in 1818.'],
        ['In "The Twelve Days of Christmas", day five brings five golden rings.', true, 'Five golden rings!'],
        ['In "The Twelve Days of Christmas", the partridge sits in an apple tree.', false, 'It is a pear tree.'],
        ['Simbang Gabi is a series of nine dawn Masses.', true, 'From December 16 to 24.'],
        ['Female reindeer can grow antlers.', true, 'They are the only female deer that normally do.'],
        ['Christmas Island is in the Indian Ocean.', true, 'It belongs to Australia.'],
        ['The Grinch stole Christmas from Whoville.', true, 'And then he gave it back.'],
        ['In the song, Frosty the Snowman has a carrot nose.', false, 'He has a button nose.'],
        ['In Australia, Christmas is in summer.', true, 'December is summer in the south.'],
        ['The traditional Filipino parol is shaped like a star.', true, 'It stands for the Star of Bethlehem.'],
        ['The Giant Lantern Festival is held in San Fernando, Pampanga.', true, 'Every December.'],
        ['Boxing Day is December 24.', false, 'It is December 26.'],
        ["Dasher and Dancer are two of Santa's reindeer.", true, 'Then come Prancer and Vixen.'],
        ['Poinsettias first came from Mexico.', true, 'They grow wild there.'],
        ['Bing Crosby sang "White Christmas".', true, 'In 1942.'],
        ["In Home Alone, Kevin's family flies to London.", false, 'They fly to Paris.'],
        ["Scrooge's dead business partner is Jacob Marley.", true, 'He comes back as a ghost, in chains.'],
        ['Snowflakes usually have eight sides.', false, 'They have six.'],
        ['Mozart wrote the music of The Nutcracker.', false, 'Tchaikovsky did.'],
        ["Noche Buena is eaten on New Year's Eve.", false, 'On Christmas Eve. New Year has Media Noche.'],
        ['"Feliz Navidad" means "Merry Christmas" in Spanish.', true, 'Feliz Navidad!'],
        ['The Wise Men brought gold, silver and myrrh.', false, 'Gold, frankincense and myrrh.'],
        ['The North Pole is on solid land.', false, 'It is on sea ice, over the Arctic Ocean.'],
    ];

    function random(text) {   // the same text always gives the same row of numbers from 0 to 1
        let s = 2166136261;
        for (const c of text) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
        return () => {
            s = (s + 0x6D2B79F5) | 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function shuffle(list, rnd) {
        const a = [...list];
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }

    /** The 5th character: a code with one wrong character is refused, instead of being another game. */
    const checkLetter = (code) => ALPHABET[[1, 3, 5, 7].reduce((v, w, i) => v + w * ALPHABET.indexOf(code[i]), 11) % 32];

    /** The code of `gameId` starting at about `start` (ms); the real start is decode(code).start. */
    function encode(gameId, start, salt = Math.floor(Math.random() * 2)) {
        // 4 bits: the game (at most 16), 15: the start, 1: chance
        const n = GAMES.findIndex((g) => g.id === gameId) * 65536 + (Math.ceil(start / SLOT) % SLOTS) * 2 + salt;
        const code = [15, 10, 5, 0].map((b) => ALPHABET[(n >> b) & 31]).join('');
        return code + checkLetter(code);
    }
    /** { code, game, start } of a typed or scanned code (the start nearest to `now`), or null when it is not a code. */
    function decode(text, now) {
        const code = String(text).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
        if (code.length !== 5 || [...code].some((c) => !ALPHABET.includes(c)) || code[4] !== checkLetter(code)) return null;
        const n = [...code.slice(0, 4)].reduce((v, c) => v * 32 + ALPHABET.indexOf(c), 0);
        if (!GAMES[n >> 16]) return null;
        const slot = (n >> 1) & (SLOTS - 1), cur = Math.round(now / SLOT);
        let diff = (slot - cur) % SLOTS;
        if (diff > SLOTS / 2) diff -= SLOTS; else if (diff < -SLOTS / 2) diff += SLOTS;
        return { code, game: GAMES[n >> 16], start: (cur + diff) * SLOT };
    }

    /**
     * All rounds of a game; times are ms after its start. Each round has steps [{ name, at, end }]:
     *   freeze: dance, freeze · coal, quiz and says: ask, answer · list: show, ask, answer · the others: ready, ask, answer
     */
    function rounds(game, code) {
        const rnd = random(code), out = [];
        let t = 0;
        const add = (data, ...steps) => {
            const r = { n: out.length + 1, ...data, steps: steps.map(([name, ms]) => ({ name, at: t, end: (t += ms) })) };
            r.at = r.steps[0].at; r.end = t;
            out.push(r);
        };
        const between = (a, b) => Math.round(a + rnd() * (b - a));
        if (game === 'freeze') {
            for (let i = 0; i < 20; i++) add({ limit: Math.max(0.7, 2.6 * 0.88 ** i) }, ['dance', between(5000, 12000)], ['freeze', between(4500, 7000)]);
        } else if (game === 'coal') {
            for (let i = 0; i < 25; i++) add({ coal: Math.floor(rnd() * 3) }, ['ask', i < 3 ? 10000 : 7000], ['answer', 5000]);
        } else if (game === 'quick') {
            let last = '';
            for (let i = 0; i < 26; i++) {
                const target = shuffle(PICTURES.filter((p) => p !== last), rnd)[0];
                last = target;
                add({ target, cells: i < 4 ? 9 : 16 }, ['ready', 2500], ['ask', Math.round(Math.max(600, 5000 * 0.86 ** i))], ['answer', 2000]);
            }
        } else if (game === 'says') {
            for (let i = 0; i < 26; i++) {
                const says = i === 0 || rnd() < 0.6, who = says ? 'Santa says:' : shuffle(['The elf says:', 'Rudolph says:', 'Quick!', 'Hurry up:'], rnd)[0];
                const not = i > 2 && rnd() < 0.25, color = COLORS[Math.floor(rnd() * 4)];
                add({ says, not, color, text: `${who} ${not ? `tap any colour but ${color}` : `tap ${color}`}` }, ['ask', Math.round(Math.max(1300, 4500 * 0.9 ** i))], ['answer', 2500]);
            }
        } else if (game === 'list') {
            for (let i = 0; i < 14; i++) { const pace = Math.max(650, 1100 - 40 * i); add({ length: 3 + i, pace }, ['show', (3 + i) * pace], ['ask', 3000 + 900 * (3 + i)], ['answer', 4000]); }
        } else if (game === 'clock') {
            for (let i = 0; i < 16; i++) { const secs = Math.floor(4 + rnd() * 9); add({ secs, slack: Math.round(Math.max(150, 2500 * 0.84 ** i) / 50) * 50 }, ['ready', 4000], ['ask', secs * 1000 + 4000], ['answer', 4500]); }
        } else if (game === 'santa') {
            for (let i = 0; i < 24; i++) {
                const shows = [];
                let when = between(1000, 2000);
                for (let k = Math.floor(rnd() * 5); k > 0; k--) { shows.push({ at: when, who: shuffle(['🦌', '⛄', '🧝', '🤶', '🎄'], rnd)[0] }); when += between(700, 1700); }
                shows.push({ at: when, who: '🎅' });
                const limit = Math.round(Math.max(380, 1600 * 0.88 ** i));
                add({ shows, when, limit }, ['ready', 2000], ['ask', when + limit], ['answer', 3000]);
            }
        } else if (game === 'wrap') {
            for (let i = 0; i < 18; i++) add({ need: Math.round(14 + 3.2 * i) }, ['ready', 3000], ['ask', 7000], ['answer', 4000]);
        } else if (game === 'tray') {
            for (const [i, order] of shuffle(ORDERS, rnd).entries()) add({ order, limit: Math.round(Math.max(8, 32 * 0.9 ** i)) }, ['ready', 5000], ['ask', between(8000, 11000)], ['answer', 2500]);
        } else if (game === 'corners') {
            for (let i = 0; i < 14; i++) add({ bad: shuffle([0, 1, 2, 3], rnd).slice(0, i < 4 ? 1 : 2) }, ['ask', i < 4 ? 15000 : 11000], ['answer', 7000]);   // later: two corners at once
        } else if (game === 'emoji') {
            for (const [text, name] of shuffle(EMOJI, rnd)) {
                const others = shuffle(EMOJI.filter((e) => e[1] !== name), rnd).slice(0, 3).map((e) => e[1]);
                add({ text, name, names: [name, ...others] }, ['ask', out.length < 8 ? 12000 : 8000], ['answer', 5000]);
            }
        } else if (game === 'sleigh') {
            for (let i = 0; i < 20; i++) {   // width and place of the roof in % of the way; period: there and back
                const width = Math.max(9, 34 * 0.9 ** i);
                add({ width, from: 5 + rnd() * (90 - width), period: Math.round(Math.max(1100, 3400 * 0.92 ** i)) }, ['ready', 2500], ['ask', 7000], ['answer', 3000]);
            }
        } else if (game === 'odd') {
            const order = [...shuffle(PAIRS, rnd), ...shuffle(PAIRS, rnd)];
            for (let i = 0; i < 20; i++) add({ pair: rnd() < 0.5 ? order[i] : [...order[i]].reverse(), side: i < 3 ? 4 : i < 8 ? 5 : 6 }, ['ask', Math.round(Math.max(2000, 10000 * 0.9 ** i))], ['answer', 2500]);
        } else if (game === 'sums') {
            for (let i = 0; i < 24; i++) {
                const n = (a, b) => Math.floor(a + rnd() * (b - a + 1)), top = 9 + 3 * i, kind = i < 4 ? 0 : n(0, i < 8 ? 1 : 2);
                let a = n(2, top), b = n(2, top);
                if (kind === 1 && a < b) [a, b] = [b, a];
                if (kind === 2) { a = n(3, 12); b = n(3, 9); }
                const result = [a + b, a - b, a * b][kind], near = shuffle([-10, -3, -2, -1, 1, 2, 3, 10], rnd).map((d) => result + d).filter((v) => v >= 0);
                add({ text: `${a} ${'+−×'[kind]} ${b}`, result, results: [result, ...near.slice(0, 3)] }, ['ask', Math.round(Math.max(2500, 8000 * 0.94 ** i))], ['answer', 2500]);
            }
        } else if (game === 'shake') {
            for (let i = 0; i < 18; i++) add({ need: 8 + 2 * i }, ['ready', 3000], ['ask', 7000], ['answer', 4000]);
        } else {
            for (const [text, truth, why] of shuffle(QUIZ, rnd)) add({ text, truth, why }, ['ask', 11000], ['answer', 6000]);
        }
        return out;
    }
    /** "Santa's List" of one phone (`seed`: its own number, so that looking at a neighbour does not help). */
    function pictures(code, seed, round) {
        const rnd = random(`${code}/${seed}/${round.n}`);
        return Array.from({ length: round.length }, () => LIST[Math.floor(rnd() * LIST.length)]);
    }
    /** Where the sleigh is, in % of the way, `t` ms into the step: there and back. */
    const sleighAt = (round, t) => { const p = (t % round.period) / round.period; return 100 * (p < 0.5 ? 2 * p : 2 - 2 * p); };
    /** What happens `t` ms after the start: { round, step }; null before the start and after the last round. */
    function at(list, t) {
        const round = list.find((r) => t >= r.at && t < r.end);
        return round ? { round, step: round.steps.find((s) => t < s.end) } : null;
    }
    return { ALPHABET, GAMES, KINDS, CORNERS, PAIRS, EMOJI, PRESENTS, PICTURES, COLORS, LIST, QUIZ, random, shuffle, encode, decode, rounds, pictures, sleighAt, at };
})();
if (typeof module !== 'undefined') module.exports = Party;

/* Party games. The 6-digit code holds the game and its start time, and is also the seed of every random choice, so all phones
   with the same code work out the same rounds by themselves, in time with each other. There is no limit to the number of players.
   (Names, who is out and an earlier start travel through a database: party-live.js.)
   No page code in here (tests load it in Node). */
const Party = (() => {
    'use strict';
    const SLOT = 10000, SLOTS = 3125;   // the start time in steps of 10 s; the code repeats after 8 hours and 40 minutes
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
        { id: 'rps', kind: 'luck', icon: '✊', name: 'Beat Santa', how: 'Rock, paper, scissors against Santa. Lose and you are out. A draw is safe.' },
        { id: 'higher', kind: 'luck', icon: '🎲', name: 'Higher or Lower', how: 'Will the next number, from 1 to 100, be higher or lower? Guess wrong and you are out.' },
        { id: 'ink', kind: 'speed', icon: '🎨', name: 'Colour Trick', how: 'The word says one colour and is painted in another. Read what to tap: the PAINT or the WORD.' },
        { id: 'count', kind: 'brain', icon: '🔢', name: 'How Many?', how: 'Pictures show for a moment. How many were there? Later, others hide between them.' },
        { id: 'light', kind: 'speed', icon: '🚦', name: 'Red Light, Green Light', how: 'Every tap is a step. Take enough steps while the light is green. Tap on red and you are out.' },
        { id: 'whack', kind: 'speed', icon: '🧺', name: 'Catch the Gifts', how: 'Gifts pop up all over your phone. Tap enough of them before they are gone. Touch a bomb and you are out.' },
        { id: 'missing', kind: 'brain', icon: '❓', name: 'What Is Missing?', how: 'Look at the pictures well. Then one of them is gone. Which one?' },
        { id: 'words', kind: 'brain', icon: '🔤', name: 'Mixed-Up Words', how: 'The letters of a Christmas word are mixed up. Which word is it?' },
    ];
    // The tutorial: three short steps of each game. The third word is the step of a round in which it flashes again, in round 1.
    const STEPS = {
        freeze: [['💃', 'Dance while the music plays', 'dance'], ['⛄', 'Music stops: freeze!', 'freeze'], ['❌', 'You move, or never danced: out']],
        coal: [['🎁', 'Three presents, one hides coal'], ['👆', 'Tap one present', 'ask'], ['❌', 'You picked the coal: out']],
        quick: [['👀', 'Remember the picture', 'ready'], ['⚡', 'Find it and tap it, fast', 'ask'], ['❌', 'Wrong or late: out']],
        quiz: [['📖', 'Read the sentence'], ['👆', 'Tap True or False', 'ask'], ['❌', 'Wrong or late: out']],
        says: [['📣', 'Tap only if "Santa says"', 'ask'], ['🤫', 'Anybody else says it: do not tap'], ['❌', 'Fooled or late: out']],
        list: [['👀', 'Remember the pictures in order', 'show'], ['👆', 'Tap them in the same order', 'ask'], ['❌', 'One mistake, or late: out']],
        clock: [['🔢', 'See how many seconds', 'ready'], ['🤫', 'Count in your head, then tap'], ['❌', 'Too early or too late: out']],
        santa: [['👀', 'Watch your phone', 'ready'], ['🎅', 'Tap only when Santa appears', 'ask'], ['❌', 'Tapped too soon, or slow: out']],
        wrap: [['🖐️', 'Get your fingers ready', 'ready'], ['🎀', 'Tap, tap, tap, as fast as you can', 'ask'], ['❌', 'Not enough taps: out']],
        tray: [['🍹', 'Lay the phone flat on your hand', 'ready'], ['🕺', 'Do what it says, keep it flat', 'ask'], ['❌', 'You tilt it too much: out']],
        corners: [['🏃', 'Go to a corner of the room'], ['👆', 'Tap your corner', 'ask'], ['❌', 'An unlucky corner: out']],
        emoji: [['🎬', 'Look at the pictures'], ['👆', 'Tap the right song or film', 'ask'], ['❌', 'Wrong or late: out']],
        sleigh: [['🛷', 'Watch the sleigh fly', 'ready'], ['👆', 'Tap when it is over the roof', 'ask'], ['❌', 'You miss the roof: out']],
        odd: [['🔍', 'One picture is different'], ['👆', 'Find it and tap it', 'ask'], ['❌', 'Wrong or late: out']],
        sums: [['🧮', 'Work out the sum'], ['👆', 'Tap the answer', 'ask'], ['❌', 'Wrong or late: out']],
        shake: [['✊', 'Hold your phone tight', 'ready'], ['🌨️', 'Shake it, shake it!', 'ask'], ['❌', 'Not enough shakes: out']],
        rps: [['✊', 'Rock, paper or scissors?'], ['👆', 'Tap your hand', 'ask'], ['❌', 'Santa beats you: out']],
        higher: [['🎲', 'See the number'], ['👆', 'Next one higher or lower? Tap', 'ask'], ['❌', 'Wrong or late: out']],
        ink: [['🎨', 'Read what to tap: PAINT or WORD'], ['👆', 'Tap that colour', 'ask'], ['❌', 'Wrong or late: out']],
        count: [['👀', 'Count the pictures, fast', 'show'], ['👆', 'Tap how many there were', 'ask'], ['❌', 'Wrong or late: out']],
        light: [['🟢', 'Green light: tap, tap, tap!'], ['🛑', 'Red light: do not touch!', 'ready'], ['❌', 'Tap on red, or too few steps: out']],
        whack: [['🧺', 'Gifts pop up on your phone', 'ready'], ['🎁', 'Tap the gifts, not the bombs', 'ask'], ['❌', 'A bomb, or too few gifts: out']],
        missing: [['👀', 'Remember the pictures', 'show'], ['👆', 'Tap the one that is gone', 'ask'], ['❌', 'Wrong or late: out']],
        words: [['🔤', 'The letters are mixed up'], ['👆', 'Tap the right word', 'ask'], ['❌', 'Wrong or late: out']],
    };   // (Secret Seconds must not flash while the players count: it flashes once a second)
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
    const WORDS = ['SANTA', 'SLEIGH', 'REINDEER', 'SNOWMAN', 'PRESENT', 'STOCKING', 'CANDLE', 'ANGEL', 'CAROL', 'LANTERN', 'COOKIE', 'WREATH', 'CHIMNEY', 'RUDOLPH', 'SNOWFLAKE', 'TINSEL', 'RIBBON',
        'HOLLY', 'TURKEY', 'ORNAMENT', 'BETHLEHEM', 'DECEMBER', 'MISTLETOE', 'GINGERBREAD', 'BIBINGKA', 'PAROL', 'SHEPHERD', 'CHRISTMAS', 'FAMILY', 'MANGER'];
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

    // H. Michael Damm's check digit: one wrong digit, or two swapped ones, is always noticed, instead of being another game
    const DAMM = ['0317598642', '7092154863', '4206871359', '1750983426', '6123045978', '3674209581', '5869720134', '8945362017', '9438617205', '2581436790'];
    const checkDigit = (digits) => [...digits].reduce((row, d) => +DAMM[row][d], 0);

    /** The code of `gameId` starting at about `start` (ms); the real start is decode(code).start. */
    function encode(gameId, start) {
        // five digits: the game (32 at most) and the start; then the check digit
        const n = GAMES.findIndex((g) => g.id === gameId) * SLOTS + Math.ceil(start / SLOT) % SLOTS, digits = String(n).padStart(5, '0');
        return digits + checkDigit(digits);
    }
    /** { code, game, start } of a typed or scanned code (the start nearest to `now`), or null when it is not a code. */
    function decode(text, now) {
        const code = String(text).replace(/[\s.-]/g, '');
        if (!/^[0-9]{6}$/.test(code) || checkDigit(code)) return null;
        const n = +code.slice(0, 5), game = GAMES[Math.floor(n / SLOTS)];
        if (!game) return null;
        const slot = n % SLOTS, cur = Math.round(now / SLOT);
        let diff = (slot - cur) % SLOTS;
        if (diff > SLOTS / 2) diff -= SLOTS; else if (diff < -SLOTS / 2) diff += SLOTS;
        return { code, game, start: (cur + diff) * SLOT };
    }

    /**
     * All rounds of a game; times are ms after its start. Each round has steps [{ name, at, end }]:
     *   freeze: dance, freeze · coal, quiz and says: ask, answer · list, count and missing: show, ask, answer · the others: ask, answer, most after a ready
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
        } else if (game === 'rps') {
            for (let i = 0; i < 25; i++) add({ santa: Math.floor(rnd() * 3) }, ['ask', i < 3 ? 9000 : 6500], ['answer', 5000]);
        } else if (game === 'higher') {
            let from = between(35, 65);
            for (let i = 0; i < 25; i++) { let to = between(1, 99); if (to >= from) to++; add({ from, to }, ['ask', 7000], ['answer', 4500]); from = to; }
        } else if (game === 'ink') {
            for (let i = 0; i < 26; i++) {
                const [word, ink] = shuffle(COLORS, rnd), byInk = i < 3 || rnd() < 0.6;
                add({ word, ink, byInk, right: byInk ? ink : word }, ['ask', Math.round(Math.max(1300, 5000 * 0.9 ** i))], ['answer', 2500]);
            }
        } else if (game === 'count') {
            for (let i = 0; i < 18; i++) {
                const [what, other] = shuffle(['🎁', '⛄', '🎅', '🔔', '⭐', '🍪', '🦌'], rnd), count = Math.min(4 + Math.floor(i * 0.8), 15) + Math.floor(rnd() * 4), others = i < 4 ? 0 : Math.min(i, 11);
                // 30 places in a 5 x 6 grid, each a little off its middle
                const field = shuffle([...Array(30).keys()], rnd).slice(0, count + others).map((c, k) => ({ who: k < count ? what : other, x: 10 + (c % 5) * 20 + rnd() * 8 - 4, y: 9 + Math.floor(c / 5) * 16.4 + rnd() * 6 - 3 }));
                add({ what, count, field: shuffle(field, rnd), answers: [count, ...shuffle([-2, -1, 1, 2], rnd).slice(0, 3).map((d) => count + d)] }, ['show', Math.round(Math.max(1600, 4500 * 0.94 ** i))], ['ask', 6000], ['answer', 3000]);
            }
        } else if (game === 'light') {
            for (let i = 0; i < 18; i++) {
                const reds = [];
                let when = between(1200, 2600), green = 9000;
                while (when < 8000) { const end = Math.min(9000, when + between(900, 1900)); reds.push({ at: when, end }); green -= end - when; when = end + between(700, 2300); }
                add({ reds, need: Math.round(green / 1000 * Math.min(6, 2 + 0.25 * i)) }, ['ready', 3000], ['ask', 9000], ['answer', 4000]);
            }
        } else if (game === 'whack') {
            for (let i = 0; i < 18; i++) {
                const pops = [], life = Math.round(Math.max(700, 1700 * 0.94 ** i)), gap = Math.max(330, 750 * 0.95 ** i);
                for (let when = 300; when + life < 8000; when += gap) {
                    const used = pops.slice(-6).map((p) => p.cell);   // not where one may still be
                    pops.push({ at: Math.round(when), end: Math.round(when) + life, cell: shuffle([...Array(12).keys()].filter((c) => !used.includes(c)), rnd)[0], bomb: pops.length > 1 && rnd() < Math.min(0.3, 0.1 + 0.02 * i) });
                }
                add({ pops, need: Math.ceil(pops.filter((p) => !p.bomb).length * Math.min(0.85, 0.5 + 0.03 * i)) }, ['ready', 3000], ['ask', 8000], ['answer', 3500]);
            }
        } else if (game === 'missing') {
            for (let i = 0; i < 18; i++) {
                const count = Math.min(12, 4 + Math.floor(i * 0.7)), mixed = shuffle(PICTURES, rnd), all = mixed.slice(0, count), gone = all[0];
                add({ all: shuffle(all, rnd), left: shuffle(all.slice(1), rnd), gone, answers: [gone, ...mixed.slice(count, count + 3)] }, ['show', Math.round(count * Math.max(350, 900 * 0.94 ** i))], ['ask', 7000], ['answer', 3500]);
            }
        } else if (game === 'words') {
            for (const [i, word] of shuffle(WORDS, rnd).slice(0, 24).entries()) {
                let letters = word;
                while (letters === word) letters = shuffle(word, rnd).join('');
                const like = shuffle(WORDS.filter((w) => w !== word), rnd).sort((a, b) => Math.abs(a.length - word.length) - Math.abs(b.length - word.length));   // of about the same length
                add({ letters, word, words: [word, ...like.slice(0, 3)] }, ['ask', Math.round(Math.max(2500, 10000 * 0.92 ** i))], ['answer', 3000]);
            }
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
    /** Whether the light is red `t` ms into the step. */
    const isRed = (round, t) => round.reds.some((x) => t >= x.at && t < x.end);
    /** What happens `t` ms after the start: { round, step }; null before the start and after the last round. */
    function at(list, t) {
        const round = list.find((r) => t >= r.at && t < r.end);
        return round ? { round, step: round.steps.find((s) => t < s.end) } : null;
    }
    return { GAMES, STEPS, KINDS, CORNERS, PAIRS, EMOJI, PRESENTS, PICTURES, COLORS, LIST, WORDS, QUIZ, random, shuffle, encode, decode, rounds, pictures, sleighAt, isRed, at };
})();
if (typeof module !== 'undefined') module.exports = Party;

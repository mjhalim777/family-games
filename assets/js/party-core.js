/* Party games without a server. The 5-character code holds the game and its start time, and is also the seed of every random
   choice, so all phones with the same code work out the same rounds by themselves, in time with each other. There is no limit to
   the number of players, and nothing is sent anywhere: who is out is known only to that player's own phone.
   No page code in here (tests load it in Node). */
const Party = (() => {
    'use strict';
    const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // no I, L, O, U
    const SLOT = 10000, SLOTS = 32768;   // the start time in steps of 10 s; the code repeats after about 3.8 days
    const GAMES = [
        { id: 'freeze', icon: '⛄', name: 'Freeze!', how: 'Hold your phone and dance. When the music stops, freeze! Your phone feels it when you move, and when you do not dance.' },
        { id: 'coal', icon: '🎁', name: 'Naughty or Nice', how: 'Pick one of three presents each round. One hides coal: whoever picked it is out. Pure luck.' },
        { id: 'quick', icon: '⚡', name: 'Quick Elf', how: 'Find and tap the right picture before the time runs out. Every round is faster. Wrong or late: out.' },
        { id: 'quiz', icon: '🎅', name: 'Christmas True or False', how: 'True or false? A wrong answer, or none, and you are out.' },
    ];
    const PRESENTS = ['🎁', '🧦', '🎄'];
    const PICTURES = ['🎄', '🎅', '🦌', '⛄', '🎁', '🔔', '⭐', '🍪', '🧦', '🕯️', '❄️', '🧣', '🍬', '🛷', '👼', '🧤'];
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
    function encode(gameId, start, salt = Math.floor(Math.random() * 8)) {
        const n = GAMES.findIndex((g) => g.id === gameId) * 262144 + (Math.ceil(start / SLOT) % SLOTS) * 8 + salt;
        const code = [15, 10, 5, 0].map((b) => ALPHABET[(n >> b) & 31]).join('');
        return code + checkLetter(code);
    }
    /** { code, game, start } of a typed or scanned code (the start nearest to `now`), or null when it is not a code. */
    function decode(text, now) {
        const code = String(text).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
        if (code.length !== 5 || [...code].some((c) => !ALPHABET.includes(c)) || code[4] !== checkLetter(code)) return null;
        const n = [...code.slice(0, 4)].reduce((v, c) => v * 32 + ALPHABET.indexOf(c), 0);
        const slot = (n >> 3) & (SLOTS - 1), cur = Math.round(now / SLOT);
        let diff = (slot - cur) % SLOTS;
        if (diff > SLOTS / 2) diff -= SLOTS; else if (diff < -SLOTS / 2) diff += SLOTS;
        return { code, game: GAMES[n >> 18], start: (cur + diff) * SLOT };
    }

    /**
     * All rounds of a game; times are ms after its start. Each round has steps [{ name, at, end }]:
     *   freeze: dance, freeze · quick: ready, ask, answer · coal and quiz: ask, answer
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
        } else {
            for (const [text, truth, why] of shuffle(QUIZ, rnd)) add({ text, truth, why }, ['ask', 11000], ['answer', 6000]);
        }
        return out;
    }
    /** What happens `t` ms after the start: { round, step }; null before the start and after the last round. */
    function at(list, t) {
        const round = list.find((r) => t >= r.at && t < r.end);
        return round ? { round, step: round.steps.find((s) => t < s.end) } : null;
    }
    return { GAMES, PRESENTS, PICTURES, QUIZ, random, shuffle, encode, decode, rounds, at };
})();
if (typeof module !== 'undefined') module.exports = Party;

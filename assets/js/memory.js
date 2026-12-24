(() => {
    const SYMBOLS = ['🐶', '🐱', '🦊', '🐼', '🐸', '🦁', '🐵', '🐧', '🍎', '🍌', '🍓', '🍉', '⚽', '🚗', '🎈', '⭐'];
    const PAIRS = 8;
    let players = 1, best = store.load('memory-best', (v) => Number.isInteger(v) && v >= PAIRS);
    let cards, open, timer, moves, found, turn, scores;

    function shuffle(list) {
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    }

    function show(card, state) {   // state: '' (face down), 'open' or 'matched'
        card.state = state;
        card.el.className = 'mem-card ' + state;
        card.el.textContent = state ? card.symbol : '';
        card.el.setAttribute('aria-label', `Card ${card.nr}: ${state ? card.symbol : 'face down'}`);
    }

    function say(text, win = false) {
        $('status').textContent = text;
        $('status').className = 'status' + (win ? ' win' : '');
    }

    function showScores() {
        $('label-a').textContent = players === 1 ? 'Moves' : 'Player 1';
        $('label-b').textContent = players === 1 ? 'Best' : 'Player 2';
        $('score-a').textContent = players === 1 ? moves : scores[1];
        $('score-b').textContent = players === 1 ? (best ?? '–') : scores[2];
    }

    function newGame() {
        clearTimeout(timer);
        timer = null; open = []; moves = 0; found = 0; turn = 1; scores = { 1: 0, 2: 0 };
        const picked = shuffle([...SYMBOLS]).slice(0, PAIRS);
        cards = shuffle([...picked, ...picked]).map((symbol, i) => {
            const card = { symbol, nr: i + 1, el: document.createElement('button') };
            card.el.type = 'button';
            card.el.addEventListener('click', () => flip(card));
            show(card, '');
            return card;
        });
        $('board').replaceChildren(...cards.map((c) => c.el));
        document.querySelectorAll('[data-players]').forEach((b) => {
            b.classList.toggle('btn-ghost', +b.dataset.players !== players);
            b.setAttribute('aria-pressed', +b.dataset.players === players);
        });
        say(players === 1 ? 'Find all the pairs!' : "Player 1's turn");
        showScores();
    }

    function flip(card) {
        if (timer || card.state) return;
        show(card, 'open');
        open.push(card);
        if (open.length < 2) return;
        const [a, b] = open;
        open = [];
        moves++;
        if (a.symbol === b.symbol) {
            show(a, 'matched'); show(b, 'matched');
            found++; scores[turn]++;
            if (players === 2) say(`Match! Player ${turn} goes again.`);
            if (found === PAIRS) finish();
        } else {
            timer = setTimeout(() => {
                timer = null;
                show(a, ''); show(b, '');
                if (players === 2) { turn = 3 - turn; say(`Player ${turn}'s turn`); }
            }, 900);
        }
        showScores();
    }

    function finish() {
        if (players === 1) {
            best = best === null ? moves : Math.min(best, moves);
            store.save('memory-best', best);
            say(`You found all pairs in ${moves} moves! 🎉`, true);
        } else say(scores[1] === scores[2] ? "It's a tie! 🤝" : `Player ${scores[1] > scores[2] ? 1 : 2} wins! 🎉`, true);
    }

    document.querySelectorAll('[data-players]').forEach((b) => b.addEventListener('click', () => { players = +b.dataset.players; newGame(); }));
    $('new').addEventListener('click', newGame);
    newGame();
})();

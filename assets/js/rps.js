(() => {
    const EMOJI = { rock: '✊', paper: '✋', scissors: '✌️' };
    const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const RESULT = { you: ['You win! 🎉', ' win'], cpu: ['Computer wins!', ' lose'], draw: ["It's a tie!", ''] };
    const newGame = () => ({ you: 0, cpu: 0, draw: 0, last: null });
    let g = store.load('rps', (v) => v.you >= 0 && v.cpu >= 0 && v.draw >= 0 && (!v.last || RESULT[v.last.outcome])) || newGame();

    function render() {
        store.save('rps', g);
        for (const k of ['you', 'cpu', 'draw']) $('score-' + k).textContent = g[k];
        $('result').hidden = !g.last;
        if (!g.last) { $('status').textContent = 'Make your move!'; $('status').className = 'status'; return; }
        const { you, cpu, outcome } = g.last, [text, cls] = RESULT[outcome];
        $('result').textContent = `${EMOJI[you]} vs ${EMOJI[cpu]}`;
        $('status').textContent = `${you[0].toUpperCase() + you.slice(1)} vs ${cpu} — ${text}`;
        $('status').className = 'status' + cls;
    }

    document.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
        const you = b.dataset.pick, cpu = pickOne(Object.keys(EMOJI));
        const outcome = you === cpu ? 'draw' : BEATS[you] === cpu ? 'you' : 'cpu';
        g[outcome]++;
        g.last = { you, cpu, outcome };
        render();
    }));
    $('reset').addEventListener('click', () => { g = newGame(); render(); });
    render();
})();

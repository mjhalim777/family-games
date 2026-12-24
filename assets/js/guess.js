(() => {
    const LEVELS = { easy: 20, medium: 100, hard: 1000 };
    const newGame = (level, best = null) => ({ level, secret: 1 + Math.floor(Math.random() * LEVELS[level]), history: [], best });
    let g = store.load('guess', (v) => v.secret >= 1 && v.secret <= LEVELS[v.level] && Array.isArray(v.history)) || newGame('medium');

    function render(error = '') {
        store.save('guess', g);
        const max = LEVELS[g.level], last = g.history.at(-1), done = last === g.secret;
        $('count').textContent = g.history.length;
        $('best').textContent = g.best ?? '–';
        $('status').textContent = done ? `Correct! It was ${g.secret}. You needed ${g.history.length} ${g.history.length === 1 ? 'guess' : 'guesses'}. 🎉`
            : last === undefined ? `I'm thinking of a number between 1 and ${max}…`
            : last < g.secret ? `${last} is too low ⬆️` : `${last} is too high ⬇️`;
        $('status').className = 'status' + (done ? ' win' : '');
        $('error').textContent = error;
        $('error').hidden = !error;
        $('guess-form').hidden = done;
        $('guess-form').style.display = done ? 'none' : '';   // .actions sets display, which beats [hidden]
        $('number').max = max;
        $('number').placeholder = `1–${max}`;
        $('number').value = '';
        $('level').value = g.level;
        $('history').replaceChildren(...g.history.map((n) => {
            const li = document.createElement('li');
            li.textContent = `${n} ${n < g.secret ? '⬆️' : n > g.secret ? '⬇️' : '✅'}`;
            return li;
        }));
    }

    $('guess-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const max = LEVELS[g.level], n = Number($('number').value || NaN);
        if (!Number.isInteger(n) || n < 1 || n > max) return render(`Enter a whole number from 1 to ${max}.`);
        g.history.push(n);
        if (n === g.secret) g.best = g.best === null ? g.history.length : Math.min(g.best, g.history.length);
        render();
        $('number').focus();
    });
    $('new-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const level = $('level').value;
        g = newGame(level, level === g.level ? g.best : null);   // a best score counts for its own level only
        render();
        $('number').focus();
    });
    render();
})();

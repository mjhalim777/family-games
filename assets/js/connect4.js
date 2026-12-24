(() => {
    const ROWS = 6, COLS = 7, NAMES = { 1: 'Red', 2: 'Yellow' };
    const newGame = (score = { 1: 0, 2: 0 }) => ({ board: Array.from({ length: ROWS }, () => Array(COLS).fill(0)), turn: 1, winner: null, line: [], score });
    let g = store.load('connect4', (v) => v.board.length === ROWS && v.board.every((r) => r.length === COLS) && v.score[1] >= 0 && Array.isArray(v.line)) || newGame();

    /** The winning cells through (r, c), or [] if none. */
    function winningLine(b, r, c) {
        for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
            const cells = [[r, c]];
            for (const s of [1, -1]) {
                for (let y = r + dr * s, x = c + dc * s; b[y]?.[x] === b[r][c]; y += dr * s, x += dc * s) cells.push([y, x]);
            }
            if (cells.length >= 4) return cells;
        }
        return [];
    }

    function drop(c) {
        if (g.winner) return;
        let r = ROWS - 1;
        while (r >= 0 && g.board[r][c]) r--;
        if (r < 0) return;
        g.board[r][c] = g.turn;
        g.line = winningLine(g.board, r, c);
        if (g.line.length) { g.winner = g.turn; g.score[g.turn]++; }
        else if (!g.board[0].includes(0)) g.winner = 'draw';
        else g.turn = 3 - g.turn;
        render();
    }

    const columns = Array.from({ length: COLS }, (_, c) => {
        const col = document.createElement('div'), button = document.createElement('button');
        col.className = 'c4-col';
        button.type = 'button';
        button.addEventListener('click', () => drop(c));
        const slots = Array.from({ length: ROWS }, () => button.appendChild(document.createElement('span')));
        col.append(button);
        $('board').append(col);
        return { button, slots };
    });

    function render() {
        store.save('connect4', g);
        const who = g.winner || g.turn;
        for (const p of [1, 2]) $('score-' + p).textContent = g.score[p];
        $('dot').className = g.winner === 'draw' ? '' : `dot p${who}`;
        $('message').textContent = g.winner === 'draw' ? "Board full — it's a draw!" : g.winner ? `${NAMES[who]} wins! 🎉` : `${NAMES[who]}'s turn — pick a column`;
        $('status').className = 'status' + (g.winner && g.winner !== 'draw' ? ' win' : '');
        columns.forEach(({ button, slots }, c) => {
            button.disabled = !!g.winner || g.board[0][c] !== 0;
            const discs = g.board.map((row) => row[c]).filter(Boolean).map((p) => NAMES[p]);
            button.setAttribute('aria-label', `Drop in column ${c + 1}. ` + (discs.length ? `From the top: ${discs.join(', ')}` : 'Empty'));
            slots.forEach((s, r) => {
                const v = g.board[r][c];
                s.className = `c4-slot ${v ? 'p' + v : 'empty'} ${g.line.some(([y, x]) => y === r && x === c) ? 'highlight' : ''}`;
            });
        });
        $('again').textContent = g.winner ? 'Play again' : 'Restart round';
    }

    $('again').addEventListener('click', () => { g = newGame(g.score); render(); });
    $('reset').addEventListener('click', () => { g = newGame(); render(); });
    render();
})();

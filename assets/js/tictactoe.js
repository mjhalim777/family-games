(() => {
    const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    const noScore = () => ({ X: 0, O: 0, draw: 0 });
    const newGame = (mode, score = noScore()) => ({ board: Array(9).fill(''), turn: 'X', mode, winner: null, line: [], score });
    let g = store.load('tictactoe', (v) => v.board.length === 9 && v.score.X >= 0 && Array.isArray(v.line)) || newGame('cpu');

    // Computer: win if possible, otherwise block, otherwise centre, corner, any.
    function computerMove(b) {
        for (const who of ['O', 'X']) {
            for (const line of LINES) {
                const free = line.filter((i) => b[i] === '');
                if (free.length === 1 && line.filter((i) => b[i] === who).length === 2) return free[0];
            }
        }
        if (b[4] === '') return 4;
        const corners = [0, 2, 6, 8].filter((i) => b[i] === '');
        return pickOne(corners.length ? corners : b.flatMap((v, i) => (v === '' ? [i] : [])));
    }

    function play(i) {
        if (g.winner || g.board[i] !== '') return;
        g.board[i] = g.turn;
        const line = LINES.find((l) => l.every((c) => g.board[c] === g.turn));
        if (line) { g.winner = g.turn; g.line = line; } else if (!g.board.includes('')) g.winner = 'draw';
        if (g.winner) g.score[g.winner]++;
        else g.turn = g.turn === 'X' ? 'O' : 'X';
    }

    const cells = g.board.map((_, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.addEventListener('click', () => {
            play(i);
            if (g.mode === 'cpu' && !g.winner && g.turn === 'O') play(computerMove(g.board));
            render();
        });
        $('board').append(b);
        return b;
    });

    function render() {
        store.save('tictactoe', g);
        const oName = g.mode === 'cpu' ? 'Computer' : 'Player O';
        const name = (p) => (p === 'X' ? 'Player X' : oName);
        document.querySelectorAll('[data-mode]').forEach((b) => {
            b.classList.toggle('btn-ghost', b.dataset.mode !== g.mode);
            b.setAttribute('aria-pressed', b.dataset.mode === g.mode);
        });
        for (const k of ['X', 'O', 'draw']) $('score-' + k).textContent = g.score[k];
        $('o-name').textContent = oName;
        $('status').textContent = g.winner === 'draw' ? "It's a draw!" : g.winner ? `${name(g.winner)} wins! 🎉` : `${name(g.turn)}'s turn`;
        $('status').className = 'status' + (g.winner && g.winner !== 'draw' ? (g.mode === 'cpu' && g.winner === 'O' ? ' lose' : ' win') : '');
        cells.forEach((b, i) => {
            const v = g.board[i];
            b.textContent = v;
            b.className = `ttt-cell ${v.toLowerCase()} ${g.line.includes(i) ? 'highlight' : ''}`;
            b.disabled = v !== '' || !!g.winner;
            b.setAttribute('aria-label', `Square ${i + 1}: ${v || 'empty'}`);
        });
        $('again').textContent = g.winner ? 'Play again' : 'Restart round';
    }

    document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { g = newGame(b.dataset.mode); render(); }));
    $('again').addEventListener('click', () => { g = newGame(g.mode, g.score); render(); });
    $('reset').addEventListener('click', () => { g = newGame(g.mode); render(); });
    render();
})();

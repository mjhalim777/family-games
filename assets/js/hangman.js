(() => {
    const LIVES = 6;
    const WORDS = {
        Animals: ['ELEPHANT', 'GIRAFFE', 'PENGUIN', 'DOLPHIN', 'KANGAROO', 'BUTTERFLY', 'CROCODILE', 'SQUIRREL'],
        Food: ['PANCAKE', 'SPAGHETTI', 'SANDWICH', 'BROCCOLI', 'CHOCOLATE', 'PINEAPPLE', 'POPCORN', 'COOKIE'],
        Home: ['KITCHEN', 'BLANKET', 'WINDOW', 'TELEVISION', 'BATHTUB', 'PILLOW', 'STAIRCASE', 'GARDEN'],
        Fun: ['BIRTHDAY', 'BALLOON', 'PICNIC', 'HOLIDAY', 'RAINBOW', 'TREASURE', 'SANDCASTLE', 'FIREWORKS'],
    };
    const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const newGame = () => { const category = pickOne(Object.keys(WORDS)); return { category, word: pickOne(WORDS[category]), guessed: [] }; };
    let g = store.load('hangman', (v) => WORDS[v.category].includes(v.word) && Array.isArray(v.guessed)) || newGame();

    const buttons = ALPHABET.map((l) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = l;
        b.addEventListener('click', () => { g.guessed.push(l); render(); });
        $('letters').append(b);
        return b;
    });

    function render() {
        store.save('hangman', g);
        const misses = g.guessed.filter((l) => !g.word.includes(l)).length;
        const won = [...g.word].every((l) => g.guessed.includes(l)), lost = misses >= LIVES;
        $('category').textContent = g.category;
        $('lives').textContent = '❤️'.repeat(LIVES - misses) + '🤍'.repeat(misses);
        $('lives').setAttribute('aria-label', `${LIVES - misses} lives left`);
        $('word').textContent = [...g.word].map((l) => (lost || g.guessed.includes(l) ? l : '_')).join('');
        $('status').textContent = won ? 'You got it! 🎉' : lost ? `Out of lives! The word was ${g.word}.` : 'Pick a letter';
        $('status').className = 'status' + (won ? ' win' : lost ? ' lose' : '');
        buttons.forEach((b, i) => {
            const used = g.guessed.includes(ALPHABET[i]);
            b.className = used ? (g.word.includes(ALPHABET[i]) ? 'hit' : 'miss') : '';
            b.disabled = used || won || lost;
        });
    }

    $('new').addEventListener('click', () => { g = newGame(); render(); });
    render();
})();

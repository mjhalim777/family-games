# Family Game Night

Six simple games for the whole family: Tic-Tac-Toe, Connect Four, Memory Match, Hangman, Guess the Number and Rock Paper Scissors.
Plain HTML, CSS and JavaScript: no server, no accounts, nothing to build. Scores stay in the player's own browser.

- **Publish:** repository Settings > Pages > Deploy from a branch > `main`, `/ (root)`.
- **Try it on your computer:** `python -m http.server` in this folder, then open http://localhost:8000
- **Add a game:** `games/<name>.html` + `assets/js/<name>.js`, a card in `index.html`, and its name in `GAMES` in `sw.js`.

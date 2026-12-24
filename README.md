# Family Game Night

Six simple games for the whole family: Tic-Tac-Toe, Connect Four, Memory Match, Hangman, Guess the Number and Rock Paper Scissors.
Plain HTML, CSS and JavaScript: no server, no accounts, nothing to build. Scores stay in the player's own browser.

## Party games (`games/party.html`)
Sixteen Christmas elimination games for any number of people, each on their own phone. The host opens "Host a game" on a big screen; everyone
scans the QR code or types the 5-character code, and taps "I'm in!" before the countdown ends.

There is no server behind it: the code holds the game and its start time, and every phone works out the same rounds from it
(`assets/js/party-core.js`). So the host's screen cannot know who is out. People show their phones, and a very determined cheater could cheat.

To add a party game: its rounds in `party-core.js` (`GAMES`, `rounds`), its screens in `PLAY` in `party.js`. All 16 places in the code
are taken: one more needs a bit from the start time (`SLOTS`), or takes the place of a game.

QR codes: `assets/js/vendor/qrcode.js`, qrcode-generator 1.4.4 by Kazuhiko Arase (MIT licence).

## The site
- **Publish:** repository Settings > Pages > Deploy from a branch > `main`, `/ (root)`.
- **Try it on your computer:** `python -m http.server` in this folder, then open http://localhost:8000
- **Add a game:** `games/<name>.html` + `assets/js/<name>.js`, a card in `index.html`, and its name in `GAMES` in `sw.js`.

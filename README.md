# Family Game Night

Six simple games for the whole family: Tic-Tac-Toe, Connect Four, Memory Match, Hangman, Guess the Number and Rock Paper Scissors.
Plain HTML, CSS and JavaScript: no server, no accounts, nothing to build. Scores stay in the player's own browser.

## Party games (`games/party.html`)
Twenty-four Christmas elimination games for any number of people, each on their own phone. The host opens "Host a game" on a big screen; everyone
scans the QR code or types the 6-digit code, types a name and taps "I'm in!" before the game starts: when the host taps "Start now", or when the countdown ends.

Every phone works out the same rounds from the code (`assets/js/party-core.js`), so the games themselves need no server. Each phone then reports
its player's name and whether they are out, and the host's screen counts who is left and announces the winner (`assets/js/party-live.js`).
They meet in the Firebase database of the [karaoke site](https://github.com/mjhalim777/karaoke): under `rooms/`, which its rules allow and its daily
clean-up empties after 7 days. Changed those rules or moved that database? Change `DB` in `party-live.js` too. Without a connection the games go on;
only the counting stops. Each phone judges its own player, so a very determined cheater could cheat.

The first game's code is the code of the room. "Next game" and "Change game" on the host's screen lead everybody in it to another game;
they keep their names, and latecomers still use the same code.

To add a party game: its rounds in `party-core.js` (`GAMES`, `rounds`), its tutorial (`STEPS`), its screens in `PLAY` in `party.js`. The code has room for 32
games; add new ones at the end of `GAMES`, or old codes mean another game.

Music: `assets/js/party-music.js`, a small synthesizer (no sound files) that plays old carols as budots, RnB and reggae on the host's screen. The host can choose a YouTube video
or playlist instead (`assets/js/party-youtube.js`, YouTube's own player); when that cannot play, the built-in music takes over.

QR codes: `assets/js/vendor/qrcode.js`, qrcode-generator 1.4.4 by Kazuhiko Arase (MIT licence).

## The site
- **Publish:** repository Settings > Pages > Deploy from a branch > `main`, `/ (root)`.
- **Try it on your computer:** `python -m http.server` in this folder, then open http://localhost:8000
- **Add a game:** `games/<name>.html` + `assets/js/<name>.js`, a card in `index.html`, and its name in `GAMES` in `sw.js`.

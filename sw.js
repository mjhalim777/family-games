/* Family Game Night service worker: makes the site installable and playable offline. The network comes first, so an update
   shows within minutes; the saved copy is used only when there is no connection. Adding a file to the site? Add it to FILES too.
   Cache names start with "family-games-" because other sites on the same github.io address share the cache storage. */
const PREFIX = 'family-games-', CACHE = PREFIX + 'v11';
const GAMES = ['tictactoe', 'connect4', 'memory', 'hangman', 'guess', 'rps'];
const FILES = ['./', 'manifest.webmanifest', 'assets/style.css', 'assets/dark.css', 'assets/party.css', 'assets/js/theme.js', 'assets/js/install.js', 'assets/js/store.js',
    'assets/img/icon-192.png', 'assets/img/icon-512.png', 'assets/img/apple-touch-icon.png',
    'games/party.html', 'assets/js/party-core.js', 'assets/js/party-live.js', 'assets/js/party-music.js', 'assets/js/party-youtube.js', 'assets/js/party.js', 'assets/js/vendor/qrcode.js',
    ...GAMES.flatMap((g) => [`games/${g}.html`, `assets/js/${g}.js`])];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
    self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(caches.keys()
        .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
        .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
    e.respondWith((async () => {
        const cache = await caches.open(CACHE);
        try {
            const r = await fetch(e.request);
            if (r.ok) e.waitUntil(cache.put(e.request, r.clone()));
            return r;
        } catch (err) {
            const saved = await cache.match(e.request, { ignoreSearch: true })
                || (e.request.mode === 'navigate' ? await cache.match('./') : null);
            if (saved) return saved;
            throw err;
        }
    })());
});

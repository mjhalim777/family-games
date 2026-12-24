/* Saved games and scores, in this browser only. Keys start with "family-games:" because every site on the same github.io
   address shares one storage. Without storage (private mode, full) the games still work; they just forget on reload. */
const store = {
    /** The saved value of `key`, or null when there is none or `ok(value)` says it is not usable. */
    load(key, ok) {
        try {
            const v = JSON.parse(localStorage.getItem('family-games:' + key));
            return v !== null && ok(v) ? v : null;
        } catch (e) { return null; }
    },
    save(key, value) {
        try { localStorage.setItem('family-games:' + key, JSON.stringify(value)); } catch (e) { /* not saved */ }
    },
};
const $ = (id) => document.getElementById(id);
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

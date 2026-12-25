/* The live part of the party games: every phone reports its player, the host's screen counts and names the winner.
   They meet in the Firebase database of the karaoke site (github.com/mjhalim777/karaoke), whose rules let anybody who knows a room code
   use that room; its daily clean-up deletes rooms after 7 days, names included.
     rooms/{ROOM}/party/{start}/players/{id}  { name, out: round or 0, judged: last round done, at }   written by that phone
     rooms/{ROOM}/party/{start}/state         { left, of, backs: [{ out, next }], win: { ids, names }, begin, next, at }   written by the host
   Short requests, not a permanent connection: the free plan allows only 100 of those at once.
   Without internet the games go on by the clock; only the counting stops. */
const Live = (() => {
    'use strict';
    const DB = 'https://karaoke-24c7c-default-rtdb.asia-southeast1.firebasedatabase.app';
    const ROOM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // the 32 letters of a karaoke room code: four of them hold more than six digits
    const NOW = { '.sv': 'timestamp' };
    const room = (code) => [15, 10, 5, 0].map((b) => ROOM[(code >> b) & 31]).join('');
    const path = (code, start) => `rooms/${room(code)}/party/${start}`;

    async function call(at, method = 'GET', body) {
        const r = await fetch(`${DB}/${at}.json${method === 'GET' ? '' : '?print=silent'}`, { method, body: body && JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(6000) });
        if (!r.ok) throw new Error(`Database: ${r.status}`);
        return method === 'GET' ? r.json() : null;
    }
    const get = (at) => call(at);
    const put = (at, value) => call(at, 'PUT', { ...value, at: NOW });
    /** The game at this path is over: the next one in the same room has the code `next`. */
    const lead = (at, next) => call(`${at}/state/next`, 'PUT', next);
    /** Lets the clean-up know this room. */
    const touch = (code) => call(`stats/activeRooms/${room(code)}`, 'PUT', NOW);

    const cleanName = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
    /** A player as another device wrote it: nothing in it can be trusted. */
    const player = (id, p) => ({ id, name: cleanName(p?.name) || '?', out: Number.isInteger(p?.out) ? p.out : 0, judged: Number.isInteger(p?.judged) ? p.judged : 0, at: p?.at });

    /**
     * Who is left, and what follows from it.
     * players: [{ id, out, judged, away }], backs: rounds whose losers all came back, over: no more rounds.
     * verdict: null, { win: players } or { back: round } when the last ones went out together.
     */
    function referee(players, backs, over) {
        const outIn = (p) => (backs.some((b) => b.out === p.out) ? 0 : p.out);
        const here = players.filter((p) => !p.away), left = here.filter((p) => !outIn(p));
        const last = Math.max(0, ...players.map(outIn)), lastOnes = here.filter((p) => outIn(p) === last);
        let verdict = null;
        if (players.length < 2) verdict = null;   // trying it out alone
        else if (!left.length) { if (last && lastOnes.length) verdict = over || lastOnes.length === 1 ? { win: lastOnes } : { back: last }; }
        else if (left.length === 1) { if (over || left[0].judged >= Math.max(1, last)) verdict = { win: left }; }   // not before that phone, too, has finished the round
        else if (over) verdict = { win: left };
        return { left, outIn, last, verdict };
    }

    return { path, room, get, put, lead, touch, cleanName, player, referee };
})();
if (typeof module !== 'undefined') module.exports = Live;

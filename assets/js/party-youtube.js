/* Party music from YouTube, in YouTube's own player (which must stay visible, at least 200 x 200): any video or playlist the host pastes.
   Whoever hosts chooses the video, so also whether its music may be played there. */
const Tube = (() => {
    'use strict';
    const EXAMPLE = 'https://www.youtube.com/watch?v=ywt-ImSQONs';   // "Paskong Pinoy Budots Nonstop Remix (No Copyright Music)", says its uploader
    let player = null, ready = false, failed = false, wanted = null, volume = 0, tried = 0, key = '';

    /** { video, list } of a YouTube address, or null. */
    function parse(text) {
        let u;
        try { u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : 'https://' + text.trim()); } catch (e) { return null; }
        if (!/^((www|m|music)\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)) return null;
        const id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:(?:shorts|embed|live)\/)?([\w-]{11})$/)?.[1] ?? '';
        const video = /^[\w-]{11}$/.test(id) && id !== 'videoseries' ? id : '', list = u.searchParams.get('list') ?? '';
        const good = /^[\w-]{10,60}$/.test(list) && !list.startsWith('RD') ? list : '';   // RD: a mix made for one person
        return video || good ? { video, list: good } : null;
    }
    const api = () => new Promise((yes, no) => {
        if (window.YT?.Player) return yes();
        const s = document.createElement('script');
        window.onYouTubeIframeAPIReady = yes;
        s.onerror = no; s.src = 'https://www.youtube.com/iframe_api';
        document.head.append(s);
        setTimeout(no, 15000);
    });
    const box = () => document.getElementById('tube');

    async function load(link) {
        if (key === link) return;
        key = link; ready = failed = false; wanted = null; player = null;
        box().innerHTML = '<div id="tube-player"></div>';
        const it = parse(link);
        try {
            if (!it) throw new Error('No YouTube address');
            await api();
            if (key !== link) return;
            const p = player = new YT.Player('tube-player', {
                width: '100%', height: '100%', ...(it.video && { videoId: it.video }),
                playerVars: { playsinline: 1, rel: 0, fs: 0, origin: location.origin, ...(it.list && { listType: 'playlist', list: it.list }) },
                events: {
                    onReady() { if (p === player) { ready = true; if (it.list) p.setLoop(true); } },
                    onStateChange(e) { if (p === player && e.data === 0 && !it.list) { p.seekTo(0); p.playVideo(); } },   // over: once more
                    onError() { if (p !== player) return; if (it.list && ready) p.nextVideo(); else failed = true; },
                },
            });
        } catch (e) { if (key === link) failed = true; }
    }
    /** Called again and again while music is wanted. */
    function play(link, loud) {
        load(link);
        box().hidden = failed;
        if (!ready || failed) return;
        if (volume !== loud) player.setVolume(volume = loud);
        const state = player.getPlayerState();   // 1 playing, 3 loading
        if (wanted !== true || (state !== 1 && state !== 3 && Date.now() - tried > 2500)) { wanted = true; tried = Date.now(); player.playVideo(); }
    }
    /** true when it was playing. */
    function pause() {
        if (!ready || !wanted) return false;
        wanted = false; player.pauseVideo();
        return true;
    }
    return {
        EXAMPLE, parse, play, pause,
        get failed() { return failed; },
        /** The next video of a playlist, or two minutes further in a long mix. */
        next() { if (!ready) return; if (parse(key).list) player.nextVideo(); else player.seekTo(player.getCurrentTime() + 120, true); },
        hide() { pause(); box().hidden = true; },
    };
})();

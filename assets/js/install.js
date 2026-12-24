/* Install the site as an app (Chrome / Edge on Android, Windows, macOS, ChromeOS, Linux; Safari on iPhone / iPad / Mac uses
 * Share > Add to Home Screen / Add to Dock instead). Loaded on every page:
 *   <script src="install.js" data-sw="sw.js" data-scope="./"></script>
 *   - registers the service worker (installable app + offline screen); browsers allow that only on HTTPS or on the server itself
 *   - a button with data-install becomes "Install app" when the browser offers it; without one, a small "Install app" button
 *     appears in the corner (data-button="off": never, e.g. on a public kiosk screen). "Not now" hides it on this device.
 */
(() => {
    'use strict';
    const me = document.currentScript;
    const ds = (me && me.dataset) || {};
    const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui), (display-mode: window-controls-overlay)').matches
        || navigator.standalone === true;   // iOS home-screen app

    if (ds.sw && 'serviceWorker' in navigator && window.isSecureContext) {
        navigator.serviceWorker.register(ds.sw, { scope: ds.scope || './' }).catch(() => {});
    }
    if (installed || ds.button === 'off') return;

    const KEY = 'family-games:install-dismissed:' + location.pathname.replace(/[^/]*$/, '');
    const dismissed = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
    let offer = null, btn = null, own = false;

    const build = () => {   // the corner button, when the page has no [data-install] of its own
        const box = document.createElement('div');
        box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Install app');
        box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;display:flex;align-items:center;gap:6px;padding:6px;border-radius:14px;'
            + 'background:#0f172a;color:#fff;box-shadow:0 12px 30px -10px rgba(0,0,0,.55);font:600 14px "Segoe UI",system-ui,Arial,sans-serif';
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = 'Install app';
        b.style.cssText = 'border:0;border-radius:10px;padding:9px 14px;background:#2563eb;color:#fff;font:inherit;cursor:pointer';
        const x = document.createElement('button');
        x.type = 'button'; x.textContent = 'Not now'; x.title = 'Hide on this device';
        x.style.cssText = 'border:0;border-radius:10px;padding:9px 10px;background:transparent;color:#cbd5e1;font:inherit;font-weight:500;cursor:pointer';
        x.addEventListener('click', () => { box.remove(); try { localStorage.setItem(KEY, '1'); } catch (e) {} });
        box.append(b, x);
        document.body.appendChild(box);
        b.box = box;
        return b;
    };
    const hide = () => { if (!btn) return; if (own) btn.box.remove(); else btn.hidden = true; };

    addEventListener('beforeinstallprompt', (e) => {   // the browser can install this site as an app
        e.preventDefault();
        offer = e;
        const ready = () => {
            btn = document.querySelector('[data-install]');
            if (btn) { btn.hidden = false; if (!btn.textContent.trim()) btn.textContent = 'Install app'; }
            else if (!dismissed()) { btn = build(); own = true; }
            else return;
            btn.addEventListener('click', async (ev) => {
                ev.preventDefault();
                if (!offer) return;
                offer.prompt();
                const r = await offer.userChoice;
                offer = null;
                if (r.outcome === 'accepted') hide();
            }, { once: false });
        };
        document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ready, { once: true }) : ready();
    }, { once: true });
    addEventListener('appinstalled', hide);
})();

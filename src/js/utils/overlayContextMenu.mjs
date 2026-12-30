/**
 * Cursor-local context menus for overlay chrome (scalebar, FOV rings, etc.).
 * Auto-dismisses on outside pointerdown, Escape, blur, and viewer-container scroll.
 */

const MENU_CLASS = 'osd-overlay-context-menu';

const MENU_CSS = `
position:fixed;z-index:100000;background:#fff;border:1px solid rgba(0,0,0,0.15);
border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.18);min-width:12rem;padding:4px 0;
font:13px system-ui,-apple-system,sans-serif;
`;

const ROW_CSS =
    'display:block;width:100%;text-align:left;padding:8px 12px;border:none;background:transparent;' +
    'cursor:pointer;font:inherit;color:#111;';

const TITLE_CSS =
    'padding:6px 12px 2px 12px;color:rgba(0,0,0,0.60);font:600 11px system-ui,-apple-system,sans-serif;';

const DETAILS_CSS =
    'padding:6px 12px;color:rgba(0,0,0,0.70);font:12px system-ui,-apple-system,sans-serif;' +
    'line-height:1.25;white-space:pre-line;';

const SEPARATOR_CSS = 'height:1px;background:rgba(0,0,0,0.08);margin:4px 0;';

const DANGER_COLOR = '#b42318';

/** @type {null | (() => void)} */
let activeDismiss = null;

/**
 * @typedef {object} OverlayContextMenuItem
 * @property {string} label
 * @property {() => void} [onClick] Required unless `disabled`
 * @property {boolean} [disabled]
 * @property {boolean} [danger] Style as a destructive action
 */

/**
 * @typedef {object} OverlayContextMenuGroup
 * @property {string} [title] Shown only when there is more than one group
 * @property {string} [details] Read-only text above the items; newlines are kept
 * @property {OverlayContextMenuItem[]} items
 */

function makeText(text, css) {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = css;
    return el;
}

function makeSeparator() {
    const el = document.createElement('div');
    el.setAttribute('role', 'separator');
    el.style.cssText = SEPARATOR_CSS;
    return el;
}

/**
 * @param {OverlayContextMenuItem} item
 * @param {() => void} dismiss
 */
function makeItem(item, dismiss) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.textContent = item.label;
    btn.style.cssText = ROW_CSS;
    if (item.danger) btn.style.color = DANGER_COLOR;
    if (item.disabled) {
        btn.disabled = true;
        btn.style.opacity = '0.45';
        btn.style.cursor = 'default';
        return btn;
    }
    btn.addEventListener('mouseenter', () => {
        btn.style.background = 'rgba(0,0,0,0.06)';
    });
    btn.addEventListener('mouseleave', () => {
        btn.style.background = 'transparent';
    });
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dismiss();
        item.onClick();
    });
    return btn;
}

/**
 * Open a fixed-position context menu at the cursor. Only one is open at a time.
 *
 * @param {object} opts
 * @param {number} opts.clientX
 * @param {number} opts.clientY
 * @param {OverlayContextMenuGroup[]} opts.groups
 * @param {OpenSeadragon.Viewer} [opts.viewer] Used for scroll-dismiss on viewer.container
 * @returns {() => void} dismiss function
 */
export function openOverlayContextMenu({ clientX, clientY, groups, viewer = null }) {
    activeDismiss?.();

    const wrap = document.createElement('div');
    wrap.className = MENU_CLASS;
    wrap.setAttribute('role', 'menu');
    wrap.style.cssText = MENU_CSS;

    groups.forEach((group, index) => {
        const showTitle = groups.length > 1 && !!group.title;
        if (index > 0) wrap.appendChild(makeSeparator());

        const section = document.createElement('div');
        section.setAttribute('role', 'group');
        if (group.title) section.setAttribute('aria-label', group.title);
        if (showTitle) section.appendChild(makeText(group.title, TITLE_CSS));
        if (group.details) {
            section.appendChild(makeText(group.details, DETAILS_CSS));
            if (!showTitle) section.appendChild(makeSeparator());
        }
        for (const item of group.items) {
            section.appendChild(makeItem(item, () => dismiss()));
        }
        wrap.appendChild(section);
    });

    document.body.appendChild(wrap);

    const rect = wrap.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = clientX;
    let top = clientY;
    if (left + rect.width > vw - 8) left = vw - rect.width - 8;
    if (top + rect.height > vh - 8) top = vh - rect.height - 8;
    if (left < 8) left = 8;
    if (top < 8) top = 8;
    wrap.style.left = `${left}px`;
    wrap.style.top = `${top}px`;

    const onPointerDown = (e) => {
        if (wrap.contains(e.target)) return;
        dismiss();
    };
    const onKeyDown = (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        dismiss();
    };
    const onBlur = () => dismiss();
    const onScroll = () => dismiss();

    let dismissed = false;
    const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        if (activeDismiss === dismiss) activeDismiss = null;
        wrap.remove();
        document.removeEventListener('pointerdown', onPointerDown, true);
        window.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('blur', onBlur);
        viewer?.container?.removeEventListener('scroll', onScroll, true);
    };

    activeDismiss = dismiss;

    setTimeout(() => {
        if (dismissed) return;
        document.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('blur', onBlur);
        viewer?.container?.addEventListener('scroll', onScroll, true);
    }, 0);

    return dismiss;
}

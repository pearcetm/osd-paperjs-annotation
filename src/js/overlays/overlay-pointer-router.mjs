/**
 * Routes sparse pointer interactions through stacked viewer overlays.
 *
 * Offers are evaluated in visual front-to-back order. Returning `claim` consumes
 * the DOM event; `decline` and `miss` both allow lower overlays to inspect it.
 *
 * Right-click menus are shared: every provider registered with
 * `registerContextMenu` is asked what it has at the location, and the results
 * open together as one grouped menu.
 */

import { openOverlayContextMenu } from '../utils/overlayContextMenu.mjs';
import { getViewerOverlayStack } from './overlay-dom.mjs';

export const OVERLAY_POINTER_CLAIM = 'claim';
export const OVERLAY_POINTER_DECLINE = 'decline';
export const OVERLAY_POINTER_MISS = 'miss';

const CONTEXT_MENU_EVENT = 'contextmenu';

/**
 * @typedef {object} ContextMenuLocation
 * @property {number} clientX
 * @property {number} clientY
 * @property {Event|null} event The DOM event, or null when opened from code
 */

/**
 * What one provider contributes at a location.
 * @typedef {object} ContextMenuContribution
 * @property {string} [title] Shown only when the menu has more than one group
 * @property {string} [details] Read-only text shown above the items
 * @property {'object'|'place'} [kind='object'] `object` for something under the
 *   cursor; `place` for actions on the location itself, which are listed last
 * @property {import('../utils/overlayContextMenu.mjs').OverlayContextMenuItem[]} items
 */

/**
 * @callback ContextMenuProvider
 * @param {ContextMenuLocation} location
 * @returns {ContextMenuContribution|null|undefined}
 */

export class OverlayPointerRouter {
    /**
     * @param {OpenSeadragon.Viewer} viewer
     */
    constructor(viewer) {
        this.viewer = viewer;
        this._registrations = [];
        this._menuProviders = [];
        this._listeners = new Map();
        this._dismissMenu = null;
        this._destroyed = false;

        viewer.addOnceHandler?.('destroy', () => this.destroy());
    }

    /**
     * @param {import('../paper-overlay.mjs').PaperOverlay} overlay
     * @param {string} eventType
     * @param {(event: Event) => 'claim'|'decline'|'miss'} offer
     * @returns {() => void} unregister function
     */
    register(overlay, eventType, offer) {
        if (this._destroyed) {
            throw new Error('Cannot register with a destroyed OverlayPointerRouter.');
        }
        if (!overlay || typeof eventType !== 'string' || typeof offer !== 'function') {
            throw new TypeError('OverlayPointerRouter.register requires an overlay, event type, and offer function.');
        }

        return this._add(this._registrations, { overlay, eventType, offer }, eventType);
    }

    /**
     * Contribute items to the viewer's shared right-click menu.
     *
     * Handlers added with `register(overlay, 'contextmenu', ...)` run first; if one
     * claims the event, the shared menu does not open.
     *
     * @param {ContextMenuProvider} provider
     * @param {object} [opts]
     * @param {object} [opts.overlay] Canvas overlay (e.g. a PaperOverlay) used for
     *   front-to-back order. Omit for host-level actions.
     * @returns {() => void} unregister function
     */
    registerContextMenu(provider, { overlay = null } = {}) {
        if (this._destroyed) {
            throw new Error('Cannot register with a destroyed OverlayPointerRouter.');
        }
        if (typeof provider !== 'function') {
            throw new TypeError('OverlayPointerRouter.registerContextMenu requires a provider function.');
        }

        return this._add(this._menuProviders, { overlay, provider }, CONTEXT_MENU_EVENT);
    }

    /**
     * Open the shared menu for a location. Can be called directly, e.g. after a long-press.
     * @param {{ clientX: number, clientY: number, event?: Event|null }} location
     * @returns {boolean} true if any provider contributed and a menu opened
     */
    openContextMenu({ clientX, clientY, event = null }) {
        if (this._destroyed) return false;
        this.dismissContextMenu();

        const groups = this._collectMenuGroups({ clientX, clientY, event });
        if (!groups.length) return false;

        this._dismissMenu = openOverlayContextMenu({
            clientX,
            clientY,
            viewer: this.viewer,
            groups,
        });
        return true;
    }

    /** Close the shared menu if this viewer has one open. */
    dismissContextMenu() {
        const dismiss = this._dismissMenu;
        this._dismissMenu = null;
        dismiss?.();
    }

    /**
     * @param {ContextMenuLocation} location
     * @returns {ContextMenuContribution[]} objects front to back, then place actions
     */
    _collectMenuGroups(location) {
        const objects = [];
        const places = [];
        for (const { provider } of this._frontToBack(this._menuProviders)) {
            let contribution = null;
            try {
                contribution = provider(location);
            } catch (error) {
                // One faulty provider must not take the menu away from the others.
                console.error('Context menu provider failed.', error);
            }
            const items = (contribution?.items || []).filter(
                (item) => item?.label && (item.disabled || typeof item.onClick === 'function'),
            );
            if (!items.length) continue;
            (contribution.kind === 'place' ? places : objects).push({ ...contribution, items });
        }
        return [...objects, ...places];
    }

    /**
     * Sort by visual stacking, newest first within an overlay. Entries whose overlay
     * has left the viewer are dropped; entries without an overlay follow, in the
     * order they were registered.
     */
    _frontToBack(entries) {
        const overlays = getViewerOverlayStack(this.viewer);
        const stacked = entries
            .filter((entry) => entry.overlay)
            .map((entry, order) => ({ entry, order, overlayIndex: overlays.indexOf(entry.overlay) }))
            .filter(({ overlayIndex }) => overlayIndex >= 0)
            .sort((a, b) => b.overlayIndex - a.overlayIndex || b.order - a.order)
            .map(({ entry }) => entry);
        return [...stacked, ...entries.filter((entry) => !entry.overlay)];
    }

    _add(list, entry, eventType) {
        list.push(entry);
        this._ensureListener(eventType);

        let registered = true;
        return () => {
            if (!registered) return;
            registered = false;
            const index = list.indexOf(entry);
            if (index >= 0) list.splice(index, 1);
            this._removeUnusedListener(eventType);
        };
    }

    _ensureListener(eventType) {
        if (this._listeners.has(eventType)) return;
        const listener = (event) => this._dispatch(eventType, event);
        this.viewer.container.addEventListener(eventType, listener, true);
        this._listeners.set(eventType, listener);
    }

    _removeUnusedListener(eventType) {
        if (this._registrations.some((registration) => registration.eventType === eventType)) return;
        if (eventType === CONTEXT_MENU_EVENT && this._menuProviders.length) return;
        const listener = this._listeners.get(eventType);
        if (!listener) return;
        this.viewer.container.removeEventListener(eventType, listener, true);
        this._listeners.delete(eventType);
    }

    _dispatch(eventType, event) {
        if (this._destroyed || !this.viewer.canvas?.contains(event.target)) return;

        const offers = this._frontToBack(
            this._registrations.filter((registration) => registration.eventType === eventType),
        );

        let handled = false;
        for (const registration of offers) {
            if (registration.offer(event) === OVERLAY_POINTER_CLAIM) {
                handled = true;
                break;
            }
        }
        if (!handled && eventType === CONTEXT_MENU_EVENT) {
            handled = this.openContextMenu({ clientX: event.clientX, clientY: event.clientY, event });
        }
        if (!handled) return;

        event.preventDefault();
        event.stopPropagation();
    }

    destroy() {
        if (this._destroyed) return;
        this.dismissContextMenu();
        this._destroyed = true;
        for (const [eventType, listener] of this._listeners) {
            this.viewer.container.removeEventListener(eventType, listener, true);
        }
        this._listeners.clear();
        this._registrations.length = 0;
        this._menuProviders.length = 0;
    }
}

/**
 * Return the viewer-scoped router, creating it on first use.
 * @param {OpenSeadragon.Viewer} viewer
 * @returns {OverlayPointerRouter}
 */
export function getOverlayPointerRouter(viewer) {
    if (!viewer.overlayPointerRouter) {
        viewer.overlayPointerRouter = new OverlayPointerRouter(viewer);
    }
    return viewer.overlayPointerRouter;
}

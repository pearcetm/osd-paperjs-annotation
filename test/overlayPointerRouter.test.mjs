/**
 * Run: node test/overlayPointerRouter.test.mjs
 */
import assert from 'node:assert';
import {
    OverlayPointerRouter,
    OVERLAY_POINTER_CLAIM,
    OVERLAY_POINTER_DECLINE,
    OVERLAY_POINTER_MISS,
} from '../src/js/overlays/overlay-pointer-router.mjs';

function makeElement() {
    const listeners = new Map();
    return {
        listeners,
        addEventListener(type, listener) {
            listeners.set(type, listener);
        },
        removeEventListener(type, listener) {
            if (listeners.get(type) === listener) listeners.delete(type);
        },
        contains(target) {
            return target === this || target?.inside === this;
        },
    };
}

function makeFixture() {
    const container = makeElement();
    const canvas = makeElement();
    const destroyHandlers = [];
    const viewer = {
        container,
        canvas,
        PaperOverlays: [],
        addOnceHandler(type, handler) {
            if (type === 'destroy') destroyHandlers.push(handler);
        },
    };
    return {
        viewer,
        router: new OverlayPointerRouter(viewer),
        destroy() {
            destroyHandlers.forEach((handler) => handler());
        },
    };
}

function dispatch(fixture, target = fixture.viewer.canvas) {
    const event = {
        target,
        prevented: false,
        stopped: false,
        preventDefault() { this.prevented = true; },
        stopPropagation() { this.stopped = true; },
    };
    fixture.viewer.container.listeners.get('contextmenu')(event);
    return event;
}

{
    const fixture = makeFixture();
    const back = {};
    const front = {};
    fixture.viewer.PaperOverlays.push(back, front);
    const calls = [];
    fixture.router.register(back, 'contextmenu', () => {
        calls.push('back');
        return OVERLAY_POINTER_CLAIM;
    });
    fixture.router.register(front, 'contextmenu', () => {
        calls.push('front');
        return OVERLAY_POINTER_DECLINE;
    });
    const event = dispatch(fixture);
    assert.deepStrictEqual(calls, ['front', 'back']);
    assert.strictEqual(event.prevented, true);
    assert.strictEqual(event.stopped, true);
}

{
    const fixture = makeFixture();
    const back = {};
    const front = {};
    fixture.viewer.PaperOverlays.push(back, front);
    const calls = [];
    fixture.router.register(back, 'contextmenu', () => {
        calls.push('back');
        return OVERLAY_POINTER_CLAIM;
    });
    fixture.router.register(front, 'contextmenu', () => {
        calls.push('front');
        return OVERLAY_POINTER_MISS;
    });
    dispatch(fixture);
    assert.deepStrictEqual(calls, ['front', 'back']);
}

{
    const fixture = makeFixture();
    const back = {};
    const front = {};
    fixture.viewer.PaperOverlays.push(back, front);
    const calls = [];
    fixture.router.register(back, 'contextmenu', () => {
        calls.push('back');
        return OVERLAY_POINTER_CLAIM;
    });
    fixture.router.register(front, 'contextmenu', () => {
        calls.push('front');
        return OVERLAY_POINTER_CLAIM;
    });
    dispatch(fixture);
    assert.deepStrictEqual(calls, ['front']);
}

{
    const fixture = makeFixture();
    const overlay = {};
    fixture.viewer.PaperOverlays.push(overlay);
    let calls = 0;
    fixture.router.register(overlay, 'contextmenu', () => {
        calls += 1;
        return OVERLAY_POINTER_CLAIM;
    });
    const event = dispatch(fixture, {});
    assert.strictEqual(calls, 0);
    assert.strictEqual(event.prevented, false);
    fixture.destroy();
    assert.strictEqual(fixture.viewer.container.listeners.has('contextmenu'), false);
}

{
    const fixture = makeFixture();
    const overlay = {};
    fixture.viewer.PaperOverlays.push(overlay);
    fixture.router.register(overlay, 'contextmenu', () => OVERLAY_POINTER_MISS);
    const event = dispatch(fixture);
    assert.strictEqual(event.prevented, false);
    assert.strictEqual(event.stopped, false);
}

// --- Shared context menu ---

/** Just enough DOM for the menu to render; returns a restore function. */
function installFakeDom() {
    const previous = { document: globalThis.document, window: globalThis.window };
    const makeNode = (tag) => ({
        tag,
        children: [],
        style: {},
        attributes: {},
        handlers: {},
        parent: null,
        textContent: '',
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(type, handler) { this.handlers[type] = handler; },
        removeEventListener() {},
        appendChild(child) { child.parent = this; this.children.push(child); return child; },
        remove() {
            const siblings = this.parent?.children || [];
            const index = siblings.indexOf(this);
            if (index >= 0) siblings.splice(index, 1);
        },
        contains() { return false; },
        getBoundingClientRect() { return { width: 100, height: 100 }; },
    });
    const body = makeNode('body');
    globalThis.document = {
        body,
        createElement: makeNode,
        addEventListener() {},
        removeEventListener() {},
    };
    globalThis.window = {
        innerWidth: 1000,
        innerHeight: 1000,
        addEventListener() {},
        removeEventListener() {},
    };
    return { body, restore: () => Object.assign(globalThis, previous) };
}

/** Visible text in reading order; separators appear as '-'. */
function readMenu(node) {
    if (node.attributes.role === 'separator') return ['-'];
    if (!node.children.length) return [node.textContent];
    return node.children.flatMap(readMenu);
}

function findItem(node, label) {
    if (node.attributes.role === 'menuitem' && node.textContent === label) return node;
    for (const child of node.children) {
        const found = findItem(child, label);
        if (found) return found;
    }
    return null;
}

const item = (label, onClick = () => {}) => ({ label, onClick });

function withMenuFixture(run) {
    const dom = installFakeDom();
    const fixture = makeFixture();
    const back = {};
    const front = {};
    fixture.viewer.PaperOverlays.push(back, front);
    try {
        run({ ...fixture, fixture, body: dom.body, back, front });
    } finally {
        fixture.router.dismissContextMenu();
        dom.restore();
    }
}

// Objects front to back, then host objects, then place actions, regardless of registration order.
withMenuFixture(({ fixture, router, body, back, front }) => {
    router.registerContextMenu(() => ({ title: 'Here', kind: 'place', items: [item('Add')] }), { overlay: front });
    router.registerContextMenu(() => ({ title: 'Host', items: [item('Host action')] }));
    router.registerContextMenu(() => ({ title: 'Back', items: [item('Back action')] }), { overlay: back });
    router.registerContextMenu(() => ({ title: 'Front', items: [item('Front action')] }), { overlay: front });
    const event = dispatch(fixture);
    assert.strictEqual(event.prevented, true);
    assert.strictEqual(event.stopped, true);
    assert.strictEqual(body.children.length, 1);
    assert.deepStrictEqual(readMenu(body.children[0]), [
        'Front', 'Front action', '-',
        'Back', 'Back action', '-',
        'Host', 'Host action', '-',
        'Here', 'Add',
    ]);
});

// A single group hides its title but keeps its details.
withMenuFixture(({ fixture, router, body, front }) => {
    router.registerContextMenu(
        () => ({ title: 'Field of view', details: 'Diameter: 1 mm', items: [item('Delete')] }),
        { overlay: front },
    );
    dispatch(fixture);
    assert.deepStrictEqual(readMenu(body.children[0]), ['Diameter: 1 mm', '-', 'Delete']);
});

// Nothing to show leaves the event for the browser.
withMenuFixture(({ fixture, router, body, front }) => {
    router.registerContextMenu(() => null, { overlay: front });
    router.registerContextMenu(() => ({ title: 'Empty', items: [] }));
    router.registerContextMenu(() => ({ title: 'Unusable', items: [{ label: 'No action' }] }));
    const event = dispatch(fixture);
    assert.strictEqual(event.prevented, false);
    assert.strictEqual(event.stopped, false);
    assert.strictEqual(body.children.length, 0);
});

// An existing 'contextmenu' handler that claims the event keeps full control.
withMenuFixture(({ fixture, router, body, back, front }) => {
    let asked = 0;
    router.registerContextMenu(() => { asked += 1; return { items: [item('Shared')] }; }, { overlay: front });
    let result = OVERLAY_POINTER_CLAIM;
    router.register(back, 'contextmenu', () => result);
    assert.strictEqual(dispatch(fixture).prevented, true);
    assert.strictEqual(asked, 0);
    assert.strictEqual(body.children.length, 0);
    result = OVERLAY_POINTER_DECLINE;
    dispatch(fixture);
    assert.strictEqual(asked, 1);
    assert.strictEqual(body.children.length, 1);
});

// Overlays that have left the viewer no longer contribute.
withMenuFixture(({ fixture, router, viewer, body, front }) => {
    router.registerContextMenu(() => ({ items: [item('Gone')] }), { overlay: front });
    viewer.PaperOverlays.pop();
    assert.strictEqual(dispatch(fixture).prevented, false);
    assert.strictEqual(body.children.length, 0);
});

// One faulty provider does not hide the others.
withMenuFixture(({ fixture, router, body, back, front }) => {
    const originalError = console.error;
    let reported = 0;
    console.error = () => { reported += 1; };
    try {
        router.registerContextMenu(() => { throw new Error('broken'); }, { overlay: front });
        router.registerContextMenu(() => ({ items: [item('Still here')] }), { overlay: back });
        dispatch(fixture);
    } finally {
        console.error = originalError;
    }
    assert.strictEqual(reported, 1);
    assert.deepStrictEqual(readMenu(body.children[0]), ['Still here']);
});

// Clicking an item closes the menu before running it; disabled items do nothing.
withMenuFixture(({ router, body, front }) => {
    let openWhenRun = null;
    router.registerContextMenu(() => ({
        items: [
            item('Run', () => { openWhenRun = body.children.length; }),
            { label: 'Unavailable', disabled: true },
            { ...item('Delete'), danger: true },
        ],
    }), { overlay: front });
    assert.strictEqual(router.openContextMenu({ clientX: 5, clientY: 6 }), true);
    const menu = body.children[0];
    assert.strictEqual(findItem(menu, 'Unavailable').disabled, true);
    assert.strictEqual(findItem(menu, 'Unavailable').handlers.click, undefined);
    assert.ok(findItem(menu, 'Delete').style.color);
    findItem(menu, 'Run').handlers.click({ preventDefault() {}, stopPropagation() {} });
    assert.strictEqual(openWhenRun, 0);
});

// Opened from code: providers get the location and a null event; reopening replaces the menu.
withMenuFixture(({ router, body, front }) => {
    let location = null;
    let hit = true;
    router.registerContextMenu((at) => {
        location = at;
        return hit ? { items: [item('Action')] } : null;
    }, { overlay: front });
    router.openContextMenu({ clientX: 5, clientY: 6 });
    assert.deepStrictEqual(location, { clientX: 5, clientY: 6, event: null });
    router.openContextMenu({ clientX: 7, clientY: 8 });
    assert.strictEqual(body.children.length, 1);
    hit = false;
    assert.strictEqual(router.openContextMenu({ clientX: 9, clientY: 9 }), false);
    assert.strictEqual(body.children.length, 0);
});

// The DOM listener stays until both kinds of registration are gone.
withMenuFixture(({ router, viewer, front }) => {
    const unregisterMenu = router.registerContextMenu(() => null);
    const unregisterOffer = router.register(front, 'contextmenu', () => OVERLAY_POINTER_MISS);
    unregisterOffer();
    assert.strictEqual(viewer.container.listeners.has('contextmenu'), true);
    unregisterMenu();
    unregisterMenu();
    assert.strictEqual(viewer.container.listeners.has('contextmenu'), false);
});

// Destroying the viewer closes the menu and refuses further use.
withMenuFixture(({ fixture, router, viewer, body, front }) => {
    router.registerContextMenu(() => ({ items: [item('Action')] }), { overlay: front });
    router.openContextMenu({ clientX: 1, clientY: 1 });
    fixture.destroy();
    assert.strictEqual(body.children.length, 0);
    assert.strictEqual(viewer.container.listeners.has('contextmenu'), false);
    assert.strictEqual(router.openContextMenu({ clientX: 1, clientY: 1 }), false);
    assert.throws(() => router.registerContextMenu(() => null), /destroyed/);
});

{
    const { router } = makeFixture();
    assert.throws(() => router.registerContextMenu(null), TypeError);
}

console.log('overlayPointerRouter.test.mjs: ok');

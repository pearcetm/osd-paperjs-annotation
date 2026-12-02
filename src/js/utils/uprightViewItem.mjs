/**
 * Keep a Paper item visually upright under view rotate/flip (PointText-style).
 * Idempotent: safe to call more than once on the same item.
 *
 * @param {paper.Item} item - typically a label Group with applyMatrix true
 * @returns {boolean} true if listeners were attached (or already attached)
 */
export function attachUprightViewListeners(item) {
    if (!item || !item.view) return false;
    if (item.data && item.data._uprightViewAttached) return true;

    const view = item.view;

    function handleFlip() {
        const angle = view.getFlipped() ? view.getRotation() : 180 - view.getRotation();
        item.rotate(-angle);
        item.scale(-1, 1);
        item.rotate(angle);
    }

    function onRotate(ev) {
        item.rotate(-ev.rotatedBy);
    }

    function onFlip() {
        handleFlip();
    }

    if (view.getFlipped()) {
        handleFlip();
    }
    const offsetAngle = view.getFlipped() ? 180 - view.getRotation() : -view.getRotation();
    item.rotate(offsetAngle);

    view.on('rotate', onRotate);
    view.on('flip', onFlip);

    item.data = item.data || {};
    item.data._uprightViewAttached = true;
    item.data._uprightOnRotate = onRotate;
    item.data._uprightOnFlip = onFlip;

    item.on('removed', () => {
        view.off('rotate', onRotate);
        view.off('flip', onFlip);
        if (item.data) {
            item.data._uprightViewAttached = false;
            delete item.data._uprightOnRotate;
            delete item.data._uprightOnFlip;
        }
    });

    return true;
}

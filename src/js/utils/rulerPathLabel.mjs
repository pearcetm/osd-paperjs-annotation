/**
 * Shared path length + label placement for ruler measurements (toolkit + overlay).
 */

import { paper } from '../paperjs.mjs';

export const RULER_LABEL_GAP_PX = 4;
export const ZERO_LENGTH_EPSILON = 1e-6;

/**
 * Total paper/image length of a path (sum of consecutive segment distances).
 * @param {paper.Path} path
 * @returns {number}
 */
export function pathTotalLength(path) {
    if (!path || !path.segments || path.segments.length < 2) return 0;
    if (typeof path.length === 'number' && Number.isFinite(path.length)) return path.length;
    let total = 0;
    for (let i = 1; i < path.segments.length; i++) {
        total += path.segments[i - 1].point.getDistance(path.segments[i].point);
    }
    return total;
}

/**
 * Mid-path anchor plus constant screen-pixel gap offset along the local normal.
 * @param {paper.PointText} label - label with bounds set (after applyRescale)
 * @param {paper.Path} path
 * @param {number} [gapPixels=RULER_LABEL_GAP_PX]
 * @returns {paper.Point}
 */
export function computePathLabelPlacementCenter(label, path, gapPixels = RULER_LABEL_GAP_PX) {
    const len = pathTotalLength(path);
    if (len < ZERO_LENGTH_EPSILON || path.segments.length < 2) {
        const p0 = path.segments[0]?.point;
        return p0 ? p0.clone() : new paper.Point(0, 0);
    }

    const midOffset = len / 2;
    const midPoint = path.getPointAt(midOffset) || path.segments[0].point;
    let tangent = path.getTangentAt(midOffset);
    if (!tangent || tangent.length < ZERO_LENGTH_EPSILON) {
        // Fallback: direction of the leg containing midOffset
        let acc = 0;
        for (let i = 1; i < path.segments.length; i++) {
            const a = path.segments[i - 1].point;
            const b = path.segments[i].point;
            const d = a.getDistance(b);
            if (acc + d >= midOffset - ZERO_LENGTH_EPSILON || i === path.segments.length - 1) {
                tangent = b.subtract(a);
                break;
            }
            acc += d;
        }
    }
    if (!tangent || tangent.length < ZERO_LENGTH_EPSILON) {
        return midPoint.clone();
    }

    const normalizedDir = tangent.normalize();
    const normal = new paper.Point(normalizedDir.y, -normalizedDir.x);
    const viewScale = label.view?.scaling?.x || 1;
    const layerScale = label.layer?.scaling?.x || 1;
    const zoomFactor = viewScale * layerScale || 1;
    const gapPaper = gapPixels / zoomFactor;
    const labelBounds = (label.getInternalBounds && label.getInternalBounds())
        ? label.getInternalBounds()
        : label.bounds;
    const labelHeight = labelBounds ? labelBounds.height : 0;
    const offset = labelHeight / 2 + gapPaper;
    return midPoint.add(normal.multiply(offset));
}

/**
 * Copy path vertices onto halo (grow/shrink halo segments as needed).
 * @param {paper.Path} haloPath
 * @param {paper.Path} path
 */
export function syncHaloToPath(haloPath, path) {
    if (!(haloPath instanceof paper.Path) || !(path instanceof paper.Path)) return;
    while (haloPath.segments.length < path.segments.length) {
        const i = haloPath.segments.length;
        haloPath.add(path.segments[i].point.clone());
    }
    while (haloPath.segments.length > path.segments.length) {
        haloPath.removeSegment(haloPath.segments.length - 1);
    }
    path.segments.forEach((seg, i) => {
        haloPath.segments[i].point = seg.point.clone();
    });
}

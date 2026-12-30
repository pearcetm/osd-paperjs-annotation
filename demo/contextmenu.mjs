import { FieldOfViewOverlay } from '../src/js/overlays/fieldofview/fieldofview.mjs';
import { MeasurementsOverlay } from '../src/js/overlays/measurements/measurements.mjs';
import { getOverlayPointerRouter } from '../src/js/overlays/overlay-pointer-router.mjs';
import { PaperOverlay } from '../src/js/paper-overlay.mjs';
import { paper } from '../src/js/paperjs.mjs';
import { attachMppToViewerItem } from './dsa-wsi.mjs';

const MARKER_RADIUS_PX = 9;

const viewer = window.viewer = OpenSeadragon({
    element: 'contextmenu-viewer',
    prefixUrl: 'https://openseadragon.github.io/openseadragon/images/',
    tileSources: { type: 'image', url: './grand-canyon-landscape-overlooking.jpg', buildPyramid: false },
    minZoomImageRatio: 0.01,
    visibilityRatio: 0,
});

viewer.addOnceHandler('open', () => {
    attachMppToViewerItem(viewer, { x: 1, y: 1 });

    window.measurementsOverlay = new MeasurementsOverlay(viewer, { scalebarStartIn: 'showing' });
    window.fieldOfViewOverlay = new FieldOfViewOverlay(viewer);

    const markers = new PaperOverlay(viewer, { overlayType: 'image' });
    markers.setPointerEventsEnabled(false);
    const { view } = markers.paperScope;
    // Items on the image's own layer pan, zoom and rotate with it.
    const layer = markers.getPaperLayer(viewer.world.getItemAt(0));

    const toLayerPoint = (clientX, clientY) => {
        const rect = view.element.getBoundingClientRect();
        return layer.globalToLocal(view.viewToProject(new paper.Point(clientX - rect.left, clientY - rect.top)));
    };
    const findMarker = (point) => layer.getItems({ data: { isDemoMarker: true } })
        .find((marker) => marker.position.getDistance(point) <= marker.bounds.width / 2);

    const addMarker = (clientX, clientY) => {
        const center = toLayerPoint(clientX, clientY);
        const radius = center.getDistance(toLayerPoint(clientX + MARKER_RADIUS_PX, clientY));
        const marker = new paper.Path.Circle(center, radius);
        marker.fillColor = '#e5484d';
        marker.data.isDemoMarker = true;
        layer.addChild(marker);
    };

    const router = getOverlayPointerRouter(viewer);

    router.registerContextMenu(({ clientX, clientY }) => {
        const marker = findMarker(toLayerPoint(clientX, clientY));
        if (!marker) return null;
        return {
            title: 'Marker',
            items: [{ label: 'Delete marker', danger: true, onClick: () => marker.remove() }],
        };
    }, { overlay: markers });

    router.registerContextMenu(({ clientX, clientY }) => {
        if (!document.getElementById('cm-place-actions').checked) return null;
        return {
            title: 'This location',
            kind: 'place',
            items: [{ label: 'Add marker here', onClick: () => addMarker(clientX, clientY) }],
        };
    });
});

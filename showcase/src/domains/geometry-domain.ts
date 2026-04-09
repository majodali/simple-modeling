import { createGeometryMetamodel, createGeometryDsl } from '../../../examples/geometry/geometry-metamodel';
import { geometryToSvgTransformer } from '../../../examples/geometry/geometry-to-svg';
import { DomainConfig, DragHandler, DragCallbacks } from './domain-config';

class GeometryDragHandler implements DragHandler {
  private onMouseDown: ((e: MouseEvent) => void) | null = null;

  attach(previewEl: HTMLElement, callbacks: DragCallbacks): void {
    let dragging: { nodeId: string; svg: SVGSVGElement; startPt: DOMPoint } | null = null;

    this.onMouseDown = (e: MouseEvent) => {
      const target = e.target as SVGElement;
      if (target.tagName !== 'circle') return;
      const nodeId = target.getAttribute('data-node-id');
      if (!nodeId) return;

      const svg = target.closest('svg') as SVGSVGElement;
      if (!svg) return;

      // Convert mouse position to SVG coordinates
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const svgPt = pt.matrixTransform(ctm.inverse());

      dragging = { nodeId, svg, startPt: svgPt };
      e.preventDefault();
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!dragging) return;
      const pt = dragging.svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const ctm = dragging.svg.getScreenCTM();
      if (!ctm) return;
      const svgPt = pt.matrixTransform(ctm.inverse());

      // Round to 1 decimal place for clean DSL output
      const x = Math.round(svgPt.x * 10) / 10;
      const y = Math.round(svgPt.y * 10) / 10;

      callbacks.onPropertyChange(dragging.nodeId, 'x', x);
      callbacks.onPropertyChange(dragging.nodeId, 'y', y);
    };

    const onMouseUp = () => {
      dragging = null;
    };

    previewEl.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);

    // Store for cleanup
    (previewEl as any).__geo_move = onMouseMove;
    (previewEl as any).__geo_up = onMouseUp;
  }

  detach(previewEl: HTMLElement): void {
    if (this.onMouseDown) {
      previewEl.removeEventListener('mousedown', this.onMouseDown);
      this.onMouseDown = null;
    }
    const onMove = (previewEl as any).__geo_move;
    const onUp = (previewEl as any).__geo_up;
    if (onMove) document.removeEventListener('mousemove', onMove);
    if (onUp) document.removeEventListener('mouseup', onUp);
  }
}

export const geometryDomain: DomainConfig = {
  id: 'geometry',
  label: '2D Geometry',
  metamodel: createGeometryMetamodel(),
  dsl: createGeometryDsl(),
  transformer: geometryToSvgTransformer,
  previewIsHtml: true,
  dragHandler: new GeometryDragHandler(),
  sampleText: `point O 50 50
point A 150 50
point B 150 150
point C 50 150
point M 100 20
line Diagonal O B
line Top O A
line Right A B
circle Ring O 40
arc Sweep M 30 0 180
polygon Square O A B C
rect Box O 100 100
`,
};

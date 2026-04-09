import { Model } from '../../src/model/model';
import { Node } from '../../src/model/types';
import { TransformerDef, TransformResult } from '../../src/transform/types';

const POINT_RADIUS = 3;
const STROKE = '#333';
const FILL_NONE = 'none';
const POINT_FILL = '#e74c3c';

function getPointCoords(model: Model, nodeId: string): { x: number; y: number } {
  const node = model.getNode(nodeId);
  return { x: node.properties.x as number, y: node.properties.y as number };
}

function renderPoint(node: Node): string {
  const x = node.properties.x as number;
  const y = node.properties.y as number;
  const name = node.name ?? node.id;
  return [
    `  <circle cx="${x}" cy="${y}" r="${POINT_RADIUS}" fill="${POINT_FILL}" data-node-id="${node.id}" />`,
    `  <text x="${x + 5}" y="${y - 5}" font-size="12" fill="${STROKE}">${name}</text>`,
  ].join('\n');
}

function renderLine(node: Node, model: Model): string {
  const startEdges = model.edgesFrom(node.id, 'line_start');
  const endEdges = model.edgesFrom(node.id, 'line_end');
  if (startEdges.length === 0 || endEdges.length === 0) return `  <!-- line ${node.name}: missing endpoints -->`;

  const start = getPointCoords(model, startEdges[0].target);
  const end = getPointCoords(model, endEdges[0].target);

  return `  <line x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}" stroke="${STROKE}" stroke-width="1.5" data-node-id="${node.id}" />`;
}

function renderCircle(node: Node, model: Model): string {
  const centerEdges = model.edgesFrom(node.id, 'circle_center');
  if (centerEdges.length === 0) return `  <!-- circle ${node.name}: missing center -->`;

  const center = getPointCoords(model, centerEdges[0].target);
  const radius = node.properties.radius as number;

  return `  <circle cx="${center.x}" cy="${center.y}" r="${radius}" stroke="${STROKE}" stroke-width="1.5" fill="${FILL_NONE}" data-node-id="${node.id}" />`;
}

function renderArc(node: Node, model: Model): string {
  const centerEdges = model.edgesFrom(node.id, 'arc_center');
  if (centerEdges.length === 0) return `  <!-- arc ${node.name}: missing center -->`;

  const center = getPointCoords(model, centerEdges[0].target);
  const r = node.properties.radius as number;
  const startAngle = (node.properties.startAngle as number) * Math.PI / 180;
  const endAngle = (node.properties.endAngle as number) * Math.PI / 180;

  const x1 = center.x + r * Math.cos(startAngle);
  const y1 = center.y + r * Math.sin(startAngle);
  const x2 = center.x + r * Math.cos(endAngle);
  const y2 = center.y + r * Math.sin(endAngle);
  const largeArc = (endAngle - startAngle) > Math.PI ? 1 : 0;

  return `  <path d="M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}" stroke="${STROKE}" stroke-width="1.5" fill="${FILL_NONE}" data-node-id="${node.id}" />`;
}

function renderPolygon(node: Node, model: Model): string {
  const vertEdges = model.edgesFrom(node.id, 'polygon_vertices');
  if (vertEdges.length < 2) return `  <!-- polygon ${node.name}: too few vertices -->`;

  const points = vertEdges
    .map(e => getPointCoords(model, e.target))
    .map(p => `${p.x},${p.y}`)
    .join(' ');

  return `  <polygon points="${points}" stroke="${STROKE}" stroke-width="1.5" fill="rgba(52,152,219,0.15)" data-node-id="${node.id}" />`;
}

function renderRectangle(node: Node, model: Model): string {
  const originEdges = model.edgesFrom(node.id, 'rect_origin');
  if (originEdges.length === 0) return `  <!-- rect ${node.name}: missing origin -->`;

  const origin = getPointCoords(model, originEdges[0].target);
  const w = node.properties.width as number;
  const h = node.properties.height as number;

  return `  <rect x="${origin.x}" y="${origin.y}" width="${w}" height="${h}" stroke="${STROKE}" stroke-width="1.5" fill="rgba(46,204,113,0.15)" data-node-id="${node.id}" />`;
}

function transformGeometryToSvg(model: Model): TransformResult {
  // Compute bounding box from all points
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const node of model.nodes.values()) {
    if (node.type === 'Point') {
      const x = node.properties.x as number;
      const y = node.properties.y as number;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  const padding = 20;
  const vbX = (isFinite(minX) ? minX : 0) - padding;
  const vbY = (isFinite(minY) ? minY : 0) - padding;
  const vbW = (isFinite(maxX) ? maxX - minX : 100) + padding * 2;
  const vbH = (isFinite(maxY) ? maxY - minY : 100) + padding * 2;

  const elements: string[] = [];

  // Render in order: polygons/rects first (fills), then lines/circles/arcs, then points on top
  const renderOrder: Array<[string, (n: Node, m: Model) => string]> = [
    ['Polygon', renderPolygon],
    ['Rectangle', renderRectangle],
    ['Line', renderLine],
    ['Circle', renderCircle],
    ['Arc', renderArc],
  ];

  for (const [type, renderer] of renderOrder) {
    for (const node of model.nodes.values()) {
      if (node.type === type) {
        elements.push(renderer(node, model));
      }
    }
  }

  // Points last (on top)
  for (const node of model.nodes.values()) {
    if (node.type === 'Point') {
      elements.push(renderPoint(node));
    }
  }

  const content = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}">`,
    ...elements,
    `</svg>`,
  ].join('\n') + '\n';

  return {
    content,
    format: 'svg',
    metadata: {
      viewBox: { x: vbX, y: vbY, width: vbW, height: vbH },
      elementCount: elements.length,
    },
  };
}

export const geometryToSvgTransformer: TransformerDef = {
  name: 'Geometry to SVG',
  sourceMetamodel: 'Geometry',
  outputFormat: 'svg',
  transform: transformGeometryToSvg,
};

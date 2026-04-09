import { Metamodel } from '../../src/metamodel/metamodel';
import { DslDefinition } from '../../src/dsl/types';

/**
 * 2D Constructive Geometry metamodel.
 *
 * Elements are defined by references to other elements:
 *   - A Line is defined by two Points
 *   - A Circle is defined by a center Point and a radius
 *   - An Arc is defined by a center Point, radius, startAngle, endAngle
 *   - A Polygon is defined by an ordered list of vertex Points
 *   - An Intersection is defined by two input elements (any geometric type)
 *
 * All cross-references use edge mappings so the DSL reads naturally:
 *   line L1 P1 P2
 *   circle C1 P1 5.0
 *   polygon Tri P1 P2 P3
 */
export function createGeometryMetamodel(): Metamodel {
  const mm = new Metamodel('Geometry');

  // --- Node types ---

  mm.addNodeType({
    name: 'Point',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'x', type: { kind: 'primitive', type: 'number' } },
      { name: 'y', type: { kind: 'primitive', type: 'number' } },
    ],
  });

  mm.addNodeType({
    name: 'Line',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addNodeType({
    name: 'Circle',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'radius', type: { kind: 'primitive', type: 'number' } },
    ],
  });

  mm.addNodeType({
    name: 'Arc',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'radius', type: { kind: 'primitive', type: 'number' } },
      { name: 'startAngle', type: { kind: 'primitive', type: 'number' } },
      { name: 'endAngle', type: { kind: 'primitive', type: 'number' } },
    ],
  });

  mm.addNodeType({
    name: 'Polygon',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addNodeType({
    name: 'Rectangle',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'width', type: { kind: 'primitive', type: 'number' } },
      { name: 'height', type: { kind: 'primitive', type: 'number' } },
    ],
  });

  // --- Edge types ---

  mm.addEdgeType({ name: 'line_start', source: 'Line', target: 'Point', sourceCardinality: '1', targetCardinality: '0..*' });
  mm.addEdgeType({ name: 'line_end', source: 'Line', target: 'Point', sourceCardinality: '1', targetCardinality: '0..*' });

  mm.addEdgeType({ name: 'circle_center', source: 'Circle', target: 'Point', sourceCardinality: '1', targetCardinality: '0..*' });

  mm.addEdgeType({ name: 'arc_center', source: 'Arc', target: 'Point', sourceCardinality: '1', targetCardinality: '0..*' });

  mm.addEdgeType({ name: 'polygon_vertices', source: 'Polygon', target: 'Point', sourceCardinality: '1..*', targetCardinality: '0..*' });

  mm.addEdgeType({ name: 'rect_origin', source: 'Rectangle', target: 'Point', sourceCardinality: '1', targetCardinality: '0..*' });

  return mm;
}

/**
 * DSL definition for 2D geometry.
 *
 * Example:
 *   point P1 3.5 2.1
 *   point P2 10.0 5.0
 *   point P3 7.0 8.0
 *   line L1 P1 P2
 *   circle C1 P1 5.0
 *   arc A1 P1 3.0 0 90
 *   polygon Tri P1 P2 P3
 *   rect R1 P1 20 10
 */
export function createGeometryDsl(): DslDefinition {
  return {
    name: 'Geometry',
    indent: 2,

    nodeRules: new Map([
      ['Point', {
        nodeType: 'Point',
        pattern: 'point {name} {x} {y}',
        mode: 'standalone' as const,
      }],
      ['Line', {
        nodeType: 'Line',
        pattern: 'line {name} {startPt} {endPt}',
        mode: 'standalone' as const,
        edgeMappings: { startPt: 'line_start', endPt: 'line_end' },
      }],
      ['Circle', {
        nodeType: 'Circle',
        pattern: 'circle {name} {center} {radius}',
        mode: 'standalone' as const,
        edgeMappings: { center: 'circle_center' },
      }],
      ['Arc', {
        nodeType: 'Arc',
        pattern: 'arc {name} {center} {radius} {startAngle} {endAngle}',
        mode: 'standalone' as const,
        edgeMappings: { center: 'arc_center' },
      }],
      ['Polygon', {
        nodeType: 'Polygon',
        pattern: 'polygon {name} {vertices:*}',
        mode: 'standalone' as const,
        edgeMappings: { vertices: 'polygon_vertices' },
      }],
      ['Rectangle', {
        nodeType: 'Rectangle',
        pattern: 'rect {name} {origin} {width} {height}',
        mode: 'standalone' as const,
        edgeMappings: { origin: 'rect_origin' },
      }],
    ]),

    edgeRules: new Map(),
    propertyRules: new Map(),
  };
}

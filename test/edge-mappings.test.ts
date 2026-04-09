import { describe, it, expect, beforeEach } from 'vitest';
import { Metamodel } from '../src/metamodel/metamodel';
import { Model, resetAutoId } from '../src/model/model';
import { DslDefinition } from '../src/dsl/types';
import { serialize } from '../src/dsl/serializer';
import { deserialize } from '../src/dsl/deserializer';

/** Minimal 2D geometry metamodel for testing edge mappings. */
function createGeoMetamodel(): Metamodel {
  const mm = new Metamodel('Geo');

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
    name: 'Polygon',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addEdgeType({ name: 'line_start', source: 'Line', target: 'Point', sourceCardinality: '1', targetCardinality: '0..*' });
  mm.addEdgeType({ name: 'line_end', source: 'Line', target: 'Point', sourceCardinality: '1', targetCardinality: '0..*' });
  mm.addEdgeType({ name: 'circle_center', source: 'Circle', target: 'Point', sourceCardinality: '1', targetCardinality: '0..*' });
  mm.addEdgeType({ name: 'polygon_vertices', source: 'Polygon', target: 'Point', sourceCardinality: '0..*', targetCardinality: '0..*' });

  return mm;
}

function createGeoDsl(): DslDefinition {
  return {
    name: 'Geo',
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
      ['Polygon', {
        nodeType: 'Polygon',
        pattern: 'polygon {name} {vertices:*}',
        mode: 'standalone' as const,
        edgeMappings: { vertices: 'polygon_vertices' },
      }],
    ]),
    edgeRules: new Map(),
    propertyRules: new Map(),
  };
}

describe('Edge Mappings', () => {
  const mm = createGeoMetamodel();
  const dsl = createGeoDsl();

  beforeEach(() => resetAutoId());

  describe('Deserialization', () => {
    it('should create edges from edge mappings (line -> points)', () => {
      const text = [
        'point P1 3.5 2.1',
        'point P2 10.0 5.0',
        'line L1 P1 P2',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      // Should have 3 nodes
      expect(model.nodes.size).toBe(3);

      // Should have 2 edges from line to points
      const line = model.findNodeByName('L1')!;
      expect(line).toBeDefined();

      const startEdges = model.edgesFrom(line.id, 'line_start');
      expect(startEdges.length).toBe(1);
      expect(model.getNode(startEdges[0].target).name).toBe('P1');

      const endEdges = model.edgesFrom(line.id, 'line_end');
      expect(endEdges.length).toBe(1);
      expect(model.getNode(endEdges[0].target).name).toBe('P2');
    });

    it('should create edges for circle center', () => {
      const text = [
        'point C 0 0',
        'circle Ring C 5.0',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      const circle = model.findNodeByName('Ring')!;
      const centerEdges = model.edgesFrom(circle.id, 'circle_center');
      expect(centerEdges.length).toBe(1);
      expect(model.getNode(centerEdges[0].target).name).toBe('C');
      expect(circle.properties.radius).toBe(5.0);
    });

    it('should create variable-length edges for polygon vertices', () => {
      const text = [
        'point A 0 0',
        'point B 10 0',
        'point C 10 10',
        'point D 0 10',
        'polygon Square A B C D',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      const poly = model.findNodeByName('Square')!;
      const vertexEdges = model.edgesFrom(poly.id, 'polygon_vertices');
      expect(vertexEdges.length).toBe(4);

      const vertexNames = vertexEdges.map(e => model.getNode(e.target).name);
      expect(vertexNames).toEqual(['A', 'B', 'C', 'D']);
    });

    it('should handle forward references (line before points)', () => {
      const text = [
        'line L1 P1 P2',
        'point P1 0 0',
        'point P2 5 5',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      const line = model.findNodeByName('L1')!;
      const startEdges = model.edgesFrom(line.id, 'line_start');
      expect(startEdges.length).toBe(1);
      expect(model.getNode(startEdges[0].target).name).toBe('P1');

      const endEdges = model.edgesFrom(line.id, 'line_end');
      expect(endEdges.length).toBe(1);
      expect(model.getNode(endEdges[0].target).name).toBe('P2');
    });
  });

  describe('Serialization', () => {
    it('should emit edge mapping references in pattern', () => {
      const model = new Model(mm);
      model.addNode('Point', { name: 'P1', x: 3.5, y: 2.1 }, 'P1');
      model.addNode('Point', { name: 'P2', x: 10, y: 5 }, 'P2');
      model.addNode('Line', { name: 'L1' }, 'L1');
      model.addEdge('line_start', 'L1', 'P1');
      model.addEdge('line_end', 'L1', 'P2');

      const text = serialize(model, dsl);
      expect(text).toContain('line L1 P1 P2');
    });

    it('should emit variable-length polygon vertices', () => {
      const model = new Model(mm);
      model.addNode('Point', { name: 'A', x: 0, y: 0 }, 'A');
      model.addNode('Point', { name: 'B', x: 10, y: 0 }, 'B');
      model.addNode('Point', { name: 'C', x: 10, y: 10 }, 'C');
      model.addNode('Polygon', { name: 'Tri' }, 'Tri');
      model.addEdge('polygon_vertices', 'Tri', 'A');
      model.addEdge('polygon_vertices', 'Tri', 'B');
      model.addEdge('polygon_vertices', 'Tri', 'C');

      const text = serialize(model, dsl);
      expect(text).toContain('polygon Tri A B C');
    });
  });

  describe('Roundtrip', () => {
    it('should roundtrip a geometry scene', () => {
      const text = [
        'point P1 3.5 2.1',
        'point P2 10.0 5.0',
        'point P3 7.0 8.0',
        'line L1 P1 P2',
        'circle C1 P1 5.0',
        'polygon Tri P1 P2 P3',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text2).toBe(text1);
    });

    it('should preserve edge mapping edges through roundtrip', () => {
      const text = [
        'point A 0 0',
        'point B 5 0',
        'point C 5 5',
        'point D 0 5',
        'line Diag A C',
        'polygon Quad A B C D',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      // Verify structure
      const diag = model.findNodeByName('Diag')!;
      expect(model.edgesFrom(diag.id, 'line_start').length).toBe(1);
      expect(model.edgesFrom(diag.id, 'line_end').length).toBe(1);

      const quad = model.findNodeByName('Quad')!;
      expect(model.edgesFrom(quad.id, 'polygon_vertices').length).toBe(4);

      // Roundtrip
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);
      expect(text2).toBe(text1);
    });
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import { createGeometryMetamodel, createGeometryDsl } from '../examples/geometry/geometry-metamodel';
import { Model, resetAutoId } from '../src/model/model';
import { serialize } from '../src/dsl/serializer';
import { deserialize } from '../src/dsl/deserializer';

const mm = createGeometryMetamodel();
const dsl = createGeometryDsl();

describe('2D Geometry Domain', () => {
  beforeEach(() => resetAutoId());

  describe('Deserialization', () => {
    it('should parse points with coordinates', () => {
      const text = 'point P1 3.5 2.1\n';
      const model = deserialize(text, mm, dsl);

      const p = model.findNodeByName('P1')!;
      expect(p).toBeDefined();
      expect(p.properties.x).toBe(3.5);
      expect(p.properties.y).toBe(2.1);
    });

    it('should parse lines with point references', () => {
      const text = [
        'point A 0 0',
        'point B 10 5',
        'line L1 A B',
        '',
      ].join('\n');
      const model = deserialize(text, mm, dsl);

      const line = model.findNodeByName('L1')!;
      const starts = model.edgesFrom(line.id, 'line_start');
      const ends = model.edgesFrom(line.id, 'line_end');
      expect(starts.length).toBe(1);
      expect(ends.length).toBe(1);
      expect(model.getNode(starts[0].target).name).toBe('A');
      expect(model.getNode(ends[0].target).name).toBe('B');
    });

    it('should parse circles with center and radius', () => {
      const text = [
        'point C 5 5',
        'circle Ring C 3.0',
        '',
      ].join('\n');
      const model = deserialize(text, mm, dsl);

      const circle = model.findNodeByName('Ring')!;
      expect(circle.properties.radius).toBe(3.0);
      const centers = model.edgesFrom(circle.id, 'circle_center');
      expect(centers.length).toBe(1);
      expect(model.getNode(centers[0].target).name).toBe('C');
    });

    it('should parse arcs with center, radius, and angles', () => {
      const text = [
        'point O 0 0',
        'arc A1 O 5.0 0 90',
        '',
      ].join('\n');
      const model = deserialize(text, mm, dsl);

      const arc = model.findNodeByName('A1')!;
      expect(arc.properties.radius).toBe(5.0);
      expect(arc.properties.startAngle).toBe(0);
      expect(arc.properties.endAngle).toBe(90);
      const centers = model.edgesFrom(arc.id, 'arc_center');
      expect(centers.length).toBe(1);
      expect(model.getNode(centers[0].target).name).toBe('O');
    });

    it('should parse polygons with variable vertex list', () => {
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
      const verts = model.edgesFrom(poly.id, 'polygon_vertices');
      expect(verts.length).toBe(4);
      expect(verts.map(e => model.getNode(e.target).name)).toEqual(['A', 'B', 'C', 'D']);
    });

    it('should parse rectangles with origin, width, height', () => {
      const text = [
        'point O 1 2',
        'rect R1 O 20 10',
        '',
      ].join('\n');
      const model = deserialize(text, mm, dsl);

      const rect = model.findNodeByName('R1')!;
      expect(rect.properties.width).toBe(20);
      expect(rect.properties.height).toBe(10);
      const origins = model.edgesFrom(rect.id, 'rect_origin');
      expect(origins.length).toBe(1);
      expect(model.getNode(origins[0].target).name).toBe('O');
    });
  });

  describe('Serialization', () => {
    it('should serialize a complete geometry scene', () => {
      const model = new Model(mm);
      model.addNode('Point', { name: 'P1', x: 0, y: 0 }, 'P1');
      model.addNode('Point', { name: 'P2', x: 10, y: 0 }, 'P2');
      model.addNode('Point', { name: 'P3', x: 5, y: 8.66 }, 'P3');
      model.addNode('Line', { name: 'Base' }, 'Base');
      model.addNode('Circle', { name: 'C1', radius: 5 }, 'C1');
      model.addNode('Polygon', { name: 'Tri' }, 'Tri');

      model.addEdge('line_start', 'Base', 'P1');
      model.addEdge('line_end', 'Base', 'P2');
      model.addEdge('circle_center', 'C1', 'P1');
      model.addEdge('polygon_vertices', 'Tri', 'P1');
      model.addEdge('polygon_vertices', 'Tri', 'P2');
      model.addEdge('polygon_vertices', 'Tri', 'P3');

      const text = serialize(model, dsl);

      expect(text).toContain('point P1 0 0');
      expect(text).toContain('point P2 10 0');
      expect(text).toContain('point P3 5 8.66');
      expect(text).toContain('line Base P1 P2');
      expect(text).toContain('circle C1 P1 5');
      expect(text).toContain('polygon Tri P1 P2 P3');
    });
  });

  describe('Roundtrip', () => {
    it('should roundtrip a simple scene', () => {
      const text = [
        'point P1 0 0',
        'point P2 10 5',
        'line L1 P1 P2',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text1).toBe(text);
      expect(text2).toBe(text);
    });

    it('should roundtrip a complex scene with all element types', () => {
      const text = [
        'point O 0 0',
        'point A 10 0',
        'point B 10 10',
        'point C 0 10',
        'line Diag O B',
        'circle Ring O 7.5',
        'arc Sweep O 5 0 180',
        'polygon Quad O A B C',
        'rect Box O 20 15',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text1).toBe(text);
      expect(text2).toBe(text);
    });

    it('should roundtrip with forward references', () => {
      const text = [
        'line L1 P1 P2',
        'circle C1 P1 5',
        'point P1 0 0',
        'point P2 10 10',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);
      const text1 = serialize(model, dsl);

      // After roundtrip, order is stable (even if different from source due to forward refs)
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);
      expect(text2).toBe(text1);

      // Verify edges resolved correctly
      const line = model.findNodeByName('L1')!;
      expect(model.edgesFrom(line.id, 'line_start').length).toBe(1);
      expect(model.edgesFrom(line.id, 'line_end').length).toBe(1);
    });

    it('should preserve model integrity through roundtrip', () => {
      const text = [
        'point P1 1.5 2.5',
        'point P2 11.5 7.5',
        'point P3 6 12',
        'line L1 P1 P2',
        'polygon Tri P1 P2 P3',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      // Verify node count
      expect(model.nodes.size).toBe(5);

      // Verify coordinates preserved
      const p1 = model.findNodeByName('P1')!;
      expect(p1.properties.x).toBe(1.5);
      expect(p1.properties.y).toBe(2.5);

      // Verify edge structure
      const line = model.findNodeByName('L1')!;
      const tri = model.findNodeByName('Tri')!;
      expect(model.edgesFrom(line.id, 'line_start').length).toBe(1);
      expect(model.edgesFrom(line.id, 'line_end').length).toBe(1);
      expect(model.edgesFrom(tri.id, 'polygon_vertices').length).toBe(3);

      // Roundtrip
      const text1 = serialize(model, dsl);
      expect(text1).toBe(text);
    });
  });
});

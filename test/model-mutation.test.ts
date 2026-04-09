import { describe, it, expect, beforeEach } from 'vitest';
import { createUIMetamodel, createUIDsl } from '../examples/ui/ui-metamodel';
import { createGeometryMetamodel, createGeometryDsl } from '../examples/geometry/geometry-metamodel';
import { Model, resetAutoId } from '../src/model/model';
import { serialize } from '../src/dsl/serializer';
import { deserialize } from '../src/dsl/deserializer';
import { getChildOrder, insertInChildOrder, removeFromChildOrder, reorderChild } from '../src/model/annotations';
import { diffModels } from '../src/model/diff';

const uiMm = createUIMetamodel();
const uiDsl = createUIDsl();
const geoMm = createGeometryMetamodel();
const geoDsl = createGeometryDsl();

describe('Model.removeNode', () => {
  beforeEach(() => resetAutoId());

  it('should remove a node and its connected edges', () => {
    const model = new Model(uiMm);
    model.addNode('Screen', { name: 'S' }, 'S');
    model.addNode('Container', { name: 'c', layout: 'column', gap: 0 }, 'c');
    model.addNode('Label', { name: 'l', text: 'Hi' }, 'l');

    model.addEdge('screen_children', 'S', 'c');
    model.addEdge('container_labels', 'c', 'l');

    expect(model.nodes.size).toBe(3);
    expect(model.edges.size).toBe(2);

    model.removeNode('l');

    expect(model.nodes.size).toBe(2);
    expect(model.edges.size).toBe(1); // only screen_children remains
    expect(model.nodes.has('l')).toBe(false);
  });

  it('should update _childOrder on parent when removing a child', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label a "A"',
      '    label b "B"',
      '    label lc "C"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const container = model.findNodeByName('c')!;
    expect(getChildOrder(container)?.length).toBe(3);

    model.removeNode(model.findNodeByName('b')!.id);

    const order = getChildOrder(container)!;
    expect(order.length).toBe(2);
    // Remaining children should be a and lc
    expect(model.getNode(order[0]).name).toBe('a');
    expect(model.getNode(order[1]).name).toBe('lc');
  });

  it('should clean up edges when removing a node with outgoing edges', () => {
    const model = new Model(geoMm);
    model.addNode('Point', { name: 'P1', x: 0, y: 0 }, 'P1');
    model.addNode('Point', { name: 'P2', x: 10, y: 10 }, 'P2');
    model.addNode('Line', { name: 'L1' }, 'L1');
    model.addEdge('line_start', 'L1', 'P1');
    model.addEdge('line_end', 'L1', 'P2');

    model.removeNode('L1');

    expect(model.nodes.size).toBe(2);
    expect(model.edges.size).toBe(0); // both edges removed
  });
});

describe('Model.removeEdge', () => {
  beforeEach(() => resetAutoId());

  it('should remove a single edge', () => {
    const model = new Model(uiMm);
    model.addNode('Screen', { name: 'S' }, 'S');
    model.addNode('Container', { name: 'c', layout: 'column', gap: 0 }, 'c');
    const edge = model.addEdge('screen_children', 'S', 'c');

    expect(model.edges.size).toBe(1);
    model.removeEdge(edge.id);
    expect(model.edges.size).toBe(0);
  });

  it('should throw on unknown edge id', () => {
    const model = new Model(uiMm);
    expect(() => model.removeEdge('nonexistent')).toThrow('not found');
  });
});

describe('Model.updateNodeProperty', () => {
  beforeEach(() => resetAutoId());

  it('should update a property value', () => {
    const model = new Model(uiMm);
    model.addNode('Label', { name: 'l', text: 'Old' }, 'l');

    model.updateNodeProperty('l', 'text', 'New');
    expect(model.getNode('l').properties.text).toBe('New');
  });

  it('should update and serialize correctly', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label l "Old Text"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const label = model.findNodeByName('l')!;
    model.updateNodeProperty(label.id, 'text', 'New Text');

    const output = serialize(model, uiDsl);
    expect(output).toContain('label l "New Text"');
  });

  it('should update geometry coordinates and roundtrip', () => {
    const text = [
      'point P1 0 0',
      'point P2 10 10',
      'line L1 P1 P2',
      '',
    ].join('\n');

    const model = deserialize(text, geoMm, geoDsl);
    model.updateNodeProperty('P1', 'x', 5);
    model.updateNodeProperty('P1', 'y', 3);

    const output = serialize(model, geoDsl);
    expect(output).toContain('point P1 5 3');

    // Roundtrip the modified output
    const model2 = deserialize(output, geoMm, geoDsl);
    const text2 = serialize(model2, geoDsl);
    expect(text2).toBe(output);
  });
});

describe('Model.moveNode', () => {
  beforeEach(() => resetAutoId());

  it('should move a node from one parent to another', () => {
    const text = [
      'screen S',
      '  container a column 0',
      '    label l "Moving"',
      '  container b row 4',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const label = model.findNodeByName('l')!;
    const containerB = model.findNodeByName('b')!;

    model.moveNode(label.id, containerB.id, 'container_labels');

    // Old parent should have no children
    const containerA = model.findNodeByName('a')!;
    expect(model.edgesFrom(containerA.id, 'container_labels').length).toBe(0);
    expect(getChildOrder(containerA)).toBeUndefined(); // empty order cleaned up

    // New parent should have the label
    expect(model.edgesFrom(containerB.id, 'container_labels').length).toBe(1);
    const order = getChildOrder(containerB)!;
    expect(order.length).toBe(1);
    expect(model.getNode(order[0]).name).toBe('l');
  });

  it('should move a node to a specific position', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label a "A"',
      '    label b "B"',
      '    label lc "C"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const container = model.findNodeByName('c')!;
    const labelC = model.findNodeByName('lc')!;

    // Move label "C" to position 0 (before A)
    model.moveNode(labelC.id, container.id, 'container_labels', 0);

    const output = serialize(model, uiDsl);
    const lines = output.trim().split('\n');
    // The moved label should now be first
    expect(lines[2]).toContain('"C"');
    expect(lines[3]).toContain('"A"');
    expect(lines[4]).toContain('"B"');
  });
});

describe('Annotation preservation helpers', () => {
  beforeEach(() => resetAutoId());

  it('insertInChildOrder should append by default', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label a "A"',
      '    label b "B"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const container = model.findNodeByName('c')!;
    const newLabel = model.addNode('Label', { name: 'z', text: 'Z' }, 'z');
    model.addEdge('container_labels', container.id, newLabel.id);
    insertInChildOrder(container, newLabel.id);

    const order = getChildOrder(container)!;
    expect(order.length).toBe(3);
    expect(model.getNode(order[2]).name).toBe('z');
  });

  it('insertInChildOrder should insert at position', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label a "A"',
      '    label b "B"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const container = model.findNodeByName('c')!;
    const newLabel = model.addNode('Label', { name: 'mid', text: 'Mid' }, 'mid');
    model.addEdge('container_labels', container.id, newLabel.id);
    insertInChildOrder(container, newLabel.id, 1);

    const order = getChildOrder(container)!;
    expect(order.length).toBe(3);
    expect(model.getNode(order[0]).name).toBe('a');
    expect(model.getNode(order[1]).name).toBe('mid');
    expect(model.getNode(order[2]).name).toBe('b');
  });

  it('reorderChild should move within parent', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label a "A"',
      '    label b "B"',
      '    label lc "C"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const container = model.findNodeByName('c')!;
    const order = getChildOrder(container)!;
    const lastId = order[2]; // label "C"

    reorderChild(container, lastId, 0);

    const newOrder = getChildOrder(container)!;
    expect(model.getNode(newOrder[0]).properties.text).toBe('C');
    expect(model.getNode(newOrder[1]).properties.text).toBe('A');
    expect(model.getNode(newOrder[2]).properties.text).toBe('B');
  });
});

describe('Mutation + serialize roundtrip', () => {
  beforeEach(() => resetAutoId());

  it('should produce stable output after add + serialize', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label a "A"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const container = model.findNodeByName('c')!;

    // Add a new label
    const newLabel = model.addNode('Label', { name: 'b', text: 'B' }, 'b');
    model.addEdge('container_labels', container.id, newLabel.id);
    insertInChildOrder(container, newLabel.id);

    const text1 = serialize(model, uiDsl);
    expect(text1).toContain('label a "A"');
    expect(text1).toContain('label b "B"');

    // Roundtrip the result
    const model2 = deserialize(text1, uiMm, uiDsl);
    const text2 = serialize(model2, uiDsl);
    expect(text2).toBe(text1);
  });

  it('should produce stable output after remove + serialize', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label a "A"',
      '    label b "B"',
      '    label lc "C"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    model.removeNode(model.findNodeByName('b')!.id);

    const text1 = serialize(model, uiDsl);
    expect(text1).toContain('label a "A"');
    expect(text1).not.toContain('label b');
    expect(text1).toContain('"C"');

    // Roundtrip
    const model2 = deserialize(text1, uiMm, uiDsl);
    const text2 = serialize(model2, uiDsl);
    expect(text2).toBe(text1);
  });

  it('should produce stable output after reorder + serialize', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label a "A"',
      '    label b "B"',
      '    label lc "C"',
      '',
    ].join('\n');

    const model = deserialize(text, uiMm, uiDsl);
    const container = model.findNodeByName('c')!;
    const order = getChildOrder(container)!;

    // Move last (C) to first
    reorderChild(container, order[2], 0);

    const text1 = serialize(model, uiDsl);
    const lines = text1.trim().split('\n');
    expect(lines[2]).toContain('"C"');
    expect(lines[3]).toContain('"A"');
    expect(lines[4]).toContain('"B"');

    // Roundtrip
    const model2 = deserialize(text1, uiMm, uiDsl);
    const text2 = serialize(model2, uiDsl);
    expect(text2).toBe(text1);
  });
});

describe('Model diff', () => {
  beforeEach(() => resetAutoId());

  it('should detect no changes', () => {
    const text = 'point P1 5 10\n';
    const model1 = deserialize(text, geoMm, geoDsl);
    const model2 = deserialize(text, geoMm, geoDsl);

    const diff = diffModels(model1, model2);
    expect(diff.hasChanges).toBe(false);
    expect(diff.nodeChanges.length).toBe(0);
    expect(diff.edgeChanges.length).toBe(0);
  });

  it('should detect added nodes', () => {
    const text1 = 'point P1 5 10\n';
    const text2 = [
      'point P1 5 10',
      'point P2 20 30',
      '',
    ].join('\n');

    const model1 = deserialize(text1, geoMm, geoDsl);
    resetAutoId();
    const model2 = deserialize(text2, geoMm, geoDsl);

    const diff = diffModels(model1, model2);
    expect(diff.hasChanges).toBe(true);
    expect(diff.nodeChanges.filter(c => c.kind === 'added').length).toBe(1);
    expect(diff.nodeChanges.find(c => c.kind === 'added')?.nodeId).toBe('P2');
  });

  it('should detect removed nodes', () => {
    const text1 = [
      'point P1 5 10',
      'point P2 20 30',
      '',
    ].join('\n');
    const text2 = 'point P1 5 10\n';

    const model1 = deserialize(text1, geoMm, geoDsl);
    resetAutoId();
    const model2 = deserialize(text2, geoMm, geoDsl);

    const diff = diffModels(model1, model2);
    expect(diff.hasChanges).toBe(true);
    expect(diff.nodeChanges.filter(c => c.kind === 'removed').length).toBe(1);
  });

  it('should detect modified properties', () => {
    const text = 'point P1 5 10\n';
    const model1 = deserialize(text, geoMm, geoDsl);
    resetAutoId();
    const model2 = deserialize(text, geoMm, geoDsl);

    // Modify in model2
    model2.updateNodeProperty('P1', 'x', 99);

    const diff = diffModels(model1, model2);
    expect(diff.hasChanges).toBe(true);
    const mod = diff.nodeChanges.find(c => c.kind === 'modified');
    expect(mod).toBeDefined();
    expect(mod!.changedProperties).toContain('x');
    expect(mod!.changedProperties).not.toContain('y');
  });

  it('should detect added and removed edges', () => {
    const text1 = [
      'point P1 0 0',
      'point P2 10 10',
      'line L1 P1 P2',
      '',
    ].join('\n');

    const model1 = deserialize(text1, geoMm, geoDsl);
    resetAutoId();
    const model2 = deserialize(text1, geoMm, geoDsl);

    // Remove line from model2 (edges go away)
    model2.removeNode('L1');

    const diff = diffModels(model1, model2);
    expect(diff.hasChanges).toBe(true);
    expect(diff.nodeChanges.filter(c => c.kind === 'removed').length).toBe(1); // L1 node
    expect(diff.edgeChanges.filter(c => c.kind === 'removed').length).toBeGreaterThan(0); // line edges
  });
});

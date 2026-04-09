import { describe, it, expect, beforeEach } from 'vitest';
import { Metamodel } from '../src/metamodel/metamodel';
import { Model, resetAutoId } from '../src/model/model';
import { ModelBuilder } from '../src/model/builder';

function createTestMetamodel(): Metamodel {
  const mm = new Metamodel('Test');
  mm.addEnumType({ name: 'Visibility', literals: ['public', 'private'] });
  mm.addNodeType({
    name: 'Class',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'isAbstract', type: { kind: 'primitive', type: 'boolean' }, optional: true, defaultValue: false },
    ],
  });
  mm.addNodeType({
    name: 'Attribute',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'type', type: { kind: 'primitive', type: 'string' } },
      { name: 'visibility', type: { kind: 'enum', enumType: 'Visibility' }, optional: true, defaultValue: 'public' },
    ],
  });
  mm.addEdgeType({ name: 'attributes', source: 'Class', target: 'Attribute', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'parent', source: 'Class', target: 'Class', sourceCardinality: '0..1', targetCardinality: '0..*' });
  return mm;
}

describe('Model', () => {
  beforeEach(() => resetAutoId());

  it('should add nodes with names', () => {
    const mm = createTestMetamodel();
    const model = new Model(mm);
    const node = model.addNode('Class', { name: 'Person' }, 'Person');
    expect(node.id).toBe('Person');
    expect(node.name).toBe('Person');
    expect(node.type).toBe('Class');
  });

  it('should add nodes with auto-ids', () => {
    const mm = createTestMetamodel();
    const model = new Model(mm);
    const node = model.addNode('Class', { name: 'Person' });
    expect(node.id).toMatch(/^_node_/);
    expect(node.name).toBeUndefined();
  });

  it('should add edges', () => {
    const mm = createTestMetamodel();
    const model = new Model(mm);
    model.addNode('Class', { name: 'Person' }, 'Person');
    model.addNode('Attribute', { name: 'age', type: 'number' }, 'age');
    const edge = model.addEdge('attributes', 'Person', 'age');
    expect(edge.source).toBe('Person');
    expect(edge.target).toBe('age');
  });

  it('should reject edges with wrong node types', () => {
    const mm = createTestMetamodel();
    const model = new Model(mm);
    model.addNode('Class', { name: 'Person' }, 'Person');
    model.addNode('Attribute', { name: 'age', type: 'number' }, 'age');
    expect(() => model.addEdge('attributes', 'age', 'Person')).toThrow("doesn't match");
  });

  it('should validate required properties', () => {
    const mm = createTestMetamodel();
    const model = new Model(mm);
    model.addNode('Class', {}, 'Empty');
    const errors = model.validate();
    expect(errors.some(e => e.includes("missing required property 'name'"))).toBe(true);
  });

  it('should validate property types', () => {
    const mm = createTestMetamodel();
    const model = new Model(mm);
    model.addNode('Class', { name: 42 }, 'Bad');
    const errors = model.validate();
    expect(errors.some(e => e.includes('expected string'))).toBe(true);
  });

  it('should validate enum values', () => {
    const mm = createTestMetamodel();
    const model = new Model(mm);
    model.addNode('Attribute', { name: 'x', type: 'string', visibility: 'invalid' }, 'x');
    const errors = model.validate();
    expect(errors.some(e => e.includes('expected one of'))).toBe(true);
  });
});

describe('ModelBuilder', () => {
  beforeEach(() => resetAutoId());

  it('should build a valid model', () => {
    const mm = createTestMetamodel();
    const builder = new ModelBuilder(mm);
    builder.node('Class', { name: 'Person' }, 'Person');
    builder.node('Attribute', { name: 'age', type: 'number', visibility: 'public' }, 'age');
    builder.edge('attributes', 'Person', 'age');
    const model = builder.buildAndValidate();
    expect(model.nodes.size).toBe(2);
    expect(model.edges.size).toBe(1);
  });

  it('should throw on invalid model during buildAndValidate', () => {
    const mm = createTestMetamodel();
    const builder = new ModelBuilder(mm);
    builder.node('Class', {}, 'Empty');
    expect(() => builder.buildAndValidate()).toThrow('validation failed');
  });
});

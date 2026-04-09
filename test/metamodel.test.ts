import { describe, it, expect } from 'vitest';
import { Metamodel } from '../src/metamodel/metamodel';

describe('Metamodel', () => {
  it('should add and retrieve node types', () => {
    const mm = new Metamodel('Test');
    mm.addNodeType({ name: 'Foo', properties: [] });
    expect(mm.getNodeType('Foo').name).toBe('Foo');
  });

  it('should reject duplicate node types', () => {
    const mm = new Metamodel('Test');
    mm.addNodeType({ name: 'Foo', properties: [] });
    expect(() => mm.addNodeType({ name: 'Foo', properties: [] })).toThrow('already exists');
  });

  it('should add edge types and validate source/target exist', () => {
    const mm = new Metamodel('Test');
    mm.addNodeType({ name: 'A', properties: [] });
    mm.addNodeType({ name: 'B', properties: [] });
    mm.addEdgeType({ name: 'link', source: 'A', target: 'B', sourceCardinality: '0..*', targetCardinality: '0..*' });
    expect(mm.getEdgeType('link').source).toBe('A');
  });

  it('should reject edge types with missing source', () => {
    const mm = new Metamodel('Test');
    mm.addNodeType({ name: 'B', properties: [] });
    expect(() => mm.addEdgeType({ name: 'link', source: 'A', target: 'B', sourceCardinality: '0..*', targetCardinality: '0..*' }))
      .toThrow("Source node type 'A' not found");
  });

  it('should add enum types', () => {
    const mm = new Metamodel('Test');
    mm.addEnumType({ name: 'Color', literals: ['red', 'green', 'blue'] });
    expect(mm.getEnumType('Color').literals).toEqual(['red', 'green', 'blue']);
  });

  it('should reject empty enums', () => {
    const mm = new Metamodel('Test');
    expect(() => mm.addEnumType({ name: 'Empty', literals: [] })).toThrow('at least one literal');
  });

  it('should validate enum property references', () => {
    const mm = new Metamodel('Test');
    expect(() => mm.addNodeType({
      name: 'Foo',
      properties: [{ name: 'color', type: { kind: 'enum', enumType: 'Color' } }],
    })).toThrow("Enum type 'Color' not found");
  });

  it('should find edges from/to node types', () => {
    const mm = new Metamodel('Test');
    mm.addNodeType({ name: 'A', properties: [] });
    mm.addNodeType({ name: 'B', properties: [] });
    mm.addEdgeType({ name: 'link', source: 'A', target: 'B', sourceCardinality: '0..*', targetCardinality: '0..*' });
    expect(mm.edgesFrom('A').length).toBe(1);
    expect(mm.edgesTo('B').length).toBe(1);
    expect(mm.edgesFrom('B').length).toBe(0);
  });
});

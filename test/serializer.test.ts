import { describe, it, expect, beforeEach } from 'vitest';
import { Metamodel } from '../src/metamodel/metamodel';
import { Model, resetAutoId } from '../src/model/model';
import { DslDefinition } from '../src/dsl/types';
import { serialize } from '../src/dsl/serializer';

function createTestSetup() {
  const mm = new Metamodel('UML');
  mm.addEnumType({ name: 'Visibility', literals: ['public', 'private', 'protected'] });
  mm.addNodeType({
    name: 'Class',
    properties: [{ name: 'name', type: { kind: 'primitive', type: 'string' } }],
  });
  mm.addNodeType({
    name: 'Attribute',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'type', type: { kind: 'primitive', type: 'string' } },
      { name: 'visibility', type: { kind: 'enum', enumType: 'Visibility' } },
    ],
  });
  mm.addEdgeType({ name: 'attributes', source: 'Class', target: 'Attribute', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'parent', source: 'Class', target: 'Class', sourceCardinality: '0..1', targetCardinality: '0..*' });

  const dsl: DslDefinition = {
    name: 'UML',
    indent: 2,
    nodeRules: new Map([
      ['Class', { nodeType: 'Class', pattern: 'class {name}', mode: 'standalone', childOrder: ['parent', 'attributes'] }],
      ['Attribute', { nodeType: 'Attribute', pattern: '{name}: {type} {visibility}', mode: 'nested' }],
    ]),
    edgeRules: new Map([
      ['parent', { edgeType: 'parent', pattern: 'extends {target}', mode: 'inline' }],
      ['attributes', { edgeType: 'attributes', pattern: '', mode: 'nested' }],
    ]),
    propertyRules: new Map(),
  };

  return { mm, dsl };
}

describe('Serializer', () => {
  beforeEach(() => resetAutoId());

  it('should serialize a simple class', () => {
    const { mm, dsl } = createTestSetup();
    const model = new Model(mm);
    model.addNode('Class', { name: 'Person' }, 'Person');

    const text = serialize(model, dsl);
    expect(text.trim()).toBe('class Person');
  });

  it('should serialize a class with attributes', () => {
    const { mm, dsl } = createTestSetup();
    const model = new Model(mm);
    model.addNode('Class', { name: 'Person' }, 'Person');
    model.addNode('Attribute', { name: 'age', type: 'number', visibility: 'public' }, 'age');
    model.addEdge('attributes', 'Person', 'age');

    const text = serialize(model, dsl);
    expect(text).toContain('class Person');
    expect(text).toContain('  age: number public');
  });

  it('should serialize inline edges', () => {
    const { mm, dsl } = createTestSetup();
    const model = new Model(mm);
    model.addNode('Class', { name: 'Entity' }, 'Entity');
    model.addNode('Class', { name: 'Person' }, 'Person');
    model.addEdge('parent', 'Person', 'Entity');

    const text = serialize(model, dsl);
    expect(text).toContain('class Person extends Entity');
  });

  it('should serialize a complete model', () => {
    const { mm, dsl } = createTestSetup();
    const model = new Model(mm);
    model.addNode('Class', { name: 'Entity' }, 'Entity');
    model.addNode('Class', { name: 'Person' }, 'Person');
    model.addNode('Attribute', { name: 'name', type: 'string', visibility: 'public' }, 'nameAttr');
    model.addNode('Attribute', { name: 'age', type: 'number', visibility: 'private' }, 'ageAttr');
    model.addEdge('parent', 'Person', 'Entity');
    model.addEdge('attributes', 'Person', 'nameAttr');
    model.addEdge('attributes', 'Person', 'ageAttr');

    const text = serialize(model, dsl);
    expect(text).toContain('class Entity');
    expect(text).toContain('class Person extends Entity');
    expect(text).toContain('  name: string public');
    expect(text).toContain('  age: number private');
  });
});

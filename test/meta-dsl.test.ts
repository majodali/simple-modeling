import { describe, it, expect } from 'vitest';
import { loadDefinition } from '../src/meta-dsl/loader';
import { Model } from '../src/model/model';
import { serialize } from '../src/dsl/serializer';

const sampleDefinition = `
metamodel UML
  enum Visibility
    public
    private
    protected

  node Class
    property name: string
    property isAbstract: boolean = false

  node Attribute
    property name: string
    property type: string
    property visibility: Visibility = public

  edge attributes: Class -> Attribute [0..*]
  edge parent: Class -> Class [0..1]

dsl UML
  indent 2

  node Class "class {name}"
    inline edge parent "extends {target}"
    nested edge attributes
      node Attribute "{name}: {type} {visibility}"
`;

describe('Meta-DSL Loader', () => {
  it('should parse a metamodel definition', () => {
    const { metamodel } = loadDefinition(sampleDefinition);

    expect(metamodel.name).toBe('UML');
    expect(metamodel.nodeTypes.size).toBe(2);
    expect(metamodel.edgeTypes.size).toBe(2);
    expect(metamodel.enumTypes.size).toBe(1);

    const classType = metamodel.getNodeType('Class');
    expect(classType.properties.length).toBe(2);
    expect(classType.properties[0].name).toBe('name');

    const attrType = metamodel.getNodeType('Attribute');
    expect(attrType.properties.length).toBe(3);

    const enumType = metamodel.getEnumType('Visibility');
    expect(enumType.literals).toEqual(['public', 'private', 'protected']);

    const attrsEdge = metamodel.getEdgeType('attributes');
    expect(attrsEdge.source).toBe('Class');
    expect(attrsEdge.target).toBe('Attribute');
  });

  it('should parse a DSL definition', () => {
    const { dsl } = loadDefinition(sampleDefinition);

    expect(dsl.name).toBe('UML');
    expect(dsl.indent).toBe(2);

    const classRule = dsl.nodeRules.get('Class');
    expect(classRule).toBeDefined();
    expect(classRule!.pattern).toBe('class {name}');
    expect(classRule!.mode).toBe('standalone');

    const attrRule = dsl.nodeRules.get('Attribute');
    expect(attrRule).toBeDefined();
    expect(attrRule!.pattern).toBe('{name}: {type} {visibility}');
    expect(attrRule!.mode).toBe('nested');

    const parentEdgeRule = dsl.edgeRules.get('parent');
    expect(parentEdgeRule).toBeDefined();
    expect(parentEdgeRule!.pattern).toBe('extends {target}');
    expect(parentEdgeRule!.mode).toBe('inline');

    const attrsEdgeRule = dsl.edgeRules.get('attributes');
    expect(attrsEdgeRule).toBeDefined();
    expect(attrsEdgeRule!.mode).toBe('nested');
  });

  it('should produce a usable metamodel+DSL for serialization', () => {
    const { metamodel, dsl } = loadDefinition(sampleDefinition);
    const model = new Model(metamodel);
    model.addNode('Class', { name: 'Person' }, 'Person');
    model.addNode('Attribute', { name: 'age', type: 'number', visibility: 'public' }, 'age');
    model.addEdge('attributes', 'Person', 'age');

    const text = serialize(model, dsl);
    expect(text).toContain('class Person');
    expect(text).toContain('age: number public');
  });
});

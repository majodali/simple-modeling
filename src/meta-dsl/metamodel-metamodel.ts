import { Metamodel } from '../metamodel/metamodel';

/**
 * The meta-metamodel: a metamodel whose instances define metamodels and DSLs.
 * This is hardcoded in TypeScript — the bootstrap layer.
 */
export function createMetaMetamodel(): Metamodel {
  const mm = new Metamodel('MetaMetamodel');

  // -- Enum types used in the meta-metamodel --
  mm.addEnumType({ name: 'Cardinality', literals: ['0..1', '1', '0..*', '1..*'] });
  mm.addEnumType({ name: 'PrimitiveType', literals: ['string', 'number', 'boolean'] });
  mm.addEnumType({ name: 'RenderMode', literals: ['inline', 'nested', 'standalone'] });

  // -- Node types for metamodel definitions --
  mm.addNodeType({
    name: 'MetamodelDef',
    properties: [{ name: 'name', type: { kind: 'primitive', type: 'string' } }],
  });

  mm.addNodeType({
    name: 'EnumDef',
    properties: [{ name: 'name', type: { kind: 'primitive', type: 'string' } }],
  });

  mm.addNodeType({
    name: 'EnumLiteral',
    properties: [{ name: 'name', type: { kind: 'primitive', type: 'string' } }],
  });

  mm.addNodeType({
    name: 'NodeTypeDef',
    properties: [{ name: 'name', type: { kind: 'primitive', type: 'string' } }],
  });

  mm.addNodeType({
    name: 'PropertyDef',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'type', type: { kind: 'primitive', type: 'string' } },
      { name: 'default', type: { kind: 'primitive', type: 'string' }, optional: true },
    ],
  });

  mm.addNodeType({
    name: 'EdgeTypeDef',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'source', type: { kind: 'primitive', type: 'string' } },
      { name: 'target', type: { kind: 'primitive', type: 'string' } },
      { name: 'cardinality', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  // -- Node types for DSL definitions --
  mm.addNodeType({
    name: 'DslDef',
    properties: [{ name: 'name', type: { kind: 'primitive', type: 'string' } }],
  });

  mm.addNodeType({
    name: 'IndentDef',
    properties: [{ name: 'size', type: { kind: 'primitive', type: 'number' } }],
  });

  mm.addNodeType({
    name: 'NodeRuleDef',
    properties: [
      { name: 'nodeType', type: { kind: 'primitive', type: 'string' } },
      { name: 'pattern', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addNodeType({
    name: 'EdgeRuleDef',
    properties: [
      { name: 'mode', type: { kind: 'enum', enumType: 'RenderMode' } },
      { name: 'edgeType', type: { kind: 'primitive', type: 'string' } },
      { name: 'pattern', type: { kind: 'primitive', type: 'string' }, optional: true },
    ],
  });

  // -- Edges --
  mm.addEdgeType({ name: 'metamodel_enums', source: 'MetamodelDef', target: 'EnumDef', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'enum_literals', source: 'EnumDef', target: 'EnumLiteral', sourceCardinality: '1..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'metamodel_nodes', source: 'MetamodelDef', target: 'NodeTypeDef', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'node_properties', source: 'NodeTypeDef', target: 'PropertyDef', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'metamodel_edges', source: 'MetamodelDef', target: 'EdgeTypeDef', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'dsl_indent', source: 'DslDef', target: 'IndentDef', sourceCardinality: '0..1', targetCardinality: '1' });
  mm.addEdgeType({ name: 'dsl_nodeRules', source: 'DslDef', target: 'NodeRuleDef', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'nodeRule_edgeRules', source: 'NodeRuleDef', target: 'EdgeRuleDef', sourceCardinality: '0..*', targetCardinality: '1' });

  return mm;
}

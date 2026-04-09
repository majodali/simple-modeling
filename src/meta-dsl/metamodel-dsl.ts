import { DslDefinition } from '../dsl/types';

/**
 * The DSL definition for the metamodel definition language.
 * This defines the textual syntax used to write metamodel + DSL definitions.
 */
export function createMetamodelDsl(): DslDefinition {
  return {
    name: 'MetamodelDSL',
    indent: 2,

    nodeRules: new Map([
      ['MetamodelDef', { nodeType: 'MetamodelDef', pattern: 'metamodel {name}', mode: 'standalone', childOrder: ['metamodel_enums', 'metamodel_nodes', 'metamodel_edges'] }],
      ['EnumDef', { nodeType: 'EnumDef', pattern: 'enum {name}', mode: 'nested', childOrder: ['enum_literals'] }],
      ['EnumLiteral', { nodeType: 'EnumLiteral', pattern: '{name}', mode: 'nested' }],
      ['NodeTypeDef', { nodeType: 'NodeTypeDef', pattern: 'node {name}', mode: 'nested', childOrder: ['node_properties'] }],
      ['PropertyDef', { nodeType: 'PropertyDef', pattern: 'property {name}: {type}', mode: 'nested' }],
      ['EdgeTypeDef', { nodeType: 'EdgeTypeDef', pattern: 'edge {name}: {source} -> {target} [{cardinality}]', mode: 'nested' }],
      ['DslDef', { nodeType: 'DslDef', pattern: 'dsl {name}', mode: 'standalone', childOrder: ['dsl_indent', 'dsl_nodeRules'] }],
      ['IndentDef', { nodeType: 'IndentDef', pattern: 'indent {size}', mode: 'nested' }],
      ['NodeRuleDef', { nodeType: 'NodeRuleDef', pattern: 'node {nodeType} {pattern}', mode: 'nested', childOrder: ['nodeRule_edgeRules'] }],
      ['EdgeRuleDef', { nodeType: 'EdgeRuleDef', pattern: '{mode} edge {edgeType} {pattern}', mode: 'nested' }],
    ]),

    edgeRules: new Map([
      ['metamodel_enums', { edgeType: 'metamodel_enums', pattern: '', mode: 'nested' }],
      ['enum_literals', { edgeType: 'enum_literals', pattern: '', mode: 'nested' }],
      ['metamodel_nodes', { edgeType: 'metamodel_nodes', pattern: '', mode: 'nested' }],
      ['node_properties', { edgeType: 'node_properties', pattern: '', mode: 'nested' }],
      ['metamodel_edges', { edgeType: 'metamodel_edges', pattern: '', mode: 'nested' }],
      ['dsl_indent', { edgeType: 'dsl_indent', pattern: '', mode: 'nested' }],
      ['dsl_nodeRules', { edgeType: 'dsl_nodeRules', pattern: '', mode: 'nested' }],
      ['nodeRule_edgeRules', { edgeType: 'nodeRule_edgeRules', pattern: '', mode: 'nested' }],
    ]),

    propertyRules: new Map(),
  };
}

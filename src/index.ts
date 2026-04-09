export { Metamodel } from './metamodel/metamodel';
export type { NodeType, EdgeType, EnumType, PropertyDef, PropertyValueType, Cardinality } from './metamodel/types';

export { Model, resetAutoId } from './model/model';
export { ModelBuilder } from './model/builder';
export type { Node, Edge } from './model/types';

export type { DslDefinition, NodeRule, EdgeRule, PropertyRule, RenderMode } from './dsl/types';
export { serialize } from './dsl/serializer';
export { deserialize } from './dsl/deserializer';
export { compilePattern, expandPattern, matchPattern } from './dsl/pattern';
export { tokenizeLines, buildIndentTree } from './dsl/indent';
export type { IndentLine, IndentNode } from './dsl/indent';

export { loadDefinition } from './meta-dsl/loader';
export { createMetaMetamodel } from './meta-dsl/metamodel-metamodel';
export { createMetamodelDsl } from './meta-dsl/metamodel-dsl';

export type { TransformResult, TransformFn, TransformerDef } from './transform/types';
export { TransformRegistry, globalRegistry } from './transform/registry';

export {
  getChildOrder, setChildOrder, getSourceLine, setSourceLine,
  insertInChildOrder, removeFromChildOrder, reorderChild,
  CHILD_ORDER, SOURCE_LINE,
} from './model/annotations';

export { diffModels } from './model/diff';
export type { ModelDiff, NodeChange, EdgeChange, ChangeKind } from './model/diff';

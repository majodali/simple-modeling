export type RenderMode = 'inline' | 'nested' | 'standalone';

export interface NodeRule {
  nodeType: string;
  pattern: string;
  mode: RenderMode;
  childOrder?: string[];
  /** Maps pattern placeholder names to edge type names.
   *  e.g., { startPt: 'start_point', endPt: 'end_point' }
   *  Tells the deserializer to create edges from matched placeholder values.
   *  For :* placeholders, the value is split on whitespace and one edge is created per ref. */
  edgeMappings?: Record<string, string>;
}

export interface EdgeRule {
  edgeType: string;
  pattern: string;
  mode: RenderMode;
}

export interface PropertyRule {
  property: string;
  pattern: string;
  mode: RenderMode;
}

export interface DslDefinition {
  name: string;
  indent: number;
  nodeRules: Map<string, NodeRule>;
  edgeRules: Map<string, EdgeRule>;
  propertyRules: Map<string, PropertyRule>;
}

export type Cardinality = '0..1' | '1' | '0..*' | '1..*';

export interface EnumType {
  name: string;
  literals: string[];
}

export type PropertyValueType =
  | { kind: 'primitive'; type: 'string' | 'number' | 'boolean' }
  | { kind: 'enum'; enumType: string }
  | { kind: 'list'; elementType: PropertyValueType }
  | { kind: 'object'; fields: Record<string, PropertyValueType> };

export interface PropertyDef {
  name: string;
  type: PropertyValueType;
  optional?: boolean;
  defaultValue?: unknown;
}

export interface NodeType {
  name: string;
  properties: PropertyDef[];
}

export interface EdgeType {
  name: string;
  source: string;
  target: string;
  sourceCardinality: Cardinality;
  targetCardinality: Cardinality;
}

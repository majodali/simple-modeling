import { NodeType, EdgeType, EnumType, PropertyDef, PropertyValueType } from './types';

export class Metamodel {
  readonly name: string;
  readonly nodeTypes = new Map<string, NodeType>();
  readonly edgeTypes = new Map<string, EdgeType>();
  readonly enumTypes = new Map<string, EnumType>();

  constructor(name: string) {
    this.name = name;
  }

  addNodeType(nodeType: NodeType): this {
    if (this.nodeTypes.has(nodeType.name)) {
      throw new Error(`Node type '${nodeType.name}' already exists`);
    }
    this.validatePropertyDefs(nodeType.properties);
    this.nodeTypes.set(nodeType.name, nodeType);
    return this;
  }

  addEdgeType(edgeType: EdgeType): this {
    if (this.edgeTypes.has(edgeType.name)) {
      throw new Error(`Edge type '${edgeType.name}' already exists`);
    }
    if (!this.nodeTypes.has(edgeType.source)) {
      throw new Error(`Source node type '${edgeType.source}' not found for edge '${edgeType.name}'`);
    }
    if (!this.nodeTypes.has(edgeType.target)) {
      throw new Error(`Target node type '${edgeType.target}' not found for edge '${edgeType.name}'`);
    }
    this.edgeTypes.set(edgeType.name, edgeType);
    return this;
  }

  addEnumType(enumType: EnumType): this {
    if (this.enumTypes.has(enumType.name)) {
      throw new Error(`Enum type '${enumType.name}' already exists`);
    }
    if (enumType.literals.length === 0) {
      throw new Error(`Enum type '${enumType.name}' must have at least one literal`);
    }
    this.enumTypes.set(enumType.name, enumType);
    return this;
  }

  getNodeType(name: string): NodeType {
    const nt = this.nodeTypes.get(name);
    if (!nt) throw new Error(`Node type '${name}' not found`);
    return nt;
  }

  getEdgeType(name: string): EdgeType {
    const et = this.edgeTypes.get(name);
    if (!et) throw new Error(`Edge type '${name}' not found`);
    return et;
  }

  getEnumType(name: string): EnumType {
    const en = this.enumTypes.get(name);
    if (!en) throw new Error(`Enum type '${name}' not found`);
    return en;
  }

  edgesFrom(nodeTypeName: string): EdgeType[] {
    return [...this.edgeTypes.values()].filter(e => e.source === nodeTypeName);
  }

  edgesTo(nodeTypeName: string): EdgeType[] {
    return [...this.edgeTypes.values()].filter(e => e.target === nodeTypeName);
  }

  private validatePropertyDefs(props: PropertyDef[]): void {
    const names = new Set<string>();
    for (const prop of props) {
      if (names.has(prop.name)) {
        throw new Error(`Duplicate property name '${prop.name}'`);
      }
      names.add(prop.name);
      this.validatePropertyValueType(prop.type);
    }
  }

  private validatePropertyValueType(pvt: PropertyValueType): void {
    switch (pvt.kind) {
      case 'primitive':
        break;
      case 'enum':
        if (!this.enumTypes.has(pvt.enumType)) {
          throw new Error(`Enum type '${pvt.enumType}' not found`);
        }
        break;
      case 'list':
        this.validatePropertyValueType(pvt.elementType);
        break;
      case 'object':
        for (const field of Object.values(pvt.fields)) {
          this.validatePropertyValueType(field);
        }
        break;
    }
  }
}

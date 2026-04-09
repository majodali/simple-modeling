import { Metamodel } from '../metamodel/metamodel';
import { Cardinality, PropertyValueType } from '../metamodel/types';
import { Node, Edge } from './types';
import { removeFromChildOrder, insertInChildOrder } from './annotations';

let autoIdCounter = 0;

function generateId(): string {
  return `_node_${++autoIdCounter}`;
}

export function resetAutoId(): void {
  autoIdCounter = 0;
}

export class Model {
  readonly metamodel: Metamodel;
  readonly nodes = new Map<string, Node>();
  readonly edges = new Map<string, Edge>();
  private edgeIdCounter = 0;

  constructor(metamodel: Metamodel) {
    this.metamodel = metamodel;
  }

  addNode(type: string, properties: Record<string, unknown> = {}, name?: string): Node {
    this.metamodel.getNodeType(type);
    const id = name ?? generateId();
    if (this.nodes.has(id)) {
      throw new Error(`Node with id '${id}' already exists`);
    }
    const node: Node = { id, name, type, properties, annotations: {} };
    this.nodes.set(id, node);
    return node;
  }

  addEdge(type: string, sourceId: string, targetId: string): Edge {
    const edgeType = this.metamodel.getEdgeType(type);
    const source = this.nodes.get(sourceId);
    if (!source) throw new Error(`Source node '${sourceId}' not found`);
    const target = this.nodes.get(targetId);
    if (!target) throw new Error(`Target node '${targetId}' not found`);

    if (source.type !== edgeType.source) {
      throw new Error(`Source node type '${source.type}' doesn't match edge source type '${edgeType.source}'`);
    }
    if (target.type !== edgeType.target) {
      throw new Error(`Target node type '${target.type}' doesn't match edge target type '${edgeType.target}'`);
    }

    const id = `_edge_${++this.edgeIdCounter}`;
    const edge: Edge = { id, type, source: sourceId, target: targetId, annotations: {} };
    this.edges.set(id, edge);
    return edge;
  }

  getNode(id: string): Node {
    const node = this.nodes.get(id);
    if (!node) throw new Error(`Node '${id}' not found`);
    return node;
  }

  findNodeByName(name: string): Node | undefined {
    for (const node of this.nodes.values()) {
      if (node.name === name) return node;
    }
    return undefined;
  }

  edgesFrom(nodeId: string, edgeType?: string): Edge[] {
    return [...this.edges.values()].filter(
      e => e.source === nodeId && (!edgeType || e.type === edgeType)
    );
  }

  edgesTo(nodeId: string, edgeType?: string): Edge[] {
    return [...this.edges.values()].filter(
      e => e.target === nodeId && (!edgeType || e.type === edgeType)
    );
  }

  // --- Mutation methods ---

  /** Remove a node and all its connected edges. Updates _childOrder on parent nodes. */
  removeNode(id: string): void {
    const node = this.getNode(id);

    // Remove all connected edges and update parent _childOrder annotations
    const connectedEdges = [
      ...this.edgesFrom(id),
      ...this.edgesTo(id),
    ];
    for (const edge of connectedEdges) {
      this.edges.delete(edge.id);
      // If this node is the target, update the source's _childOrder
      if (edge.target === id) {
        const source = this.nodes.get(edge.source);
        if (source) removeFromChildOrder(source, id);
      }
    }

    this.nodes.delete(id);
  }

  /** Remove an edge by id. */
  removeEdge(id: string): void {
    const edge = this.edges.get(id);
    if (!edge) throw new Error(`Edge '${id}' not found`);
    this.edges.delete(id);
  }

  /** Update a single property on a node. */
  updateNodeProperty(nodeId: string, property: string, value: unknown): void {
    const node = this.getNode(nodeId);
    node.properties[property] = value;
  }

  /**
   * Move a node to a new parent via a specified edge type.
   * Removes any existing edge of the same type pointing to this node from its old parent.
   * Updates _childOrder on both old and new parents.
   */
  moveNode(nodeId: string, newParentId: string, edgeType: string, position?: number): void {
    const node = this.getNode(nodeId);
    const newParent = this.getNode(newParentId);
    const et = this.metamodel.getEdgeType(edgeType);

    // Remove existing edges of this type targeting this node (detach from old parent)
    const incomingEdges = this.edgesTo(nodeId, edgeType);
    for (const edge of incomingEdges) {
      const oldParent = this.nodes.get(edge.source);
      if (oldParent) removeFromChildOrder(oldParent, nodeId);
      this.edges.delete(edge.id);
    }

    // Create new edge to new parent
    this.addEdge(edgeType, newParentId, nodeId);
    insertInChildOrder(newParent, nodeId, position);
  }

  validate(): string[] {
    const errors: string[] = [];

    for (const node of this.nodes.values()) {
      const nodeType = this.metamodel.nodeTypes.get(node.type);
      if (!nodeType) {
        errors.push(`Node '${node.id}' has unknown type '${node.type}'`);
        continue;
      }
      for (const prop of nodeType.properties) {
        if (!prop.optional && prop.defaultValue === undefined && !(prop.name in node.properties)) {
          errors.push(`Node '${node.id}' missing required property '${prop.name}'`);
        }
        if (prop.name in node.properties) {
          const typeError = this.validatePropertyValue(node.properties[prop.name], prop.type);
          if (typeError) {
            errors.push(`Node '${node.id}' property '${prop.name}': ${typeError}`);
          }
        }
      }
    }

    for (const edgeType of this.metamodel.edgeTypes.values()) {
      for (const node of this.nodes.values()) {
        if (node.type === edgeType.source) {
          const outgoing = this.edgesFrom(node.id, edgeType.name);
          const err = this.checkCardinality(outgoing.length, edgeType.sourceCardinality, `Node '${node.id}' edge '${edgeType.name}' (outgoing)`);
          if (err) errors.push(err);
        }
        if (node.type === edgeType.target) {
          const incoming = this.edgesTo(node.id, edgeType.name);
          const err = this.checkCardinality(incoming.length, edgeType.targetCardinality, `Node '${node.id}' edge '${edgeType.name}' (incoming)`);
          if (err) errors.push(err);
        }
      }
    }

    return errors;
  }

  private checkCardinality(count: number, cardinality: Cardinality, context: string): string | null {
    switch (cardinality) {
      case '0..1':
        if (count > 1) return `${context}: expected 0..1, got ${count}`;
        break;
      case '1':
        if (count !== 1) return `${context}: expected exactly 1, got ${count}`;
        break;
      case '0..*':
        break;
      case '1..*':
        if (count < 1) return `${context}: expected 1..*, got ${count}`;
        break;
    }
    return null;
  }

  private validatePropertyValue(value: unknown, type: PropertyValueType): string | null {
    switch (type.kind) {
      case 'primitive':
        if (typeof value !== type.type) {
          return `expected ${type.type}, got ${typeof value}`;
        }
        return null;
      case 'enum': {
        const enumType = this.metamodel.enumTypes.get(type.enumType);
        if (!enumType) return `unknown enum type '${type.enumType}'`;
        if (typeof value !== 'string' || !enumType.literals.includes(value)) {
          return `expected one of [${enumType.literals.join(', ')}], got '${value}'`;
        }
        return null;
      }
      case 'list':
        if (!Array.isArray(value)) return `expected array, got ${typeof value}`;
        for (let i = 0; i < value.length; i++) {
          const err = this.validatePropertyValue(value[i], type.elementType);
          if (err) return `[${i}]: ${err}`;
        }
        return null;
      case 'object': {
        if (typeof value !== 'object' || value === null || Array.isArray(value)) {
          return `expected object, got ${typeof value}`;
        }
        const obj = value as Record<string, unknown>;
        for (const [fieldName, fieldType] of Object.entries(type.fields)) {
          if (!(fieldName in obj)) return `missing field '${fieldName}'`;
          const err = this.validatePropertyValue(obj[fieldName], fieldType);
          if (err) return `field '${fieldName}': ${err}`;
        }
        return null;
      }
    }
  }
}

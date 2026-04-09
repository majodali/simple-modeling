import { Model } from '../model/model';
import { Node, Edge } from '../model/types';
import { DslDefinition, NodeRule, EdgeRule, PropertyRule } from './types';
import { expandPattern, compilePattern, CompiledPattern } from './pattern';
import { getChildOrder } from '../model/annotations';

export class Serializer {
  private model: Model;
  private dsl: DslDefinition;
  private indentStr: string;
  private compiledNodePatterns = new Map<string, CompiledPattern>();

  constructor(model: Model, dsl: DslDefinition) {
    this.model = model;
    this.dsl = dsl;
    this.indentStr = ' '.repeat(dsl.indent);

    // Pre-compile node patterns so we have modifier info for expandPattern
    for (const [key, rule] of dsl.nodeRules) {
      this.compiledNodePatterns.set(key, compilePattern(rule.pattern));
    }
  }

  serialize(): string {
    const lines: string[] = [];

    const standaloneNodeRules = [...this.dsl.nodeRules.values()].filter(r => r.mode === 'standalone');
    const nestedNodeRules = [...this.dsl.nodeRules.values()].filter(r => r.mode === 'nested');

    // Collect nodes that are targets of nested edges (they'll be rendered under their parent)
    const nestedNodeIds = new Set<string>();
    for (const edgeRule of this.dsl.edgeRules.values()) {
      if (edgeRule.mode === 'nested') {
        for (const edge of this.model.edges.values()) {
          if (edge.type === edgeRule.edgeType) {
            nestedNodeIds.add(edge.target);
          }
        }
      }
    }

    // Render standalone/root nodes
    for (const node of this.model.nodes.values()) {
      const rule = this.dsl.nodeRules.get(node.type);
      if (!rule || rule.mode !== 'standalone') continue;
      if (nestedNodeIds.has(node.id)) continue;
      this.serializeNode(node, rule, 0, lines);
    }

    // Render standalone edges
    for (const edgeRule of this.dsl.edgeRules.values()) {
      if (edgeRule.mode !== 'standalone') continue;
      for (const edge of this.model.edges.values()) {
        if (edge.type === edgeRule.edgeType) {
          lines.push(this.serializeEdgeStandalone(edge, edgeRule));
        }
      }
    }

    return lines.join('\n') + '\n';
  }

  private serializeNode(node: Node, rule: NodeRule, depth: number, lines: string[]): void {
    const prefix = this.indentStr.repeat(depth);

    // Build values for pattern placeholders from node properties, name, and edge mappings
    const values = this.nodeValues(node, rule);

    // Build inline parts
    const inlineParts: string[] = [];
    const childOrder = rule.childOrder ?? this.defaultChildOrder(node);

    for (const childName of childOrder) {
      // Check if it's an inline edge
      const edgeRule = this.dsl.edgeRules.get(childName);
      if (edgeRule && edgeRule.mode === 'inline') {
        const edges = this.model.edgesFrom(node.id, childName);
        for (const edge of edges) {
          inlineParts.push(this.serializeEdgeInline(edge, edgeRule));
        }
        continue;
      }
      // Check if it's an inline property
      const propRule = this.dsl.propertyRules.get(`${node.type}.${childName}`);
      if (propRule && propRule.mode === 'inline') {
        if (childName in node.properties) {
          inlineParts.push(this.serializePropertyInline(childName, node.properties[childName], propRule));
        }
      }
    }

    // Emit the node line
    const compiled = this.compiledNodePatterns.get(rule.nodeType);
    let line = prefix + expandPattern(rule.pattern, values, compiled?.modifiers);
    if (inlineParts.length > 0) {
      line += ' ' + inlineParts.join(' ');
    }
    lines.push(line);

    // Emit nested children — use _childOrder annotation if present for
    // exact ordering, otherwise fall back to edge-type-grouped ordering.
    const annotatedOrder = getChildOrder(node);
    if (annotatedOrder) {
      this.serializeChildrenByAnnotation(node, annotatedOrder, depth, prefix, lines);
    } else {
      this.serializeChildrenByEdgeType(node, childOrder, depth, prefix, lines);
    }
  }

  /** Emit nested children in exact annotated order (intermixed edge types). */
  private serializeChildrenByAnnotation(
    node: Node, childIds: string[], depth: number, prefix: string, lines: string[],
  ): void {
    for (const childId of childIds) {
      // Find the edge from this node to the child
      const edge = this.model.edgesFrom(node.id).find(e => e.target === childId);
      if (edge) {
        const edgeRule = this.dsl.edgeRules.get(edge.type);
        if (edgeRule && edgeRule.mode === 'nested') {
          const targetNode = this.model.getNode(edge.target);
          const targetRule = this.dsl.nodeRules.get(targetNode.type);
          if (targetRule) {
            this.serializeNode(targetNode, targetRule, depth + 1, lines);
          }
        }
        continue;
      }
      // Could be a nested property (childId = property name)
      const propRule = this.dsl.propertyRules.get(`${node.type}.${childId}`);
      if (propRule && propRule.mode === 'nested') {
        if (childId in node.properties) {
          const propLine = prefix + this.indentStr + this.serializePropertyNested(childId, node.properties[childId], propRule);
          lines.push(propLine);
        }
      }
    }
  }

  /** Emit nested children grouped by edge type (default when no annotation). */
  private serializeChildrenByEdgeType(
    node: Node, childOrder: string[], depth: number, prefix: string, lines: string[],
  ): void {
    for (const childName of childOrder) {
      const edgeRule = this.dsl.edgeRules.get(childName);
      if (edgeRule && edgeRule.mode === 'nested') {
        const edges = this.model.edgesFrom(node.id, childName);
        for (const edge of edges) {
          const targetNode = this.model.getNode(edge.target);
          const targetRule = this.dsl.nodeRules.get(targetNode.type);
          if (targetRule) {
            this.serializeNode(targetNode, targetRule, depth + 1, lines);
          }
        }
        continue;
      }
      const propRule = this.dsl.propertyRules.get(`${node.type}.${childName}`);
      if (propRule && propRule.mode === 'nested') {
        if (childName in node.properties) {
          const propLine = prefix + this.indentStr + this.serializePropertyNested(childName, node.properties[childName], propRule);
          lines.push(propLine);
        }
      }
    }
  }

  private serializeEdgeInline(edge: Edge, rule: EdgeRule): string {
    const target = this.model.getNode(edge.target);
    const source = this.model.getNode(edge.source);
    return expandPattern(rule.pattern, {
      source: source.name ?? source.id,
      target: target.name ?? target.id,
    });
  }

  private serializeEdgeStandalone(edge: Edge, rule: EdgeRule): string {
    const source = this.model.getNode(edge.source);
    const target = this.model.getNode(edge.target);
    return expandPattern(rule.pattern, {
      source: source.name ?? source.id,
      target: target.name ?? target.id,
    });
  }

  private serializePropertyInline(name: string, value: unknown, rule: PropertyRule): string {
    return expandPattern(rule.pattern, { name, value: this.formatValue(value) });
  }

  private serializePropertyNested(name: string, value: unknown, rule: PropertyRule): string {
    return expandPattern(rule.pattern, { name, value: this.formatValue(value) });
  }

  private nodeValues(node: Node, rule?: NodeRule): Record<string, string> {
    const values: Record<string, string> = {};
    if (node.name) values['name'] = node.name;
    values['id'] = node.id;
    values['type'] = node.type;
    for (const [key, val] of Object.entries(node.properties)) {
      values[key] = this.formatValue(val);
    }

    // Populate edge mapping values from actual edges
    if (rule?.edgeMappings) {
      const compiled = this.compiledNodePatterns.get(rule.nodeType);
      for (const [placeholder, edgeTypeName] of Object.entries(rule.edgeMappings)) {
        const edgeType = this.model.metamodel.getEdgeType(edgeTypeName);
        const modifier = compiled?.modifiers[placeholder];

        let edges: Edge[];
        if (node.type === edgeType.source) {
          edges = this.model.edgesFrom(node.id, edgeTypeName);
        } else {
          edges = this.model.edgesTo(node.id, edgeTypeName);
        }

        if (modifier === '*') {
          // Variable-length: join all target/source names with spaces
          const refs = edges.map(e => {
            const other = node.type === edgeType.source
              ? this.model.getNode(e.target)
              : this.model.getNode(e.source);
            return other.name ?? other.id;
          });
          values[placeholder] = refs.join(' ');
        } else if (edges.length > 0) {
          // Single edge: use the first target/source name
          const other = node.type === edgeType.source
            ? this.model.getNode(edges[0].target)
            : this.model.getNode(edges[0].source);
          values[placeholder] = other.name ?? other.id;
        }
      }
    }

    return values;
  }

  private formatValue(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (Array.isArray(value)) return value.map(v => this.formatValue(v)).join(', ');
    return JSON.stringify(value);
  }

  private defaultChildOrder(node: Node): string[] {
    const order: string[] = [];
    const edgeTypes = this.model.metamodel.edgesFrom(node.type);
    for (const et of edgeTypes) {
      order.push(et.name);
    }
    const nodeType = this.model.metamodel.getNodeType(node.type);
    for (const prop of nodeType.properties) {
      order.push(prop.name);
    }
    return order;
  }
}

export function serialize(model: Model, dsl: DslDefinition): string {
  return new Serializer(model, dsl).serialize();
}

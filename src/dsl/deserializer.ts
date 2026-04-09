import { Metamodel } from '../metamodel/metamodel';
import { Model } from '../model/model';
import { DslDefinition, NodeRule, EdgeRule, PropertyRule } from './types';
import { tokenizeLines, buildIndentTree, IndentNode } from './indent';
import { compilePattern, matchPattern, CompiledPattern, stripDelimiters } from './pattern';
import { setChildOrder, setSourceLine } from '../model/annotations';

interface CompiledRule<T> {
  rule: T;
  compiled: CompiledPattern;
}

export class Deserializer {
  private metamodel: Metamodel;
  private dsl: DslDefinition;
  private model: Model;
  private compiledNodeRules: CompiledRule<NodeRule>[];
  private compiledEdgeRules: CompiledRule<EdgeRule>[];
  private compiledPropertyRules: CompiledRule<PropertyRule>[];
  private nodesByName = new Map<string, string>();

  constructor(metamodel: Metamodel, dsl: DslDefinition) {
    this.metamodel = metamodel;
    this.dsl = dsl;
    this.model = new Model(metamodel);

    this.compiledNodeRules = [...dsl.nodeRules.values()].map(rule => ({
      rule,
      compiled: compilePattern(rule.pattern),
    }));

    this.compiledEdgeRules = [...dsl.edgeRules.values()].map(rule => ({
      rule,
      compiled: compilePattern(rule.pattern),
    }));

    this.compiledPropertyRules = [...dsl.propertyRules.values()].map(rule => ({
      rule,
      compiled: compilePattern(rule.pattern),
    }));
  }

  deserialize(text: string): Model {
    const lines = tokenizeLines(text, this.dsl.indent);
    const tree = buildIndentTree(lines);

    // First pass: create all nodes
    for (const root of tree) {
      this.processNodeTree(root, null);
    }

    // Second pass: resolve standalone edges
    for (const root of tree) {
      this.processStandaloneEdges(root);
    }

    return this.model;
  }

  /** Process an indent tree node. Returns the created node's ID if a node was created. */
  private processNodeTree(indentNode: IndentNode, parentNodeId: string | null): string | null {
    // Try to match this line as a node
    const nodeMatch = this.matchNode(indentNode.line.content);
    if (nodeMatch) {
      const { rule, values } = nodeMatch;
      const nodeType = this.metamodel.getNodeType(rule.nodeType);
      const properties: Record<string, unknown> = {};

      // Extract properties from pattern placeholders
      for (const prop of nodeType.properties) {
        if (prop.name in values) {
          properties[prop.name] = this.parsePropertyValue(values[prop.name], prop.type);
        }
      }

      const name = values['name'];
      const node = this.model.addNode(rule.nodeType, properties, name);
      setSourceLine(node, indentNode.line.lineNumber);
      if (name) {
        this.nodesByName.set(name, node.id);
      }

      // Handle inline edges extracted from the line
      this.processInlineEdges(indentNode.line.content, node.id, rule);

      // Handle edge mappings: placeholders that resolve to node references
      this.processEdgeMappings(values, node.id, rule);

      // If this node is a child of another, find the edge type that connects them
      if (parentNodeId) {
        const parentNode = this.model.getNode(parentNodeId);
        const edgeType = this.findEdgeType(parentNode.type, rule.nodeType);
        if (edgeType) {
          const edge = this.model.addEdge(edgeType.name, parentNodeId, node.id);
          setSourceLine(edge, indentNode.line.lineNumber);
        }
      }

      // Process children and record their order
      const childNodeIds: string[] = [];
      for (const child of indentNode.children) {
        const childId = this.processNodeTree(child, node.id);
        if (childId) childNodeIds.push(childId);
      }
      if (childNodeIds.length > 0) {
        setChildOrder(node, childNodeIds);
      }
      return node.id;
    }

    // Try to match as a property
    // (properties are handled during node parsing from inline values)

    // Recurse into children for unmatched structural nodes
    for (const child of indentNode.children) {
      this.processNodeTree(child, parentNodeId);
    }
    return null;
  }

  private processStandaloneEdges(indentNode: IndentNode): void {
    for (const { rule, compiled } of this.compiledEdgeRules) {
      if (rule.mode !== 'standalone') continue;
      const values = matchPattern(compiled, indentNode.line.content);
      if (values) {
        const sourceId = this.resolveNodeRef(values['source']);
        const targetId = this.resolveNodeRef(values['target']);
        if (sourceId && targetId) {
          this.model.addEdge(rule.edgeType, sourceId, targetId);
        }
        return;
      }
    }

    for (const child of indentNode.children) {
      this.processStandaloneEdges(child);
    }
  }

  private matchNode(content: string): { rule: NodeRule; values: Record<string, string> } | null {
    for (const { rule, compiled } of this.compiledNodeRules) {
      // For nodes with inline edges, we need to match just the node part
      // Try matching the full line first
      const values = matchPattern(compiled, content);
      if (values) {
        return { rule, values };
      }
      // Try matching just the beginning of the line (before inline edges)
      const parts = this.tryPartialMatch(compiled, content);
      if (parts) {
        return { rule, values: parts };
      }
    }
    return null;
  }

  private tryPartialMatch(compiled: CompiledPattern, content: string): Record<string, string> | null {
    // Create a non-anchored-end version of the regex for lines with inline edge suffixes
    const source = compiled.regex.source;
    if (source.endsWith('$')) {
      const partial = new RegExp(source.slice(0, -1));
      const m = partial.exec(content);
      if (m && m.groups) {
        const result: Record<string, string> = {};
        for (const name of compiled.placeholders) {
          if (m.groups[name]) {
            result[name] = stripDelimiters(m.groups[name], compiled.modifiers[name]);
          }
        }
        return result;
      }
    }
    return null;
  }

  private processInlineEdges(content: string, nodeId: string, nodeRule: NodeRule): void {
    for (const { rule, compiled } of this.compiledEdgeRules) {
      if (rule.mode !== 'inline') continue;
      if (compiled.placeholders.length === 0) continue;

      // Use non-anchored search — inline edge patterns appear within the line,
      // not as the whole line (the node pattern occupies the start)
      const source = compiled.regex.source;
      const innerSource = source.replace(/^\^/, '').replace(/\$$/, '');
      const searchRegex = new RegExp(innerSource);
      const m = searchRegex.exec(content);
      if (m && m.groups) {
        const values: Record<string, string> = {};
        for (const name of compiled.placeholders) {
          if (m.groups[name]) values[name] = m.groups[name];
        }
        const targetRef = values['target'];
        if (targetRef) {
          const targetId = this.resolveNodeRef(targetRef);
          if (targetId) {
            this.model.addEdge(rule.edgeType, nodeId, targetId);
          } else {
            this.deferredInlineEdges.push({ edgeType: rule.edgeType, sourceId: nodeId, targetRef });
          }
        }
      }
    }
  }

  private processEdgeMappings(values: Record<string, string>, nodeId: string, rule: NodeRule): void {
    if (!rule.edgeMappings) return;

    for (const [placeholder, edgeTypeName] of Object.entries(rule.edgeMappings)) {
      const refValue = values[placeholder];
      if (!refValue) continue;

      // Check if this is a :* modifier — split on whitespace for variable-length refs
      const compiled = this.compiledNodeRules.find(cr => cr.rule.nodeType === rule.nodeType);
      const modifier = compiled?.compiled.modifiers[placeholder];
      const refs = modifier === '*' ? refValue.split(/\s+/) : [refValue];

      // Determine edge direction from the EdgeType definition
      const edgeType = this.metamodel.getEdgeType(edgeTypeName);
      const nodeType = this.model.getNode(nodeId).type;

      for (const ref of refs) {
        const targetId = this.resolveNodeRef(ref);
        if (targetId) {
          if (nodeType === edgeType.source) {
            this.model.addEdge(edgeTypeName, nodeId, targetId);
          } else if (nodeType === edgeType.target) {
            this.model.addEdge(edgeTypeName, targetId, nodeId);
          }
        } else {
          // Defer if target not yet created
          if (nodeType === edgeType.source) {
            this.deferredEdgeMappings.push({ edgeType: edgeTypeName, sourceId: nodeId, targetRef: ref });
          } else if (nodeType === edgeType.target) {
            this.deferredEdgeMappings.push({ edgeType: edgeTypeName, sourceId: ref, targetRef: nodeId, sourceIsRef: true });
          }
        }
      }
    }
  }

  private deferredEdgeMappings: Array<{
    edgeType: string;
    sourceId: string;
    targetRef: string;
    sourceIsRef?: boolean;
  }> = [];

  private deferredInlineEdges: Array<{ edgeType: string; sourceId: string; targetRef: string }> = [];

  resolveDeferredEdges(): void {
    for (const deferred of this.deferredInlineEdges) {
      const targetId = this.resolveNodeRef(deferred.targetRef);
      if (targetId) {
        this.model.addEdge(deferred.edgeType, deferred.sourceId, targetId);
      }
    }
    this.deferredInlineEdges = [];

    for (const deferred of this.deferredEdgeMappings) {
      const sourceId = deferred.sourceIsRef
        ? this.resolveNodeRef(deferred.sourceId)
        : deferred.sourceId;
      const targetId = deferred.sourceIsRef
        ? deferred.targetRef
        : this.resolveNodeRef(deferred.targetRef);
      if (sourceId && targetId) {
        this.model.addEdge(deferred.edgeType, sourceId, targetId);
      }
    }
    this.deferredEdgeMappings = [];
  }

  private resolveNodeRef(ref: string): string | null {
    // Try by name first, then by id
    if (this.nodesByName.has(ref)) return this.nodesByName.get(ref)!;
    if (this.model.nodes.has(ref)) return ref;
    return null;
  }

  private findEdgeType(sourceType: string, targetType: string) {
    for (const et of this.metamodel.edgeTypes.values()) {
      if (et.source === sourceType && et.target === targetType) {
        // Check that there's a nested edge rule for this
        const edgeRule = this.dsl.edgeRules.get(et.name);
        if (edgeRule && edgeRule.mode === 'nested') {
          return et;
        }
      }
    }
    return null;
  }

  private parsePropertyValue(raw: string, type: import('../metamodel/types').PropertyValueType): unknown {
    switch (type.kind) {
      case 'primitive':
        switch (type.type) {
          case 'string': return raw;
          case 'number': return Number(raw);
          case 'boolean': return raw === 'true';
        }
        break;
      case 'enum':
        return raw;
      case 'list':
        return raw.split(',').map(s => this.parsePropertyValue(s.trim(), type.elementType));
      case 'object':
        return JSON.parse(raw);
    }
    return raw;
  }
}

export function deserialize(text: string, metamodel: Metamodel, dsl: DslDefinition): Model {
  const d = new Deserializer(metamodel, dsl);
  const model = d.deserialize(text);
  d.resolveDeferredEdges();
  return model;
}

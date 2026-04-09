import { Metamodel } from '../metamodel/metamodel';
import { DslDefinition, NodeRule, EdgeRule } from '../dsl/types';
import { tokenizeLines, buildIndentTree, IndentNode } from '../dsl/indent';
import { compilePattern, matchPattern } from '../dsl/pattern';

/**
 * Parse a metamodel+DSL definition text into a Metamodel and DslDefinition.
 * Uses the hardcoded meta-DSL syntax.
 */
export function loadDefinition(text: string): { metamodel: Metamodel; dsl: DslDefinition } {
  const lines = tokenizeLines(text, 2);
  const tree = buildIndentTree(lines);

  let metamodel: Metamodel | null = null;
  let dsl: DslDefinition | null = null;

  for (const root of tree) {
    const content = root.line.content;

    // Match metamodel block
    const mmMatch = /^metamodel\s+(\S+)$/.exec(content);
    if (mmMatch) {
      metamodel = parseMetamodelBlock(mmMatch[1], root.children);
      continue;
    }

    // Match dsl block
    const dslMatch = /^dsl\s+(\S+)$/.exec(content);
    if (dslMatch) {
      if (!metamodel) throw new Error('DSL definition must come after metamodel definition');
      dsl = parseDslBlock(dslMatch[1], root.children, metamodel);
      continue;
    }
  }

  if (!metamodel) throw new Error('No metamodel definition found');
  if (!dsl) throw new Error('No DSL definition found');

  return { metamodel, dsl };
}

function parseMetamodelBlock(name: string, children: IndentNode[]): Metamodel {
  const mm = new Metamodel(name);

  for (const child of children) {
    const content = child.line.content;

    // enum
    const enumMatch = /^enum\s+(\S+)$/.exec(content);
    if (enumMatch) {
      const literals = child.children.map(c => c.line.content.trim());
      mm.addEnumType({ name: enumMatch[1], literals });
      continue;
    }

    // node
    const nodeMatch = /^node\s+(\S+)$/.exec(content);
    if (nodeMatch) {
      const properties = [];
      for (const propChild of child.children) {
        const propMatch = /^property\s+(\S+):\s+(\S+)(?:\s+=\s+(.+))?$/.exec(propChild.line.content);
        if (propMatch) {
          properties.push({
            name: propMatch[1],
            type: parsePropertyType(propMatch[2], mm),
            optional: propMatch[3] !== undefined,
            defaultValue: propMatch[3] !== undefined ? parseDefaultValue(propMatch[3], propMatch[2]) : undefined,
          });
        }
      }
      mm.addNodeType({ name: nodeMatch[1], properties });
      continue;
    }

    // edge
    const edgeMatch = /^edge\s+(\S+):\s+(\S+)\s+->\s+(\S+)\s+\[([^\]]+)\]$/.exec(content);
    if (edgeMatch) {
      const cardinality = edgeMatch[4] as import('../metamodel/types').Cardinality;
      mm.addEdgeType({
        name: edgeMatch[1],
        source: edgeMatch[2],
        target: edgeMatch[3],
        sourceCardinality: cardinality,
        targetCardinality: '0..*',
      });
      continue;
    }
  }

  return mm;
}

function parseDslBlock(name: string, children: IndentNode[], metamodel: Metamodel): DslDefinition {
  const dsl: DslDefinition = {
    name,
    indent: 2,
    nodeRules: new Map(),
    edgeRules: new Map(),
    propertyRules: new Map(),
  };

  for (const child of children) {
    const content = child.line.content;

    // indent
    const indentMatch = /^indent\s+(\d+)$/.exec(content);
    if (indentMatch) {
      dsl.indent = parseInt(indentMatch[1], 10);
      continue;
    }

    // node rule: node TypeName "pattern"
    const nodeRuleMatch = /^node\s+(\S+)\s+"([^"]+)"$/.exec(content);
    if (nodeRuleMatch) {
      const nodeType = nodeRuleMatch[1];
      const pattern = nodeRuleMatch[2];
      const childOrder: string[] = [];

      // Parse child edge rules
      for (const ruleChild of child.children) {
        const edgeRuleMatch = /^(inline|nested|standalone)\s+edge\s+(\S+)(?:\s+"([^"]*)")?$/.exec(ruleChild.line.content);
        if (edgeRuleMatch) {
          const mode = edgeRuleMatch[1] as 'inline' | 'nested' | 'standalone';
          const edgeType = edgeRuleMatch[2];
          const edgePattern = edgeRuleMatch[3] ?? '';
          dsl.edgeRules.set(edgeType, { edgeType, pattern: edgePattern, mode });
          childOrder.push(edgeType);

          // Check for nested node rules under the edge rule
          for (const nestedChild of ruleChild.children) {
            const nestedNodeMatch = /^node\s+(\S+)\s+"([^"]+)"$/.exec(nestedChild.line.content);
            if (nestedNodeMatch) {
              const nestedNodeType = nestedNodeMatch[1];
              const nestedPattern = nestedNodeMatch[2];
              const nestedChildOrder: string[] = [];

              for (const nestedRuleChild of nestedChild.children) {
                const nestedEdgeMatch = /^(inline|nested|standalone)\s+edge\s+(\S+)(?:\s+"([^"]*)")?$/.exec(nestedRuleChild.line.content);
                if (nestedEdgeMatch) {
                  const nestedMode = nestedEdgeMatch[1] as 'inline' | 'nested' | 'standalone';
                  const nestedEdgeType = nestedEdgeMatch[2];
                  const nestedEdgePattern = nestedEdgeMatch[3] ?? '';
                  dsl.edgeRules.set(nestedEdgeType, { edgeType: nestedEdgeType, pattern: nestedEdgePattern, mode: nestedMode });
                  nestedChildOrder.push(nestedEdgeType);
                }
              }

              dsl.nodeRules.set(nestedNodeType, {
                nodeType: nestedNodeType,
                pattern: nestedPattern,
                mode: 'nested',
                childOrder: nestedChildOrder.length > 0 ? nestedChildOrder : undefined,
              });
            }
          }
        }
      }

      dsl.nodeRules.set(nodeType, {
        nodeType,
        pattern,
        mode: 'standalone',
        childOrder: childOrder.length > 0 ? childOrder : undefined,
      });
      continue;
    }
  }

  return dsl;
}

function parsePropertyType(typeStr: string, mm: Metamodel): import('../metamodel/types').PropertyValueType {
  if (typeStr === 'string' || typeStr === 'number' || typeStr === 'boolean') {
    return { kind: 'primitive', type: typeStr };
  }
  if (mm.enumTypes.has(typeStr)) {
    return { kind: 'enum', enumType: typeStr };
  }
  // Default to string for unknown types
  return { kind: 'primitive', type: 'string' };
}

function parseDefaultValue(raw: string, typeStr: string): unknown {
  switch (typeStr) {
    case 'number': return Number(raw);
    case 'boolean': return raw === 'true';
    default: return raw;
  }
}

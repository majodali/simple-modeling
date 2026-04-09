import { Model } from './model';
import { Node, Edge } from './types';

export type ChangeKind = 'added' | 'removed' | 'modified';

export interface NodeChange {
  kind: ChangeKind;
  nodeId: string;
  nodeType: string;
  /** For 'modified': which properties changed. */
  changedProperties?: string[];
}

export interface EdgeChange {
  kind: ChangeKind;
  edgeId: string;
  edgeType: string;
  source?: string;
  target?: string;
}

export interface ModelDiff {
  nodeChanges: NodeChange[];
  edgeChanges: EdgeChange[];
  hasChanges: boolean;
}

/**
 * Compare two models and return a diff.
 * Models must share the same metamodel. Nodes are matched by id.
 */
export function diffModels(before: Model, after: Model): ModelDiff {
  const nodeChanges: NodeChange[] = [];
  const edgeChanges: EdgeChange[] = [];

  // Nodes added or modified
  for (const [id, afterNode] of after.nodes) {
    const beforeNode = before.nodes.get(id);
    if (!beforeNode) {
      nodeChanges.push({ kind: 'added', nodeId: id, nodeType: afterNode.type });
    } else {
      const changed = diffProperties(beforeNode, afterNode);
      if (changed.length > 0) {
        nodeChanges.push({ kind: 'modified', nodeId: id, nodeType: afterNode.type, changedProperties: changed });
      }
    }
  }

  // Nodes removed
  for (const [id, beforeNode] of before.nodes) {
    if (!after.nodes.has(id)) {
      nodeChanges.push({ kind: 'removed', nodeId: id, nodeType: beforeNode.type });
    }
  }

  // Edges added or modified
  for (const [id, afterEdge] of after.edges) {
    const beforeEdge = before.edges.get(id);
    if (!beforeEdge) {
      edgeChanges.push({ kind: 'added', edgeId: id, edgeType: afterEdge.type, source: afterEdge.source, target: afterEdge.target });
    } else if (beforeEdge.source !== afterEdge.source || beforeEdge.target !== afterEdge.target || beforeEdge.type !== afterEdge.type) {
      edgeChanges.push({ kind: 'modified', edgeId: id, edgeType: afterEdge.type, source: afterEdge.source, target: afterEdge.target });
    }
  }

  // Edges removed
  for (const [id, beforeEdge] of before.edges) {
    if (!after.edges.has(id)) {
      edgeChanges.push({ kind: 'removed', edgeId: id, edgeType: beforeEdge.type, source: beforeEdge.source, target: beforeEdge.target });
    }
  }

  return {
    nodeChanges,
    edgeChanges,
    hasChanges: nodeChanges.length > 0 || edgeChanges.length > 0,
  };
}

function diffProperties(before: Node, after: Node): string[] {
  const changed: string[] = [];
  const allKeys = new Set([...Object.keys(before.properties), ...Object.keys(after.properties)]);
  for (const key of allKeys) {
    const a = before.properties[key];
    const b = after.properties[key];
    if (!deepEqual(a, b)) {
      changed.push(key);
    }
  }
  return changed;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return false;
  if (typeof a !== typeof b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const aObj = a as Record<string, unknown>;
    const bObj = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(aObj), ...Object.keys(bObj)]);
    for (const key of keys) {
      if (!deepEqual(aObj[key], bObj[key])) return false;
    }
    return true;
  }
  return false;
}

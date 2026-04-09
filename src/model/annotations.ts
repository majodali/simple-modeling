import { Node, Edge } from './types';

/**
 * Well-known annotation keys.
 *
 * Annotations are metadata on nodes/edges that are invisible to metamodel
 * validation but control serialization behavior and preserve layout info.
 */

/** Ordered list of child node IDs — controls serialization order across edge types. */
export const CHILD_ORDER = '_childOrder';

/** Source line number this element was parsed from. */
export const SOURCE_LINE = '_sourceLine';

// --- Helpers ---

export function getChildOrder(node: Node): string[] | undefined {
  const order = node.annotations[CHILD_ORDER];
  if (Array.isArray(order)) return order as string[];
  return undefined;
}

export function setChildOrder(node: Node, order: string[]): void {
  node.annotations[CHILD_ORDER] = order;
}

export function getSourceLine(element: Node | Edge): number | undefined {
  const line = element.annotations[SOURCE_LINE];
  if (typeof line === 'number') return line;
  return undefined;
}

export function setSourceLine(element: Node | Edge, line: number): void {
  element.annotations[SOURCE_LINE] = line;
}

// --- Child order mutation helpers ---

/** Insert a child ID into a node's _childOrder at a given position (or append). */
export function insertInChildOrder(parent: Node, childId: string, position?: number): void {
  const order = getChildOrder(parent) ?? [];
  if (position !== undefined && position >= 0 && position <= order.length) {
    order.splice(position, 0, childId);
  } else {
    order.push(childId);
  }
  setChildOrder(parent, order);
}

/** Remove a child ID from a node's _childOrder. */
export function removeFromChildOrder(parent: Node, childId: string): void {
  const order = getChildOrder(parent);
  if (!order) return;
  const idx = order.indexOf(childId);
  if (idx >= 0) {
    order.splice(idx, 1);
  }
  if (order.length === 0) {
    delete parent.annotations[CHILD_ORDER];
  } else {
    setChildOrder(parent, order);
  }
}

/** Move a child to a new position within the same parent's _childOrder. */
export function reorderChild(parent: Node, childId: string, newPosition: number): void {
  const order = getChildOrder(parent);
  if (!order) return;
  const idx = order.indexOf(childId);
  if (idx < 0) return;
  order.splice(idx, 1);
  const clamped = Math.max(0, Math.min(newPosition, order.length));
  order.splice(clamped, 0, childId);
  setChildOrder(parent, order);
}

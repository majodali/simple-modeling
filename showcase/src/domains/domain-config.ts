import { Metamodel } from 'simple-modeling/metamodel/metamodel';
import { DslDefinition } from 'simple-modeling/dsl/types';
import { TransformerDef } from 'simple-modeling/transform/types';

export interface DomainConfig {
  id: string;
  label: string;
  metamodel: Metamodel;
  dsl: DslDefinition;
  transformer: TransformerDef;
  sampleText: string;
  /** If true, preview renders as raw HTML. If false, wraps in <pre>. */
  previewIsHtml: boolean;
  /** Optional: enable drag-to-move on the preview panel. */
  dragHandler?: DragHandler;
}

export interface DragHandler {
  /** Called once when domain is activated to set up listeners on the preview element. */
  attach(previewEl: HTMLElement, callbacks: DragCallbacks): void;
  /** Called when domain is deactivated. */
  detach(previewEl: HTMLElement): void;
}

export interface DragCallbacks {
  /** Called when a node property changes due to drag. */
  onPropertyChange(nodeId: string, property: string, value: unknown): void;
  /** Called when a child is reordered due to drag. */
  onReorder(parentId: string, childId: string, newPosition: number): void;
}

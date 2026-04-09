import { Model } from '../../src/model/model';
import { Node } from '../../src/model/types';
import { TransformerDef, TransformResult } from '../../src/transform/types';
import { getChildOrder } from '../../src/model/annotations';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderNode(node: Node, model: Model, indent: number): string {
  const pad = '  '.repeat(indent);
  const id = `data-node-id="${escapeHtml(node.id)}"`;

  switch (node.type) {
    case 'Screen': {
      const children = renderChildren(node, model, indent + 1);
      return `${pad}<div class="screen" ${id}>\n${children}${pad}</div>`;
    }

    case 'Container': {
      const layout = node.properties.layout as string;
      const gap = node.properties.gap as number;
      const dir = layout === 'row' ? 'row' : 'column';
      const style = `display:flex;flex-direction:${dir};gap:${gap}px`;
      const children = renderChildren(node, model, indent + 1);
      return `${pad}<div class="container" style="${style}" ${id}>\n${children}${pad}</div>`;
    }

    case 'Label': {
      const text = escapeHtml(node.properties.text as string);
      return `${pad}<span class="label" ${id}>${text}</span>`;
    }

    case 'Button': {
      const label = escapeHtml(node.properties.label as string);
      const action = escapeHtml(node.properties.action as string);
      // Check for navigation edge
      const navEdges = model.edgesFrom(node.id, 'navigates_to');
      const navAttr = navEdges.length > 0
        ? ` data-navigate="${escapeHtml(model.getNode(navEdges[0].target).name ?? '')}"`
        : '';
      return `${pad}<button class="button" data-action="${action}"${navAttr} ${id}>${label}</button>`;
    }

    case 'TextInput': {
      const placeholder = escapeHtml(node.properties.placeholder as string);
      return `${pad}<input class="text-input" type="text" placeholder="${placeholder}" ${id} />`;
    }

    default:
      return `${pad}<!-- unknown node type: ${node.type} -->`;
  }
}

function renderChildren(parent: Node, model: Model, indent: number): string {
  const childOrder = getChildOrder(parent);
  let childNodes: Node[];

  if (childOrder) {
    childNodes = childOrder
      .map(id => { try { return model.getNode(id); } catch { return null; } })
      .filter((n): n is Node => n !== null);
  } else {
    // Fall back to edges in insertion order
    const edges = model.edgesFrom(parent.id);
    childNodes = edges.map(e => model.getNode(e.target));
  }

  return childNodes.map(n => renderNode(n, model, indent) + '\n').join('');
}

function transformUiToHtml(model: Model): TransformResult {
  const screens: Node[] = [];
  for (const node of model.nodes.values()) {
    if (node.type === 'Screen') screens.push(node);
  }

  const parts = screens.map(s => renderNode(s, model, 0));
  const content = parts.join('\n\n') + '\n';

  return {
    content,
    format: 'html',
    metadata: {
      screenCount: screens.length,
      nodeCount: model.nodes.size,
    },
  };
}

export const uiToHtmlTransformer: TransformerDef = {
  name: 'UI to HTML',
  sourceMetamodel: 'UI',
  outputFormat: 'html',
  transform: transformUiToHtml,
};

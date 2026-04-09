import { Model } from '../../src/model/model';
import { Node } from '../../src/model/types';
import { TransformerDef, TransformResult } from '../../src/transform/types';

function escapeDot(text: string): string {
  return text.replace(/"/g, '\\"');
}

function transformStateMachineToDot(model: Model): TransformResult {
  const lines: string[] = [];

  for (const node of model.nodes.values()) {
    if (node.type !== 'StateMachine') continue;

    const smName = escapeDot(node.name ?? node.id);
    lines.push(`digraph "${smName}" {`);
    lines.push('  rankdir=LR;');
    lines.push('  node [shape=ellipse, style=filled, fillcolor="#ecf0f1", fontname="sans-serif"];');
    lines.push('  edge [fontname="sans-serif", fontsize=10];');
    lines.push('');

    // Collect states
    const stateEdges = model.edgesFrom(node.id, 'sm_states');
    for (const edge of stateEdges) {
      const state = model.getNode(edge.target);
      const name = escapeDot(state.name ?? state.id);
      const kind = state.properties.kind as string | undefined;

      let attrs = '';
      if (kind === 'initial') {
        attrs = ' [shape=doublecircle, fillcolor="#3498db", fontcolor="white"]';
      } else if (kind === 'final') {
        attrs = ' [shape=doublecircle, fillcolor="#e74c3c", fontcolor="white"]';
      }
      lines.push(`  "${name}"${attrs};`);
    }
    lines.push('');

    // Collect transitions
    const transEdges = model.edgesFrom(node.id, 'sm_transitions');
    for (const edge of transEdges) {
      const transition = model.getNode(edge.target);
      const trigger = escapeDot(transition.properties.trigger as string);

      const fromEdges = model.edgesFrom(transition.id, 'transition_from');
      const toEdges = model.edgesFrom(transition.id, 'transition_to');

      if (fromEdges.length > 0 && toEdges.length > 0) {
        const fromState = escapeDot(model.getNode(fromEdges[0].target).name ?? '');
        const toState = escapeDot(model.getNode(toEdges[0].target).name ?? '');
        lines.push(`  "${fromState}" -> "${toState}" [label="${trigger}"];`);
      }
    }

    lines.push('}');
  }

  const content = lines.join('\n') + '\n';

  return {
    content,
    format: 'dot',
    metadata: {
      stateMachineCount: [...model.nodes.values()].filter(n => n.type === 'StateMachine').length,
    },
  };
}

export const stateMachineToDotTransformer: TransformerDef = {
  name: 'StateMachine to DOT',
  sourceMetamodel: 'StateMachine',
  outputFormat: 'dot',
  transform: transformStateMachineToDot,
};

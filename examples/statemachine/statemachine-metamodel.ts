import { Metamodel } from '../../src/metamodel/metamodel';
import { DslDefinition } from '../../src/dsl/types';

/**
 * State Machine metamodel for modeling finite state machines.
 *
 * A state machine contains states and transitions.
 * Transitions connect a source state to a target state and have a trigger
 * (event name) and optional guard condition.
 *
 * Edge mappings are used so transitions read naturally:
 *   transition t1 Red -> Green "timer_expired"
 */
export function createStateMachineMetamodel(): Metamodel {
  const mm = new Metamodel('StateMachine');

  mm.addNodeType({
    name: 'StateMachine',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addNodeType({
    name: 'State',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'kind', type: { kind: 'primitive', type: 'string' }, optional: true, defaultValue: 'normal' },
    ],
  });

  mm.addNodeType({
    name: 'Transition',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'trigger', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  // Containment edges
  mm.addEdgeType({ name: 'sm_states', source: 'StateMachine', target: 'State', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'sm_transitions', source: 'StateMachine', target: 'Transition', sourceCardinality: '0..*', targetCardinality: '1' });

  // Transition endpoints (edge mappings)
  mm.addEdgeType({ name: 'transition_from', source: 'Transition', target: 'State', sourceCardinality: '1', targetCardinality: '0..*' });
  mm.addEdgeType({ name: 'transition_to', source: 'Transition', target: 'State', sourceCardinality: '1', targetCardinality: '0..*' });

  return mm;
}

/**
 * DSL definition for the state machine metamodel.
 *
 * Example:
 *   statemachine TrafficLight
 *     state Red initial
 *     state Yellow normal
 *     state Green normal
 *     transition t1 Red -> Green "timer"
 *     transition t2 Green -> Yellow "timer"
 *     transition t3 Yellow -> Red "timer"
 */
export function createStateMachineDsl(): DslDefinition {
  return {
    name: 'StateMachine',
    indent: 2,

    nodeRules: new Map([
      ['StateMachine', {
        nodeType: 'StateMachine',
        pattern: 'statemachine {name}',
        mode: 'standalone' as const,
        childOrder: ['sm_states', 'sm_transitions'],
      }],
      ['State', {
        nodeType: 'State',
        pattern: 'state {name} {kind}',
        mode: 'nested' as const,
      }],
      ['Transition', {
        nodeType: 'Transition',
        pattern: 'transition {name} {fromState} -> {toState} {trigger:q}',
        mode: 'nested' as const,
        edgeMappings: { fromState: 'transition_from', toState: 'transition_to' },
      }],
    ]),

    edgeRules: new Map([
      ['sm_states', { edgeType: 'sm_states', pattern: '', mode: 'nested' as const }],
      ['sm_transitions', { edgeType: 'sm_transitions', pattern: '', mode: 'nested' as const }],
    ]),

    propertyRules: new Map(),
  };
}

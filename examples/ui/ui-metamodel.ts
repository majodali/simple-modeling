import { Metamodel } from '../../src/metamodel/metamodel';
import { DslDefinition } from '../../src/dsl/types';

/**
 * A UI metamodel for describing screen layouts with containers, labels, buttons, and inputs.
 *
 * Node types:
 *   Screen       — top-level screen
 *   Container    — layout container (row/column, with gap)
 *   Label        — text label
 *   Button       — clickable button with an action identifier
 *   TextInput    — text input with placeholder
 *
 * Edge types:
 *   screen_children       — Screen -> Container
 *   container_containers  — Container -> Container  (nesting)
 *   container_labels      — Container -> Label
 *   container_buttons     — Container -> Button
 *   container_inputs      — Container -> TextInput
 *   navigates_to          — Button -> Screen  (inline, navigation link)
 */
export function createUIMetamodel(): Metamodel {
  const mm = new Metamodel('UI');

  mm.addEnumType({ name: 'LayoutDir', literals: ['row', 'column'] });

  mm.addNodeType({
    name: 'Screen',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addNodeType({
    name: 'Container',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'layout', type: { kind: 'enum', enumType: 'LayoutDir' } },
      { name: 'gap', type: { kind: 'primitive', type: 'number' } },
    ],
  });

  mm.addNodeType({
    name: 'Label',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'text', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addNodeType({
    name: 'Button',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'label', type: { kind: 'primitive', type: 'string' } },
      { name: 'action', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addNodeType({
    name: 'TextInput',
    properties: [
      { name: 'name', type: { kind: 'primitive', type: 'string' } },
      { name: 'placeholder', type: { kind: 'primitive', type: 'string' } },
    ],
  });

  mm.addEdgeType({ name: 'screen_children', source: 'Screen', target: 'Container', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'container_containers', source: 'Container', target: 'Container', sourceCardinality: '0..*', targetCardinality: '0..1' });
  mm.addEdgeType({ name: 'container_labels', source: 'Container', target: 'Label', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'container_buttons', source: 'Container', target: 'Button', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'container_inputs', source: 'Container', target: 'TextInput', sourceCardinality: '0..*', targetCardinality: '1' });
  mm.addEdgeType({ name: 'navigates_to', source: 'Button', target: 'Screen', sourceCardinality: '0..1', targetCardinality: '0..*' });

  return mm;
}

/**
 * DSL definition for the UI metamodel.
 *
 * Labels, buttons, and inputs use {:q} quoted strings for multi-word text.
 *
 * Example output:
 *   screen LoginScreen
 *     container header column 8
 *       label title "Welcome Back"
 *     container form column 12
 *       label emailLabel "Email"
 *       input emailInput "Enter your email"
 *       button submitBtn "Log In" => onSubmit -> HomeScreen
 */
export function createUIDsl(): DslDefinition {
  return {
    name: 'UI',
    indent: 2,

    nodeRules: new Map([
      ['Screen', {
        nodeType: 'Screen',
        pattern: 'screen {name}',
        mode: 'standalone',
        childOrder: ['screen_children'],
      }],
      ['Container', {
        nodeType: 'Container',
        pattern: 'container {name} {layout} {gap}',
        mode: 'nested',
        childOrder: ['container_containers', 'container_labels', 'container_buttons', 'container_inputs'],
      }],
      ['Label', {
        nodeType: 'Label',
        pattern: 'label {name} {text:q}',
        mode: 'nested',
      }],
      ['Button', {
        nodeType: 'Button',
        pattern: 'button {name} {label:q} => {action}',
        mode: 'nested',
        childOrder: ['navigates_to'],
      }],
      ['TextInput', {
        nodeType: 'TextInput',
        pattern: 'input {name} {placeholder:q}',
        mode: 'nested',
      }],
    ]),

    edgeRules: new Map([
      ['screen_children', { edgeType: 'screen_children', pattern: '', mode: 'nested' }],
      ['container_containers', { edgeType: 'container_containers', pattern: '', mode: 'nested' }],
      ['container_labels', { edgeType: 'container_labels', pattern: '', mode: 'nested' }],
      ['container_buttons', { edgeType: 'container_buttons', pattern: '', mode: 'nested' }],
      ['container_inputs', { edgeType: 'container_inputs', pattern: '', mode: 'nested' }],
      ['navigates_to', { edgeType: 'navigates_to', pattern: '-> {target}', mode: 'inline' }],
    ]),

    propertyRules: new Map(),
  };
}

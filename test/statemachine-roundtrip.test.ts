import { describe, it, expect, beforeEach } from 'vitest';
import { createStateMachineMetamodel, createStateMachineDsl } from '../examples/statemachine/statemachine-metamodel';
import { Model, resetAutoId } from '../src/model/model';
import { serialize } from '../src/dsl/serializer';
import { deserialize } from '../src/dsl/deserializer';

const mm = createStateMachineMetamodel();
const dsl = createStateMachineDsl();

describe('State Machine Domain', () => {
  beforeEach(() => resetAutoId());

  describe('Deserialization', () => {
    it('should parse a state machine with states', () => {
      const text = [
        'statemachine Toggle',
        '  state On normal',
        '  state Off normal',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      expect(model.nodes.size).toBe(3);
      const sm = model.findNodeByName('Toggle')!;
      expect(sm.type).toBe('StateMachine');
      const stateEdges = model.edgesFrom(sm.id, 'sm_states');
      expect(stateEdges.length).toBe(2);
    });

    it('should parse transitions with source -> target and quoted trigger', () => {
      const text = [
        'statemachine Light',
        '  state Red initial',
        '  state Green normal',
        '  transition t1 Red -> Green "timer_expired"',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      const t = model.findNodeByName('t1')!;
      expect(t.type).toBe('Transition');
      expect(t.properties.trigger).toBe('timer_expired');

      // Check edge mappings created the transition endpoints
      const fromEdges = model.edgesFrom(t.id, 'transition_from');
      expect(fromEdges.length).toBe(1);
      expect(model.getNode(fromEdges[0].target).name).toBe('Red');

      const toEdges = model.edgesFrom(t.id, 'transition_to');
      expect(toEdges.length).toBe(1);
      expect(model.getNode(toEdges[0].target).name).toBe('Green');
    });

    it('should parse multi-word triggers in quotes', () => {
      const text = [
        'statemachine Door',
        '  state Closed normal',
        '  state Open normal',
        '  transition open Closed -> Open "push button"',
        '  transition close Open -> Closed "auto close timer"',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      const openT = model.findNodeByName('open')!;
      expect(openT.properties.trigger).toBe('push button');

      const closeT = model.findNodeByName('close')!;
      expect(closeT.properties.trigger).toBe('auto close timer');
    });
  });

  describe('Serialization', () => {
    it('should serialize a state machine', () => {
      const model = new Model(mm);
      model.addNode('StateMachine', { name: 'Toggle' }, 'Toggle');
      model.addNode('State', { name: 'On', kind: 'normal' }, 'On');
      model.addNode('State', { name: 'Off', kind: 'normal' }, 'Off');
      model.addNode('Transition', { name: 'flip1', trigger: 'switch' }, 'flip1');
      model.addNode('Transition', { name: 'flip2', trigger: 'switch' }, 'flip2');

      model.addEdge('sm_states', 'Toggle', 'On');
      model.addEdge('sm_states', 'Toggle', 'Off');
      model.addEdge('sm_transitions', 'Toggle', 'flip1');
      model.addEdge('sm_transitions', 'Toggle', 'flip2');
      model.addEdge('transition_from', 'flip1', 'On');
      model.addEdge('transition_to', 'flip1', 'Off');
      model.addEdge('transition_from', 'flip2', 'Off');
      model.addEdge('transition_to', 'flip2', 'On');

      const text = serialize(model, dsl);

      expect(text).toContain('statemachine Toggle');
      expect(text).toContain('  state On normal');
      expect(text).toContain('  state Off normal');
      expect(text).toContain('  transition flip1 On -> Off "switch"');
      expect(text).toContain('  transition flip2 Off -> On "switch"');
    });
  });

  describe('Roundtrip', () => {
    it('should roundtrip a traffic light state machine', () => {
      const text = [
        'statemachine TrafficLight',
        '  state Red initial',
        '  state Yellow normal',
        '  state Green normal',
        '  transition t1 Red -> Green "timer"',
        '  transition t2 Green -> Yellow "timer"',
        '  transition t3 Yellow -> Red "timer"',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text1).toBe(text);
      expect(text2).toBe(text);
    });

    it('should roundtrip with multi-word triggers', () => {
      const text = [
        'statemachine Elevator',
        '  state Idle initial',
        '  state MovingUp normal',
        '  state MovingDown normal',
        '  state DoorsOpen normal',
        '  transition callUp Idle -> MovingUp "floor button pressed up"',
        '  transition callDown Idle -> MovingDown "floor button pressed down"',
        '  transition arrive MovingUp -> DoorsOpen "reached target floor"',
        '  transition close DoorsOpen -> Idle "doors closed timeout"',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text1).toBe(text);
      expect(text2).toBe(text);
    });

    it('should preserve model structure through roundtrip', () => {
      const text = [
        'statemachine Turnstile',
        '  state Locked initial',
        '  state Unlocked normal',
        '  transition coin Locked -> Unlocked "coin"',
        '  transition push Unlocked -> Locked "push"',
        '',
      ].join('\n');

      const model = deserialize(text, mm, dsl);

      // Verify structure
      expect(model.nodes.size).toBe(5); // 1 SM + 2 states + 2 transitions
      const sm = model.findNodeByName('Turnstile')!;
      expect(model.edgesFrom(sm.id, 'sm_states').length).toBe(2);
      expect(model.edgesFrom(sm.id, 'sm_transitions').length).toBe(2);

      const coin = model.findNodeByName('coin')!;
      expect(coin.properties.trigger).toBe('coin');
      expect(model.edgesFrom(coin.id, 'transition_from').length).toBe(1);
      expect(model.edgesFrom(coin.id, 'transition_to').length).toBe(1);
      expect(model.getNode(model.edgesFrom(coin.id, 'transition_from')[0].target).name).toBe('Locked');
      expect(model.getNode(model.edgesFrom(coin.id, 'transition_to')[0].target).name).toBe('Unlocked');

      // Roundtrip
      const text1 = serialize(model, dsl);
      expect(text1).toBe(text);
    });

    it('should handle interleaved states and transitions with _childOrder', () => {
      const handwritten = [
        'statemachine Interleaved',
        '  state A normal',
        '  transition t1 A -> B "go"',
        '  state B normal',
        '  transition t2 B -> A "back"',
        '',
      ].join('\n');

      const model = deserialize(handwritten, mm, dsl);
      const text1 = serialize(model, dsl);

      // _childOrder annotation should preserve the interleaved order
      expect(text1).toBe(handwritten);

      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);
      expect(text2).toBe(handwritten);
    });
  });
});

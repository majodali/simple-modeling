import { describe, it, expect, beforeEach } from 'vitest';
import { createUIMetamodel, createUIDsl } from '../examples/ui/ui-metamodel';
import { Model, resetAutoId } from '../src/model/model';
import { serialize } from '../src/dsl/serializer';
import { deserialize } from '../src/dsl/deserializer';
import { getChildOrder, getSourceLine } from '../src/model/annotations';

const mm = createUIMetamodel();
const dsl = createUIDsl();

describe('Annotations: _childOrder preserves interleaved ordering', () => {
  beforeEach(() => resetAutoId());

  it('should preserve interleaved child types through roundtrip', () => {
    const handwritten = [
      'screen FormScreen',
      '  container form column 8',
      '    label emailLabel "Email"',
      '    input emailInput "Enter email"',
      '    label passwordLabel "Password"',
      '    input passwordInput "Enter password"',
      '    button submitBtn "Submit" => onSubmit',
      '',
    ].join('\n');

    const model = deserialize(handwritten, mm, dsl);
    const text1 = serialize(model, dsl);

    expect(text1).toBe(handwritten);
  });

  it('should produce stable output across multiple roundtrips', () => {
    const handwritten = [
      'screen DashScreen',
      '  container main row 4',
      '    button navBtn "Nav" => onNav',
      '    label title "Dashboard"',
      '    input searchBox "Search..."',
      '    label subtitle "Overview"',
      '',
    ].join('\n');

    const model1 = deserialize(handwritten, mm, dsl);
    const text1 = serialize(model1, dsl);
    const model2 = deserialize(text1, mm, dsl);
    const text2 = serialize(model2, dsl);
    const model3 = deserialize(text2, mm, dsl);
    const text3 = serialize(model3, dsl);

    expect(text1).toBe(handwritten);
    expect(text2).toBe(handwritten);
    expect(text3).toBe(handwritten);
  });

  it('should preserve order with nested containers interleaved with leaves', () => {
    const handwritten = [
      'screen AppScreen',
      '  container root column 0',
      '    label header "App Title"',
      '    container nav row 4',
      '      button homeBtn "Home" => goHome',
      '      button settingsBtn "Settings" => goSettings',
      '    label divider "---"',
      '    container content column 8',
      '      label body "Main Content"',
      '    button footerBtn "Help" => showHelp',
      '',
    ].join('\n');

    const model = deserialize(handwritten, mm, dsl);
    const text1 = serialize(model, dsl);

    expect(text1).toBe(handwritten);

    const model2 = deserialize(text1, mm, dsl);
    const text2 = serialize(model2, dsl);
    expect(text2).toBe(handwritten);
  });
});

describe('Annotations: _sourceLine tracks parse origin', () => {
  beforeEach(() => resetAutoId());

  it('should record source line numbers on parsed nodes', () => {
    const text = [
      'screen MyScreen',
      '  container main column 0',
      '    label msg "Hello"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);

    const screen = model.findNodeByName('MyScreen')!;
    expect(getSourceLine(screen)).toBe(1);

    const container = model.findNodeByName('main')!;
    expect(getSourceLine(container)).toBe(2);

    const label = model.findNodeByName('msg')!;
    expect(getSourceLine(label)).toBe(3);
  });

  it('should record source line numbers on parsed edges', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label l "Hi"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);

    const screen = model.findNodeByName('S')!;
    const edges = model.edgesFrom(screen.id, 'screen_children');
    expect(edges.length).toBe(1);
    expect(getSourceLine(edges[0])).toBe(2);
  });
});

describe('Annotations: fallback when no _childOrder', () => {
  beforeEach(() => resetAutoId());

  it('should still serialize correctly without annotations (edge-type grouping)', () => {
    const model = new Model(mm);
    model.addNode('Screen', { name: 'S' }, 'S');
    model.addNode('Container', { name: 'c', layout: 'column', gap: 0 }, 'c');
    model.addNode('Button', { name: 'b', label: 'Go', action: 'go' }, 'b');
    model.addNode('Label', { name: 'l', text: 'Hi' }, 'l');
    model.addNode('TextInput', { name: 'i', placeholder: 'type' }, 'i');

    model.addEdge('screen_children', 'S', 'c');
    model.addEdge('container_buttons', 'c', 'b');
    model.addEdge('container_labels', 'c', 'l');
    model.addEdge('container_inputs', 'c', 'i');

    const text = serialize(model, dsl);

    const lines = text.trim().split('\n');
    expect(lines[2]).toMatch(/label l "Hi"/);
    expect(lines[3]).toMatch(/button b "Go" => go/);
    expect(lines[4]).toMatch(/input i "type"/);
  });
});

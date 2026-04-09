import { describe, it, expect, beforeEach } from 'vitest';
import { TransformRegistry } from '../src/transform/registry';
import { Model, resetAutoId } from '../src/model/model';
import { deserialize } from '../src/dsl/deserializer';

// UI domain
import { createUIMetamodel, createUIDsl } from '../examples/ui/ui-metamodel';
import { uiToHtmlTransformer } from '../examples/ui/ui-to-html';

// Geometry domain
import { createGeometryMetamodel, createGeometryDsl } from '../examples/geometry/geometry-metamodel';
import { geometryToSvgTransformer } from '../examples/geometry/geometry-to-svg';

// StateMachine domain
import { createStateMachineMetamodel, createStateMachineDsl } from '../examples/statemachine/statemachine-metamodel';
import { stateMachineToDotTransformer } from '../examples/statemachine/statemachine-to-dot';

describe('TransformRegistry', () => {
  it('should register and look up transformers', () => {
    const registry = new TransformRegistry();
    registry.register(uiToHtmlTransformer);
    registry.register(geometryToSvgTransformer);

    expect(registry.listFormats('UI')).toEqual(['html']);
    expect(registry.listFormats('Geometry')).toEqual(['svg']);
    expect(registry.listFormats('Unknown')).toEqual([]);
  });

  it('should reject duplicate registrations', () => {
    const registry = new TransformRegistry();
    registry.register(uiToHtmlTransformer);
    expect(() => registry.register(uiToHtmlTransformer)).toThrow('already registered');
  });

  it('should throw on unknown metamodel/format', () => {
    const registry = new TransformRegistry();
    const mm = createUIMetamodel();
    const model = new Model(mm);
    expect(() => registry.transform(model, 'html')).toThrow('No transformer registered');
  });
});

describe('UI -> HTML Transformer', () => {
  const mm = createUIMetamodel();
  const dsl = createUIDsl();

  beforeEach(() => resetAutoId());

  it('should produce HTML with correct structure', () => {
    const text = [
      'screen MyScreen',
      '  container main column 8',
      '    label title "Hello World"',
      '    button btn "Click Me" => onClick',
      '    input nameField "Your name"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = uiToHtmlTransformer.transform(model);

    expect(result.format).toBe('html');
    expect(result.content).toContain('<div class="screen"');
    expect(result.content).toContain('flex-direction:column');
    expect(result.content).toContain('gap:8px');
    expect(result.content).toContain('<span class="label"');
    expect(result.content).toContain('Hello World');
    expect(result.content).toContain('<button class="button"');
    expect(result.content).toContain('Click Me');
    expect(result.content).toContain('data-action="onClick"');
    expect(result.content).toContain('<input class="text-input"');
    expect(result.content).toContain('placeholder="Your name"');
  });

  it('should render row layout containers', () => {
    const text = [
      'screen S',
      '  container nav row 4',
      '    button b1 "Home" => goHome',
      '    button b2 "About" => goAbout',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = uiToHtmlTransformer.transform(model);

    expect(result.content).toContain('flex-direction:row');
    expect(result.content).toContain('gap:4px');
  });

  it('should include navigation data attributes', () => {
    const text = [
      'screen Login',
      '  container c column 0',
      '    button go "Go" => nav -> Home',
      'screen Home',
      '  container c2 column 0',
      '    label msg "Welcome"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = uiToHtmlTransformer.transform(model);

    expect(result.content).toContain('data-navigate="Home"');
  });

  it('should escape HTML entities', () => {
    const text = [
      'screen S',
      '  container c column 0',
      '    label msg "<script>alert(1)</script>"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = uiToHtmlTransformer.transform(model);

    expect(result.content).toContain('&lt;script&gt;');
    expect(result.content).not.toContain('<script>');
  });

  it('should include metadata', () => {
    const text = [
      'screen S1',
      '  container c column 0',
      '    label l "Hi"',
      'screen S2',
      '  container c2 column 0',
      '    label l2 "Bye"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = uiToHtmlTransformer.transform(model);

    expect(result.metadata?.screenCount).toBe(2);
  });

  it('should work through the registry', () => {
    const registry = new TransformRegistry();
    registry.register(uiToHtmlTransformer);

    const text = [
      'screen S',
      '  container c column 0',
      '    label l "Test"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = registry.transform(model, 'html');
    expect(result.format).toBe('html');
    expect(result.content).toContain('Test');
  });
});

describe('Geometry -> SVG Transformer', () => {
  const mm = createGeometryMetamodel();
  const dsl = createGeometryDsl();

  beforeEach(() => resetAutoId());

  it('should render points as circles with labels', () => {
    const text = 'point P1 10 20\n';
    const model = deserialize(text, mm, dsl);
    const result = geometryToSvgTransformer.transform(model);

    expect(result.format).toBe('svg');
    expect(result.content).toContain('<svg');
    expect(result.content).toContain('cx="10"');
    expect(result.content).toContain('cy="20"');
    expect(result.content).toContain('>P1<');
  });

  it('should render lines between points', () => {
    const text = [
      'point A 0 0',
      'point B 100 50',
      'line L1 A B',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = geometryToSvgTransformer.transform(model);

    expect(result.content).toContain('<line');
    expect(result.content).toContain('x1="0"');
    expect(result.content).toContain('y1="0"');
    expect(result.content).toContain('x2="100"');
    expect(result.content).toContain('y2="50"');
  });

  it('should render circles', () => {
    const text = [
      'point C 50 50',
      'circle Ring C 25',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = geometryToSvgTransformer.transform(model);

    // Circle element (not the point marker)
    expect(result.content).toContain('r="25"');
    expect(result.content).toContain('fill="none"');
  });

  it('should render polygons', () => {
    const text = [
      'point A 0 0',
      'point B 100 0',
      'point C 50 87',
      'polygon Tri A B C',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = geometryToSvgTransformer.transform(model);

    expect(result.content).toContain('<polygon');
    expect(result.content).toContain('0,0');
    expect(result.content).toContain('100,0');
    expect(result.content).toContain('50,87');
  });

  it('should render rectangles', () => {
    const text = [
      'point O 10 10',
      'rect R1 O 200 100',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = geometryToSvgTransformer.transform(model);

    expect(result.content).toContain('<rect');
    expect(result.content).toContain('x="10"');
    expect(result.content).toContain('y="10"');
    expect(result.content).toContain('width="200"');
    expect(result.content).toContain('height="100"');
  });

  it('should compute a reasonable viewBox', () => {
    const text = [
      'point A -10 -20',
      'point B 100 80',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = geometryToSvgTransformer.transform(model);

    expect(result.content).toContain('viewBox="-30 -40 150 140"');
  });

  it('should include data-node-id attributes', () => {
    const text = 'point P 5 5\n';
    const model = deserialize(text, mm, dsl);
    const result = geometryToSvgTransformer.transform(model);

    expect(result.content).toContain('data-node-id=');
  });

  it('should render a complex scene', () => {
    const text = [
      'point O 0 0',
      'point A 100 0',
      'point B 100 100',
      'point C 0 100',
      'line Diag O B',
      'circle Ring O 50',
      'polygon Quad O A B C',
      'rect Box O 100 100',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = geometryToSvgTransformer.transform(model);

    expect(result.format).toBe('svg');
    expect(result.content).toContain('<line');
    expect(result.content).toContain('<circle');
    expect(result.content).toContain('<polygon');
    expect(result.content).toContain('<rect');
    expect(result.metadata?.elementCount).toBeGreaterThanOrEqual(8); // 4 points (circle+text) + line + circle + polygon + rect
  });
});

describe('StateMachine -> DOT Transformer', () => {
  const mm = createStateMachineMetamodel();
  const dsl = createStateMachineDsl();

  beforeEach(() => resetAutoId());

  it('should produce a digraph with states and transitions', () => {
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
    const result = stateMachineToDotTransformer.transform(model);

    expect(result.format).toBe('dot');
    expect(result.content).toContain('digraph "TrafficLight"');
    expect(result.content).toContain('"Red"');
    expect(result.content).toContain('"Yellow"');
    expect(result.content).toContain('"Green"');
    expect(result.content).toContain('"Red" -> "Green" [label="timer"]');
    expect(result.content).toContain('"Green" -> "Yellow" [label="timer"]');
    expect(result.content).toContain('"Yellow" -> "Red" [label="timer"]');
  });

  it('should style initial states differently', () => {
    const text = [
      'statemachine SM',
      '  state Start initial',
      '  state End normal',
      '  transition go Start -> End "begin"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = stateMachineToDotTransformer.transform(model);

    expect(result.content).toContain('"Start" [shape=doublecircle');
  });

  it('should handle multi-word triggers', () => {
    const text = [
      'statemachine Door',
      '  state Open normal',
      '  state Closed normal',
      '  transition close Open -> Closed "auto close timer expired"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = stateMachineToDotTransformer.transform(model);

    expect(result.content).toContain('[label="auto close timer expired"]');
  });

  it('should include metadata', () => {
    const text = [
      'statemachine SM',
      '  state A normal',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = stateMachineToDotTransformer.transform(model);

    expect(result.metadata?.stateMachineCount).toBe(1);
  });

  it('should work through the registry', () => {
    const registry = new TransformRegistry();
    registry.register(stateMachineToDotTransformer);

    const text = [
      'statemachine SM',
      '  state A normal',
      '  state B normal',
      '  transition t1 A -> B "go"',
      '',
    ].join('\n');

    const model = deserialize(text, mm, dsl);
    const result = registry.transform(model, 'dot');
    expect(result.format).toBe('dot');
    expect(result.content).toContain('"A" -> "B"');
  });
});

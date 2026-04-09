import { describe, it, expect, beforeEach } from 'vitest';
import { createUIMetamodel, createUIDsl } from '../examples/ui/ui-metamodel';
import { Model, resetAutoId } from '../src/model/model';
import { serialize } from '../src/dsl/serializer';
import { deserialize } from '../src/dsl/deserializer';

function createLoginScreen(mm: ReturnType<typeof createUIMetamodel>): Model {
  const model = new Model(mm);

  // Screens
  model.addNode('Screen', { name: 'LoginScreen' }, 'LoginScreen');
  model.addNode('Screen', { name: 'HomeScreen' }, 'HomeScreen');

  // Login screen layout
  model.addNode('Container', { name: 'header', layout: 'column', gap: 8 }, 'header');
  model.addNode('Label', { name: 'title', text: 'Welcome Back' }, 'title');

  model.addNode('Container', { name: 'form', layout: 'column', gap: 12 }, 'form');
  model.addNode('Label', { name: 'emailLabel', text: 'Email' }, 'emailLabel');
  model.addNode('TextInput', { name: 'emailInput', placeholder: 'Enter your email' }, 'emailInput');
  model.addNode('Label', { name: 'passwordLabel', text: 'Password' }, 'passwordLabel');
  model.addNode('TextInput', { name: 'passwordInput', placeholder: 'Enter your password' }, 'passwordInput');
  model.addNode('Button', { name: 'submitBtn', label: 'Log In', action: 'onSubmit' }, 'submitBtn');

  // Home screen layout
  model.addNode('Container', { name: 'main', layout: 'column', gap: 16 }, 'main');
  model.addNode('Label', { name: 'greeting', text: 'Hello, User!' }, 'greeting');
  model.addNode('Button', { name: 'logoutBtn', label: 'Log Out', action: 'onLogout' }, 'logoutBtn');

  // Wire up screen -> container edges
  model.addEdge('screen_children', 'LoginScreen', 'header');
  model.addEdge('screen_children', 'LoginScreen', 'form');
  model.addEdge('screen_children', 'HomeScreen', 'main');

  // Wire up container -> child edges
  model.addEdge('container_labels', 'header', 'title');

  model.addEdge('container_labels', 'form', 'emailLabel');
  model.addEdge('container_inputs', 'form', 'emailInput');
  model.addEdge('container_labels', 'form', 'passwordLabel');
  model.addEdge('container_inputs', 'form', 'passwordInput');
  model.addEdge('container_buttons', 'form', 'submitBtn');

  model.addEdge('container_labels', 'main', 'greeting');
  model.addEdge('container_buttons', 'main', 'logoutBtn');

  // Navigation edges
  model.addEdge('navigates_to', 'submitBtn', 'HomeScreen');
  model.addEdge('navigates_to', 'logoutBtn', 'LoginScreen');

  return model;
}

function createSimpleScreen(mm: ReturnType<typeof createUIMetamodel>): Model {
  const model = new Model(mm);

  model.addNode('Screen', { name: 'WelcomeScreen' }, 'WelcomeScreen');
  model.addNode('Container', { name: 'root', layout: 'column', gap: 0 }, 'root');
  model.addNode('Label', { name: 'msg', text: 'Hello' }, 'msg');

  model.addEdge('screen_children', 'WelcomeScreen', 'root');
  model.addEdge('container_labels', 'root', 'msg');

  return model;
}

function createNestedContainerScreen(mm: ReturnType<typeof createUIMetamodel>): Model {
  const model = new Model(mm);

  model.addNode('Screen', { name: 'DashboardScreen' }, 'DashboardScreen');

  model.addNode('Container', { name: 'outer', layout: 'column', gap: 8 }, 'outer');
  model.addNode('Container', { name: 'sidebar', layout: 'column', gap: 4 }, 'sidebar');
  model.addNode('Container', { name: 'content', layout: 'row', gap: 12 }, 'content');
  model.addNode('Label', { name: 'sidebarTitle', text: 'Navigation' }, 'sidebarTitle');
  model.addNode('Label', { name: 'contentTitle', text: 'Dashboard' }, 'contentTitle');
  model.addNode('Button', { name: 'menuBtn', label: 'Menu', action: 'toggleMenu' }, 'menuBtn');

  model.addEdge('screen_children', 'DashboardScreen', 'outer');
  model.addEdge('container_containers', 'outer', 'sidebar');
  model.addEdge('container_containers', 'outer', 'content');
  model.addEdge('container_labels', 'sidebar', 'sidebarTitle');
  model.addEdge('container_buttons', 'sidebar', 'menuBtn');
  model.addEdge('container_labels', 'content', 'contentTitle');

  return model;
}

describe('UI Metamodel Roundtrip', () => {
  const mm = createUIMetamodel();
  const dsl = createUIDsl();

  beforeEach(() => resetAutoId());

  describe('Serialization', () => {
    it('should serialize a simple screen with quoted text', () => {
      const model = createSimpleScreen(mm);
      const text = serialize(model, dsl);

      expect(text).toContain('screen WelcomeScreen');
      expect(text).toContain('  container root column 0');
      expect(text).toContain('    label msg "Hello"');
    });

    it('should serialize nested containers', () => {
      const model = createNestedContainerScreen(mm);
      const text = serialize(model, dsl);

      expect(text).toContain('screen DashboardScreen');
      expect(text).toContain('  container outer column 8');
      expect(text).toContain('    container sidebar column 4');
      expect(text).toContain('    container content row 12');
      expect(text).toContain('      label sidebarTitle "Navigation"');
      expect(text).toContain('      label contentTitle "Dashboard"');
    });

    it('should serialize multi-word text in quotes', () => {
      const model = createLoginScreen(mm);
      const text = serialize(model, dsl);

      expect(text).toContain('label title "Welcome Back"');
      expect(text).toContain('input emailInput "Enter your email"');
      expect(text).toContain('button submitBtn "Log In" => onSubmit');
      expect(text).toContain('label greeting "Hello, User!"');
    });

    it('should serialize inline navigation edges', () => {
      const model = createLoginScreen(mm);
      const text = serialize(model, dsl);

      expect(text).toContain('button submitBtn "Log In" => onSubmit -> HomeScreen');
      expect(text).toContain('button logoutBtn "Log Out" => onLogout -> LoginScreen');
    });

    it('should serialize the full login example', () => {
      const model = createLoginScreen(mm);
      const text = serialize(model, dsl);

      expect(text).toContain('screen LoginScreen');
      expect(text).toContain('screen HomeScreen');
      expect(text).toContain('  container header column 8');
      expect(text).toContain('  container form column 12');
      expect(text).toContain('    label title "Welcome Back"');
      expect(text).toContain('    label emailLabel "Email"');
      expect(text).toContain('    input emailInput "Enter your email"');
    });
  });

  describe('Text Roundtrip (serialize -> deserialize -> re-serialize)', () => {
    it('should roundtrip a simple screen', () => {
      const model = createSimpleScreen(mm);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text2).toBe(text1);
    });

    it('should roundtrip nested containers', () => {
      const model = createNestedContainerScreen(mm);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text2).toBe(text1);
    });

    it('should roundtrip the full login example with multi-word text', () => {
      const model = createLoginScreen(mm);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text2).toBe(text1);
    });

    it('should roundtrip from hand-written DSL text with quoted strings', () => {
      const handwritten = [
        'screen TestScreen',
        '  container main column 4',
        '    label heading "Page Title"',
        '    button okBtn "OK" => doOK',
        '    input nameField "Enter name"',
        '',
      ].join('\n');

      const model = deserialize(handwritten, mm, dsl);
      const text1 = serialize(model, dsl);
      const model2 = deserialize(text1, mm, dsl);
      const text2 = serialize(model2, dsl);

      expect(text2).toBe(text1);
    });
  });

  describe('Model Integrity after roundtrip', () => {
    it('should preserve node count and types', () => {
      const model = createLoginScreen(mm);
      const text = serialize(model, dsl);
      const model2 = deserialize(text, mm, dsl);

      expect(model2.nodes.size).toBe(model.nodes.size);

      const typeCounts = (m: Model) => {
        const counts: Record<string, number> = {};
        for (const n of m.nodes.values()) {
          counts[n.type] = (counts[n.type] ?? 0) + 1;
        }
        return counts;
      };

      expect(typeCounts(model2)).toEqual(typeCounts(model));
    });

    it('should preserve edge count and types', () => {
      const model = createLoginScreen(mm);
      const text = serialize(model, dsl);
      const model2 = deserialize(text, mm, dsl);

      const edgeTypeCounts = (m: Model) => {
        const counts: Record<string, number> = {};
        for (const e of m.edges.values()) {
          counts[e.type] = (counts[e.type] ?? 0) + 1;
        }
        return counts;
      };

      expect(edgeTypeCounts(model2)).toEqual(edgeTypeCounts(model));
    });

    it('should preserve multi-word property values', () => {
      const model = createLoginScreen(mm);
      const text = serialize(model, dsl);
      const model2 = deserialize(text, mm, dsl);

      const title = model2.findNodeByName('title');
      expect(title).toBeDefined();
      expect(title!.properties.text).toBe('Welcome Back');

      const greeting = model2.findNodeByName('greeting');
      expect(greeting).toBeDefined();
      expect(greeting!.properties.text).toBe('Hello, User!');

      const emailInput = model2.findNodeByName('emailInput');
      expect(emailInput).toBeDefined();
      expect(emailInput!.properties.placeholder).toBe('Enter your email');

      const submitBtn = model2.findNodeByName('submitBtn');
      expect(submitBtn).toBeDefined();
      expect(submitBtn!.properties.label).toBe('Log In');
      expect(submitBtn!.properties.action).toBe('onSubmit');
    });

    it('should preserve navigation edges', () => {
      const model = createLoginScreen(mm);
      const text = serialize(model, dsl);
      const model2 = deserialize(text, mm, dsl);

      const submitBtn = model2.findNodeByName('submitBtn');
      expect(submitBtn).toBeDefined();
      const navEdges = model2.edgesFrom(submitBtn!.id, 'navigates_to');
      expect(navEdges.length).toBe(1);
      const target = model2.getNode(navEdges[0].target);
      expect(target.name).toBe('HomeScreen');
    });
  });
});

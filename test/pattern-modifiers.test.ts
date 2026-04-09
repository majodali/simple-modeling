import { describe, it, expect } from 'vitest';
import { compilePattern, matchPattern, expandPattern, stripDelimiters } from '../src/dsl/pattern';

describe('Pattern Modifiers', () => {
  describe('backward compatibility (no modifier)', () => {
    it('should match single words as before', () => {
      const compiled = compilePattern('class {name}');
      expect(compiled.modifiers['name']).toBeUndefined();
      const result = matchPattern(compiled, 'class Person');
      expect(result).toEqual({ name: 'Person' });
    });

    it('should expand without delimiters', () => {
      const compiled = compilePattern('class {name}');
      const text = expandPattern('class {name}', { name: 'Person' }, compiled.modifiers);
      expect(text).toBe('class Person');
    });
  });

  describe(':q (quoted string)', () => {
    it('should match double-quoted strings', () => {
      const compiled = compilePattern('label {name} {text:q}');
      const result = matchPattern(compiled, 'label title "Welcome Back"');
      expect(result).toEqual({ name: 'title', text: 'Welcome Back' });
    });

    it('should match single-quoted strings', () => {
      const compiled = compilePattern('label {name} {text:q}');
      const result = matchPattern(compiled, "label title 'Welcome Back'");
      expect(result).toEqual({ name: 'title', text: 'Welcome Back' });
    });

    it('should match empty quoted strings', () => {
      const compiled = compilePattern('label {name} {text:q}');
      const result = matchPattern(compiled, 'label title ""');
      expect(result).toEqual({ name: 'title', text: '' });
    });

    it('should expand by adding quotes', () => {
      const compiled = compilePattern('label {name} {text:q}');
      const text = expandPattern('label {name} {text:q}', { name: 'title', text: 'Welcome Back' }, compiled.modifiers);
      expect(text).toBe('label title "Welcome Back"');
    });

    it('should roundtrip quoted values', () => {
      const compiled = compilePattern('label {name} {text:q}');
      const values = matchPattern(compiled, 'label title "Hello World"')!;
      const text = expandPattern('label {name} {text:q}', values, compiled.modifiers);
      expect(text).toBe('label title "Hello World"');
    });
  });

  describe(':* (rest-of-line)', () => {
    it('should match everything to end of line', () => {
      const compiled = compilePattern('constraint {name} {expr:*}');
      const result = matchPattern(compiled, 'constraint eq1 x^2 + y^2 = r^2');
      expect(result).toEqual({ name: 'eq1', expr: 'x^2 + y^2 = r^2' });
    });

    it('should expand without delimiters', () => {
      const compiled = compilePattern('constraint {name} {expr:*}');
      const text = expandPattern('constraint {name} {expr:*}', { name: 'eq1', expr: 'x^2 + y^2 = r^2' }, compiled.modifiers);
      expect(text).toBe('constraint eq1 x^2 + y^2 = r^2');
    });

    it('should roundtrip expressions', () => {
      const compiled = compilePattern('constraint {name} {expr:*}');
      const values = matchPattern(compiled, 'constraint eq1 a + b = c')!;
      const text = expandPattern('constraint {name} {expr:*}', values, compiled.modifiers);
      expect(text).toBe('constraint eq1 a + b = c');
    });

    it('should reject :* not at end', () => {
      expect(() => compilePattern('bad {middle:*} {after}')).toThrow('must be the last placeholder');
    });
  });

  describe(':(...) (parenthesized tuple)', () => {
    it('should match parenthesized groups', () => {
      const compiled = compilePattern('point {name} {coords:(...)}');
      const result = matchPattern(compiled, 'point P1 (3.5, 2.1)');
      expect(result).toEqual({ name: 'P1', coords: '3.5, 2.1' });
    });

    it('should expand by adding parens', () => {
      const compiled = compilePattern('point {name} {coords:(...)}');
      const text = expandPattern('point {name} {coords:(...)}', { name: 'P1', coords: '3.5, 2.1' }, compiled.modifiers);
      expect(text).toBe('point P1 (3.5, 2.1)');
    });

    it('should roundtrip coordinates', () => {
      const compiled = compilePattern('point {name} {coords:(...)}');
      const values = matchPattern(compiled, 'point P1 (3.5, 2.1, 0.0)')!;
      const text = expandPattern('point {name} {coords:(...)}', values, compiled.modifiers);
      expect(text).toBe('point P1 (3.5, 2.1, 0.0)');
    });
  });

  describe(':[...] (bracketed list)', () => {
    it('should match bracketed groups', () => {
      const compiled = compilePattern('list {name} {items:[...]}');
      const result = matchPattern(compiled, 'list myList [a, b, c]');
      expect(result).toEqual({ name: 'myList', items: 'a, b, c' });
    });

    it('should expand by adding brackets', () => {
      const compiled = compilePattern('list {name} {items:[...]}');
      const text = expandPattern('list {name} {items:[...]}', { name: 'myList', items: 'a, b, c' }, compiled.modifiers);
      expect(text).toBe('list myList [a, b, c]');
    });

    it('should roundtrip bracketed values', () => {
      const compiled = compilePattern('list {name} {items:[...]}');
      const values = matchPattern(compiled, 'list myList [x, y, z]')!;
      const text = expandPattern('list {name} {items:[...]}', values, compiled.modifiers);
      expect(text).toBe('list myList [x, y, z]');
    });
  });

  describe('mixed modifiers in one pattern', () => {
    it('should handle multiple modifier types', () => {
      const compiled = compilePattern('widget {name} {label:q} at {coords:(...)}');
      const result = matchPattern(compiled, 'widget btn1 "Click Me" at (100, 200)');
      expect(result).toEqual({ name: 'btn1', label: 'Click Me', coords: '100, 200' });
    });

    it('should roundtrip mixed patterns', () => {
      const compiled = compilePattern('widget {name} {label:q} at {coords:(...)}');
      const values = matchPattern(compiled, 'widget btn1 "Click Me" at (100, 200)')!;
      const text = expandPattern('widget {name} {label:q} at {coords:(...)}', values, compiled.modifiers);
      expect(text).toBe('widget btn1 "Click Me" at (100, 200)');
    });
  });

  describe('stripDelimiters', () => {
    it('should strip double quotes for :q', () => {
      expect(stripDelimiters('"hello"', 'q')).toBe('hello');
    });

    it('should strip single quotes for :q', () => {
      expect(stripDelimiters("'hello'", 'q')).toBe('hello');
    });

    it('should strip parens for :(...)', () => {
      expect(stripDelimiters('(1, 2)', '(...)')).toBe('1, 2');
    });

    it('should strip brackets for :[...]', () => {
      expect(stripDelimiters('[a, b]', '[...]')).toBe('a, b');
    });

    it('should pass through for :* and undefined', () => {
      expect(stripDelimiters('hello world', '*')).toBe('hello world');
      expect(stripDelimiters('hello', undefined)).toBe('hello');
    });
  });
});

import { describe, it, expect } from 'vitest';
import { compilePattern, expandPattern, matchPattern } from '../src/dsl/pattern';
import { tokenizeLines, buildIndentTree } from '../src/dsl/indent';

describe('Pattern', () => {
  it('should compile and match a simple pattern', () => {
    const compiled = compilePattern('class {name}');
    const result = matchPattern(compiled, 'class Person');
    expect(result).toEqual({ name: 'Person' });
  });

  it('should compile and match a multi-placeholder pattern', () => {
    const compiled = compilePattern('{name}: {type} {visibility}');
    const result = matchPattern(compiled, 'age: number public');
    expect(result).toEqual({ name: 'age', type: 'number', visibility: 'public' });
  });

  it('should return null for non-matching patterns', () => {
    const compiled = compilePattern('class {name}');
    const result = matchPattern(compiled, 'enum Color');
    expect(result).toBeNull();
  });

  it('should expand a pattern', () => {
    const result = expandPattern('class {name}', { name: 'Person' });
    expect(result).toBe('class Person');
  });

  it('should expand a multi-placeholder pattern', () => {
    const result = expandPattern('{name}: {type} {visibility}', { name: 'age', type: 'number', visibility: 'public' });
    expect(result).toBe('age: number public');
  });

  it('should throw on missing placeholder value', () => {
    expect(() => expandPattern('class {name}', {})).toThrow("has no value");
  });
});

describe('Indentation', () => {
  it('should tokenize lines with indent levels', () => {
    const text = 'root\n  child1\n  child2\n    grandchild';
    const lines = tokenizeLines(text, 2);
    expect(lines).toEqual([
      { lineNumber: 1, indent: 0, content: 'root' },
      { lineNumber: 2, indent: 1, content: 'child1' },
      { lineNumber: 3, indent: 1, content: 'child2' },
      { lineNumber: 4, indent: 2, content: 'grandchild' },
    ]);
  });

  it('should skip blank lines', () => {
    const text = 'root\n\n  child';
    const lines = tokenizeLines(text, 2);
    expect(lines.length).toBe(2);
  });

  it('should reject bad indentation', () => {
    expect(() => tokenizeLines('root\n   child', 2)).toThrow('not a multiple');
  });

  it('should build an indent tree', () => {
    const text = 'root\n  child1\n  child2\n    grandchild';
    const lines = tokenizeLines(text, 2);
    const tree = buildIndentTree(lines);
    expect(tree.length).toBe(1);
    expect(tree[0].children.length).toBe(2);
    expect(tree[0].children[1].children.length).toBe(1);
    expect(tree[0].children[1].children[0].line.content).toBe('grandchild');
  });
});

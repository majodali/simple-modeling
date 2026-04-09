export interface CompiledPattern {
  original: string;
  placeholders: string[];
  modifiers: Record<string, string | undefined>;
  regex: RegExp;
}

/**
 * Placeholder modifier types:
 *   {name}          — single word (\S+), default
 *   {text:q}        — quoted string ("..." or '...'), strips/adds quotes
 *   {expr:*}        — rest-of-line (.+), must be last placeholder
 *   {coords:(...)}  — parenthesized group, strips/adds parens
 *   {items:[...]}   — bracketed group, strips/adds brackets
 */
const PLACEHOLDER_REGEX = /\{(\w+)(?::([^}]+))?\}/g;

function modifierToRegex(modifier: string | undefined, isLast: boolean): string {
  if (!modifier) return '\\S+';

  switch (modifier) {
    case 'q':
      return '"[^"]*"|\'[^\']*\'';
    case '*':
      return '.+';
    case '(...)':
      return '\\([^)]*\\)';
    case '[...]':
      return '\\[[^\\]]*\\]';
    default:
      throw new Error(`Unknown placeholder modifier ':${modifier}'`);
  }
}

export function compilePattern(pattern: string): CompiledPattern {
  const placeholders: string[] = [];
  const modifiers: Record<string, string | undefined> = {};
  let regexStr = '^';
  let lastIndex = 0;
  let starSeen = false;

  PLACEHOLDER_REGEX.lastIndex = 0;
  let match;

  while ((match = PLACEHOLDER_REGEX.exec(pattern)) !== null) {
    const before = pattern.slice(lastIndex, match.index);
    if (before) {
      regexStr += escapeRegex(before).replace(/ +/g, '\\s+');
    }

    const name = match[1];
    const modifier = match[2] || undefined;

    if (starSeen) {
      throw new Error(`Placeholder ':*' must be the last placeholder in pattern "${pattern}"`);
    }
    if (modifier === '*') {
      starSeen = true;
    }

    placeholders.push(name);
    modifiers[name] = modifier;

    const isLast = PLACEHOLDER_REGEX.lastIndex >= pattern.length ||
      pattern.slice(PLACEHOLDER_REGEX.lastIndex).match(/^\s*$/) !== null;

    regexStr += `(?<${name}>${modifierToRegex(modifier, isLast)})`;
    lastIndex = match.index + match[0].length;
  }

  const after = pattern.slice(lastIndex);
  if (after) {
    regexStr += escapeRegex(after).replace(/ +/g, '\\s+');
  }
  regexStr += '$';

  return {
    original: pattern,
    placeholders,
    modifiers,
    regex: new RegExp(regexStr),
  };
}

/**
 * Expand a pattern with values, applying modifier-appropriate delimiters.
 */
export function expandPattern(
  pattern: string,
  values: Record<string, string>,
  modifiers?: Record<string, string | undefined>,
): string {
  PLACEHOLDER_REGEX.lastIndex = 0;
  return pattern.replace(PLACEHOLDER_REGEX, (_, name, modifier) => {
    if (!(name in values)) {
      throw new Error(`Pattern placeholder '{${name}}' has no value`);
    }
    const raw = values[name];
    const mod = modifiers?.[name] ?? modifier ?? undefined;
    return wrapValue(raw, mod);
  });
}

function wrapValue(value: string, modifier: string | undefined): string {
  if (!modifier) return value;
  switch (modifier) {
    case 'q': return `"${value}"`;
    case '*': return value;
    case '(...)': return `(${value})`;
    case '[...]': return `[${value}]`;
    default: return value;
  }
}

/**
 * Strip modifier delimiters from a matched value.
 */
export function stripDelimiters(value: string, modifier: string | undefined): string {
  if (!modifier) return value;
  switch (modifier) {
    case 'q':
      // Strip surrounding quotes
      if ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))) {
        return value.slice(1, -1);
      }
      return value;
    case '*':
      return value;
    case '(...)':
      if (value.startsWith('(') && value.endsWith(')')) {
        return value.slice(1, -1);
      }
      return value;
    case '[...]':
      if (value.startsWith('[') && value.endsWith(']')) {
        return value.slice(1, -1);
      }
      return value;
    default:
      return value;
  }
}

export function matchPattern(compiled: CompiledPattern, text: string): Record<string, string> | null {
  const m = compiled.regex.exec(text);
  if (!m || !m.groups) return null;

  const result: Record<string, string> = {};
  for (const name of compiled.placeholders) {
    const raw = m.groups[name];
    result[name] = stripDelimiters(raw, compiled.modifiers[name]);
  }
  return result;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

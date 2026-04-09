export interface IndentLine {
  lineNumber: number;
  indent: number;
  content: string;
}

export interface IndentNode {
  line: IndentLine;
  children: IndentNode[];
  parent?: IndentNode;
}

export function tokenizeLines(text: string, indentSize: number): IndentLine[] {
  const lines: IndentLine[] = [];
  const rawLines = text.split('\n');

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    if (raw.trim() === '') continue;

    const stripped = raw.replace(/\t/g, ' '.repeat(indentSize));
    const leadingSpaces = stripped.length - stripped.trimStart().length;

    if (leadingSpaces % indentSize !== 0) {
      throw new Error(`Line ${i + 1}: indentation (${leadingSpaces} spaces) is not a multiple of indent size (${indentSize})`);
    }

    lines.push({
      lineNumber: i + 1,
      indent: leadingSpaces / indentSize,
      content: stripped.trim(),
    });
  }

  return lines;
}

export function buildIndentTree(lines: IndentLine[]): IndentNode[] {
  const roots: IndentNode[] = [];
  const stack: IndentNode[] = [];

  for (const line of lines) {
    const node: IndentNode = { line, children: [] };

    while (stack.length > 0 && stack[stack.length - 1].line.indent >= line.indent) {
      stack.pop();
    }

    if (stack.length === 0) {
      roots.push(node);
    } else {
      const parent = stack[stack.length - 1];
      node.parent = parent;
      parent.children.push(node);
    }

    stack.push(node);
  }

  return roots;
}

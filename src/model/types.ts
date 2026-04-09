export interface Node {
  id: string;
  name?: string;
  type: string;
  properties: Record<string, unknown>;
  annotations: Record<string, unknown>;
}

export interface Edge {
  id: string;
  type: string;
  source: string;
  target: string;
  annotations: Record<string, unknown>;
}

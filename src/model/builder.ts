import { Metamodel } from '../metamodel/metamodel';
import { Model } from './model';
import { Node, Edge } from './types';

export class ModelBuilder {
  private model: Model;

  constructor(metamodel: Metamodel) {
    this.model = new Model(metamodel);
  }

  node(type: string, properties: Record<string, unknown> = {}, name?: string): Node {
    return this.model.addNode(type, properties, name);
  }

  edge(type: string, sourceId: string, targetId: string): Edge {
    return this.model.addEdge(type, sourceId, targetId);
  }

  build(): Model {
    return this.model;
  }

  buildAndValidate(): Model {
    const errors = this.model.validate();
    if (errors.length > 0) {
      throw new Error(`Model validation failed:\n  ${errors.join('\n  ')}`);
    }
    return this.model;
  }
}

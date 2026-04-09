import { Model } from '../model/model';
import { TransformerDef, TransformResult } from './types';

export class TransformRegistry {
  private transformers = new Map<string, TransformerDef>();

  private key(metamodel: string, format: string): string {
    return `${metamodel}:${format}`;
  }

  register(def: TransformerDef): void {
    const k = this.key(def.sourceMetamodel, def.outputFormat);
    if (this.transformers.has(k)) {
      throw new Error(
        `Transformer already registered for metamodel '${def.sourceMetamodel}' format '${def.outputFormat}'`
      );
    }
    this.transformers.set(k, def);
  }

  transform(model: Model, outputFormat: string): TransformResult {
    const metamodelName = model.metamodel.name;
    const k = this.key(metamodelName, outputFormat);
    const def = this.transformers.get(k);
    if (!def) {
      throw new Error(
        `No transformer registered for metamodel '${metamodelName}' format '${outputFormat}'`
      );
    }
    return def.transform(model);
  }

  listFormats(metamodelName: string): string[] {
    const formats: string[] = [];
    for (const def of this.transformers.values()) {
      if (def.sourceMetamodel === metamodelName) {
        formats.push(def.outputFormat);
      }
    }
    return formats;
  }

  get(metamodel: string, format: string): TransformerDef | undefined {
    return this.transformers.get(this.key(metamodel, format));
  }
}

/** Shared global registry. Domains register their transformers here. */
export const globalRegistry = new TransformRegistry();

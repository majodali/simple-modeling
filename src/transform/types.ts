import { Model } from '../model/model';

export interface TransformResult {
  /** The generated output content. */
  content: string;
  /** Output format identifier (e.g., 'html', 'svg', 'dot', 'json'). */
  format: string;
  /** Optional metadata about the transformation (e.g., element count, warnings). */
  metadata?: Record<string, unknown>;
}

/** A function that transforms a model into an output representation. */
export type TransformFn = (model: Model) => TransformResult;

export interface TransformerDef {
  /** Human-readable name for this transformer. */
  name: string;
  /** The metamodel name this transformer accepts. */
  sourceMetamodel: string;
  /** The output format this transformer produces. */
  outputFormat: string;
  /** The transformation function. */
  transform: TransformFn;
}

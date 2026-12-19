/** Raised when the engine receives input it must not compute on. Never caught silently. */
export class EngineInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineInputError";
  }
}

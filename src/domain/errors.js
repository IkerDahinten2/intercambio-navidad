// Errores tipados del dominio. Los mensajes están en español y se muestran
// tal cual a la persona, así que deben ser claros y sin jerga técnica.

export class DomainError extends Error {
  /**
   * @param {string} message Mensaje para la persona.
   * @param {object} [options]
   * @param {string} [options.field] Campo que causó el error, si aplica.
   */
  constructor(message, { field } = {}) {
    super(message);
    this.name = new.target.name;
    if (field) this.field = field;
  }
}

/** Datos con forma o valor inválido. */
export class ValidationError extends DomainError {}

/** El recurso pedido no existe. */
export class NotFoundError extends DomainError {}

/** La acción no se puede hacer en el estado actual (por ejemplo, sorteo ya hecho). */
export class ConflictError extends DomainError {}

/** Falta la clave de administrador o es incorrecta. */
export class UnauthorizedError extends DomainError {}

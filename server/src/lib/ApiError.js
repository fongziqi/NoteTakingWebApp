/**
 * The only error type routes and services throw deliberately.
 * Anything else reaching the error middleware is treated as an unexpected 500.
 */
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = 'Malformed request', details) {
    return new ApiError(400, 'BAD_REQUEST', message, details);
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, 'UNAUTHORIZED', message);
  }

  static forbidden(message = 'Not permitted') {
    return new ApiError(403, 'FORBIDDEN', message);
  }

  /** Also used for resources owned by someone else — never leak existence. */
  static notFound(message = 'Not found') {
    return new ApiError(404, 'NOT_FOUND', message);
  }

  static conflict(message = 'Already exists', details) {
    return new ApiError(409, 'CONFLICT', message, details);
  }

  static validation(details, message = 'Validation failed') {
    return new ApiError(422, 'VALIDATION_FAILED', message, details);
  }
}

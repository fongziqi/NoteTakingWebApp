import { ApiError } from '../lib/ApiError.js';
import { isProduction } from '../config.js';

/** Terminal 404 for unmatched routes. */
export function notFound(req, res, next) {
  next(ApiError.notFound(`No route for ${req.method} ${req.originalUrl}`));
}

/**
 * The single place an error becomes a response.
 *
 * Express 5 forwards rejected promises from async handlers here automatically,
 * so routes need no try/catch and no asyncHandler wrapper.
 */
// `_next` is unused but required: Express identifies error middleware by arity (4).
export function errorHandler(err, req, res, _next) {
  // express.json() throws a raw SyntaxError/PayloadTooLargeError for a
  // malformed or oversized body — not an ApiError, but not an unexpected
  // server fault either. Recognized here so a bad request from the client
  // stays a 4xx instead of masquerading as a 500.
  if (err.type === 'entity.parse.failed') {
    err = ApiError.badRequest('Malformed JSON body');
  } else if (err.type === 'entity.too.large') {
    err = new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  }

  const isKnown = err instanceof ApiError;
  const status = isKnown ? err.status : 500;

  if (!isKnown) {
    console.error('Unhandled error:', err);
  }

  const error = {
    code: isKnown ? err.code : 'INTERNAL_ERROR',
    message: isKnown || !isProduction ? err.message : 'Something went wrong',
  };

  if (isKnown && err.details !== undefined) {
    error.details = err.details;
  }

  res.status(status).json({ error });
}

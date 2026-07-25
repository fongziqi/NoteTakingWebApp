import { ApiError } from '../lib/ApiError.js';

/**
 * Validates one part of the request against a zod schema, replacing it with the
 * parsed result so routes only ever see clean, typed data.
 *
 * Failures become a 422 carrying field-level `details`.
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const details = Object.fromEntries(
        result.error.issues.map((issue) => [issue.path.join('.') || source, issue.message]),
      );
      return next(ApiError.validation(details));
    }

    if (source === 'query') {
      // Express 5 exposes `req.query` as a getter that re-parses the URL on
      // every access, so assigning onto it is silently discarded and callers
      // keep seeing raw strings. Redefining the property makes the coerced
      // values stick for the rest of the request.
      Object.defineProperty(req, 'query', {
        value: result.data,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    } else {
      req[source] = result.data;
    }

    next();
  };
}

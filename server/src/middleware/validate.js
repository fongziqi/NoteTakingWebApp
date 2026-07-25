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

    // `req.query` is a getter in Express 5, so assign onto it rather than replace it.
    if (source === 'query') {
      Object.assign(req.query, result.data);
    } else {
      req[source] = result.data;
    }

    next();
  };
}

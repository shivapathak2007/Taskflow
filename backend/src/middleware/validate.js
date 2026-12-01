const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Express middleware that validates req.body against a Zod schema.
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message
        }))
      });
    }
    req.validatedBody = parsed.data;
    return next();
  };
}

/**
 * Express middleware that validates a UUID route parameter before querying Postgres.
 */
export function validateUuidParam(paramName = 'id') {
  return (req, res, next) => {
    const val = String(req.params?.[paramName] || '');
    if (!UUID_REGEX.test(val)) {
      return res.status(400).json({ error: `Invalid ${paramName} parameter` });
    }
    return next();
  };
}

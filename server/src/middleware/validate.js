const { AppError } = require("../utils/AppError");

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join(".") || "request",
    message: issue.message,
  }));
}

function validate(schemas = {}) {
  return (req, _res, next) => {
    req.validated = req.validated || {};

    for (const target of ["params", "query", "body"]) {
      const schema = schemas[target];
      if (!schema) continue;

      const parsed = schema.safeParse(req[target]);
      if (!parsed.success) {
        return next(
          new AppError(
            400,
            "VALIDATION_ERROR",
            "Invalid request input",
            formatZodIssues(parsed.error.issues)
          )
        );
      }
      req.validated[target] = parsed.data;
    }

    return next();
  };
}

module.exports = { validate };

const { AppError } = require("../utils/AppError");

function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
}

function createErrorHandler({ isProduction = false } = {}) {
  return (err, _req, res, _next) => {
    if (err instanceof AppError) {
      const payload = {
        code: err.code,
        message: err.message,
      };
      if (err.details) {
        payload.details = err.details;
      }
      return res.status(err.status).json({ error: payload });
    }

    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({
        error: {
          code: "INVALID_JSON",
          message: "Request body contains invalid JSON",
        },
      });
    }

    if (
      err &&
      typeof err.message === "string" &&
      err.message.includes("UNIQUE constraint failed")
    ) {
      return res.status(409).json({
        error: {
          code: "CONFLICT",
          message: "A record with that value already exists",
        },
      });
    }

    if (
      err &&
      typeof err.message === "string" &&
      err.message.includes("FOREIGN KEY constraint failed")
    ) {
      return res.status(409).json({
        error: {
          code: "CONFLICT",
          message: "Operation blocked because related records still exist",
        },
      });
    }

    if (!isProduction) {
      console.error("Unhandled server error:", err);
    }

    return res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred",
      },
    });
  };
}

module.exports = { notFoundHandler, createErrorHandler };

import type { ErrorRequestHandler } from "express";
import { appError } from "../utils/appError";

const errorHandler: ErrorRequestHandler = (
  error,
  req,
  res,
  next,
) => {
  if (error instanceof appError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error(error);

  return res.status(500).json({
    success: false,
    message: "Internal Server Error",
  });
};

export default errorHandler;
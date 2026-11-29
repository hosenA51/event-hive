import type { RequestHandler } from "express";
import { jwtHelpers } from "../utils/jwtHelpers";
import type { UserRole } from "../modules/auth/auth.interface";

const auth: RequestHandler = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json({
      success: false,
      message: "Unauthorized access",
    });
    return;
  }

  const token = authHeader.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : authHeader;

  if (!token) {
    res.status(401).json({
      success: false,
      message: "Unauthorized access",
    });
    return;
  }

  try {
    const decoded = jwtHelpers.verifyToken(token);

    if (
      typeof decoded === "string" ||
      !decoded.id ||
      (decoded.role !== "attendee" && decoded.role !== "organizer")
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid token",
      });
      return;
    }

    req.user = {
      id: Number(decoded.id),
      role: decoded.role as UserRole,
    };

    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

const authorize = (...roles: UserRole[]): RequestHandler => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Unauthorized access",
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource",
      });
      return;
    }

    next();
  };
};

export const authMiddleware = {
  auth, authorize,
};
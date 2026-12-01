import type { RequestHandler } from "express";
import { authService } from "./auth.service";
import { appError } from "../../utils/appError";

const signup: RequestHandler = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      throw new appError(
        400,
        "Name, email and password are required",
      );
    }

    if (role && role !== "attendee" && role !== "organizer") {
      throw new appError(400, "Invalid user role");
    }

    const result = await authService.signup({
      name,
      email,
      password,
      role,
    });

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: result,
    });
  } catch (error: any) {
    if (error.code === "23505") {
      next(new appError(409, "Email already exists"));
      return;
    }

    next(error);
  }
};

const login: RequestHandler = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new appError(
        400,
        "Email and password are required",
      );
    }

    const result = await authService.login({
      email,
      password,
    });

    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  } catch (error: any) {
    if (error.message === "Invalid email or password") {
      next(new appError(401, "Invalid email or password"));
      return;
    }

    next(error);
  }
};

export const authController = {
  signup,
  login,
};
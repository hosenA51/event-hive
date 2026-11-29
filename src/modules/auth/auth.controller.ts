import type { RequestHandler } from "express";
import { authService } from "./auth.service";

const signup: RequestHandler = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Required field validation
    if (!name || !email || !password) {
      res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
      return;
    }

    // Role validation
    if (role && role !== "attendee" && role !== "organizer") {
      res.status(400).json({
        success: false,
        message: "Invalid user role",
      });
      return;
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
      res.status(409).json({
        success: false,
        message: "Email already exists",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

const login: RequestHandler = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
      return;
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
      res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

export const authController = {
  signup, login,
};
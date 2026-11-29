import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import config from "../config/env";

const generateToken = (payload: JwtPayload) => {
  const options: SignOptions = {
    expiresIn: "7d",
  };

  return jwt.sign(payload, config.jwt_secret, options);
};

const verifyToken = (token: string) => {
  return jwt.verify(token, config.jwt_secret);
};

export const jwtHelpers = {
  generateToken,
  verifyToken,
};
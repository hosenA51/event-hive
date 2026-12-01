import { pool } from "../../config/db";
import { passwordHelpers } from "../../utils/passwordHelpers";
import { jwtHelpers } from "../../utils/jwtHelpers";
import type {
  ISignupPayload,
  IPublicUser,
  UserRole,
  ILoginPayload,
  ILoginResponse,
} from "./auth.interface";
import { appError } from "../../utils/appError";

const signup = async (payload: ISignupPayload): Promise<IPublicUser> => {
  const { name, email, password } = payload;

  const role: UserRole = payload.role ?? "attendee";

  const hashedPassword = await passwordHelpers.hashPassword(password);

  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, hashedPassword, role],
  );

  return result.rows[0];
};

const login = async (payload: ILoginPayload): Promise<ILoginResponse> => {
  const { email, password } = payload;

  const result = await pool.query(
    `SELECT id, name, email, password, role
     FROM users
     WHERE email = $1`,
    [email],
  );

  if (result.rows.length === 0) {
    throw new appError(401, "Invalid email or password");
  }

  const user = result.rows[0];

  const isPasswordMatched = await passwordHelpers.compareHash(
    password,
    user.password,
  );

  if (!isPasswordMatched) {
    throw new appError(401, "Invalid email or password");
  }

  const token = jwtHelpers.generateToken({
    id: user.id,
    role: user.role,
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

export const authService = {
  signup,
  login,
};

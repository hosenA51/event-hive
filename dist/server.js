
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    

// src/app.ts
import express from "express";

// src/modules/auth/auth.route.ts
import { Router } from "express";

// src/config/db.ts
import { Pool } from "pg";

// src/config/env.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({
  path: path.join(process.cwd(), ".env")
});
var config = {
  port: process.env.PORT,
  connection_string: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET,
  jwt_expires_in: process.env.JWT_EXPIRES_IN || "7d"
};
var env_default = config;

// src/config/db.ts
var pool = new Pool({
  connectionString: env_default.connection_string
});
var initDB = async () => {
  try {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users(
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'attendee',
        CONSTRAINT check_user_role CHECK (role IN ('attendee', 'organizer')),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
        );`);
    await pool.query(`
        CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(100) NOT NULL,
        date TIMESTAMP NOT NULL,
        location VARCHAR(255) NOT NULL,
        total_seats INTEGER NOT NULL CHECK (total_seats > 0),
        available_seats INTEGER NOT NULL,
        price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
        organizer_id INTEGER NOT NULL REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),

      CONSTRAINT check_available_seats
      CHECK (
      available_seats >= 0
      AND available_seats <= total_seats
      )
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_id INTEGER NOT NULL REFERENCES users(id),
      tickets_booked INTEGER NOT NULL CHECK (tickets_booked > 0),
      total_price DECIMAL(10, 2) NOT NULL CHECK (total_price >= 0),
      status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
      CHECK (status IN ('confirmed', 'cancelled')),
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
    `);
    console.log("Database Connected!");
  } catch (error) {
    console.log(error);
  }
};

// src/utils/passwordHelpers.ts
import bcrypt from "bcryptjs";
var hashPassword = async (plainPassword) => {
  return await bcrypt.hash(plainPassword, 10);
};
var compareHash = async (plainPassword, hashPassword2) => {
  return await bcrypt.compare(plainPassword, hashPassword2);
};
var passwordHelpers = {
  hashPassword,
  compareHash
};

// src/utils/jwtHelpers.ts
import jwt from "jsonwebtoken";
var generateToken = (payload) => {
  const options = {
    expiresIn: "7d"
  };
  return jwt.sign(payload, env_default.jwt_secret, options);
};
var verifyToken = (token) => {
  return jwt.verify(token, env_default.jwt_secret);
};
var jwtHelpers = {
  generateToken,
  verifyToken
};

// src/utils/appError.ts
var appError = class extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = "AppError";
  }
  statusCode;
};

// src/modules/auth/auth.service.ts
var signup = async (payload) => {
  const { name, email, password } = payload;
  const role = payload.role ?? "attendee";
  const hashedPassword = await passwordHelpers.hashPassword(password);
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, hashedPassword, role]
  );
  return result.rows[0];
};
var login = async (payload) => {
  const { email, password } = payload;
  const result = await pool.query(
    `SELECT id, name, email, password, role
     FROM users
     WHERE email = $1`,
    [email]
  );
  if (result.rows.length === 0) {
    throw new appError(401, "Invalid email or password");
  }
  const user = result.rows[0];
  const isPasswordMatched = await passwordHelpers.compareHash(
    password,
    user.password
  );
  if (!isPasswordMatched) {
    throw new appError(401, "Invalid email or password");
  }
  const token = jwtHelpers.generateToken({
    id: user.id,
    role: user.role
  });
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
};
var authService = {
  signup,
  login
};

// src/modules/auth/auth.controller.ts
var signup2 = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) {
      throw new appError(
        400,
        "Name, email and password are required"
      );
    }
    if (role && role !== "attendee" && role !== "organizer") {
      throw new appError(400, "Invalid user role");
    }
    const result = await authService.signup({
      name,
      email,
      password,
      role
    });
    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: result
    });
  } catch (error) {
    if (error.code === "23505") {
      next(new appError(409, "Email already exists"));
      return;
    }
    next(error);
  }
};
var login2 = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      throw new appError(
        400,
        "Email and password are required"
      );
    }
    const result = await authService.login({
      email,
      password
    });
    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result
    });
  } catch (error) {
    if (error.message === "Invalid email or password") {
      next(new appError(401, "Invalid email or password"));
      return;
    }
    next(error);
  }
};
var authController = {
  signup: signup2,
  login: login2
};

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/signup", authController.signup);
router.post("/login", authController.login);
var authRoutes = router;

// src/modules/event/event.route.ts
import { Router as Router2 } from "express";

// src/modules/event/event.service.ts
var createEvent = async (payload, organizerId) => {
  const { title, description, category, date, location, total_seats, price } = payload;
  const result = await pool.query(
    `INSERT INTO events (
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
    RETURNING *`,
    [
      title,
      description,
      category,
      date,
      location,
      total_seats,
      price,
      organizerId
    ]
  );
  const event = result.rows[0];
  if (!event) {
    throw new Error("Event creation failed");
  }
  return event;
};
var getAllEvents = async (search) => {
  let result;
  if (search) {
    result = await pool.query(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [`%${search}%`]
    );
  } else {
    result = await pool.query(
      `SELECT * FROM events
       ORDER BY created_at DESC`
    );
  }
  return result.rows;
};
var getSingleEvent = async (id) => {
  const result = await pool.query(
    `SELECT events.*, 
            users.name AS organizer_name,
            users.email AS organizer_email
     FROM events
     INNER JOIN users
     ON events.organizer_id = users.id
     WHERE events.id = $1`,
    [id]
  );
  const event = result.rows[0];
  if (!event) {
    return null;
  }
  const { organizer_name, organizer_email, ...eventData } = event;
  return {
    ...eventData,
    organizer: {
      id: event.organizer_id,
      name: organizer_name,
      email: organizer_email
    }
  };
};
var updateEvent = async (id, organizerId, payload) => {
  const eventResult = await pool.query(
    `SELECT organizer_id FROM events WHERE id = $1`,
    [id]
  );
  const existingEvent = eventResult.rows[0];
  if (!existingEvent) {
    return null;
  }
  if (existingEvent.organizer_id !== organizerId) {
    throw new Error("You are not authorized to update this event");
  }
  const updateData = {
    ...payload
  };
  if (payload.total_seats !== void 0) {
    const bookingResult = await pool.query(
      `SELECT COALESCE(SUM(tickets_booked), 0) AS sold_tickets
       FROM bookings
       WHERE event_id = $1
       AND status = 'confirmed'`,
      [id]
    );
    const soldTickets = Number(bookingResult.rows[0].sold_tickets);
    if (payload.total_seats < soldTickets) {
      throw new Error("Total seats cannot be less than sold tickets");
    }
    updateData.available_seats = payload.total_seats - soldTickets;
  }
  const allowedFields = [
    "title",
    "description",
    "category",
    "date",
    "location",
    "total_seats",
    "price",
    "available_seats"
  ];
  const fields = Object.keys(updateData).filter(
    (field) => allowedFields.includes(field)
  );
  if (fields.length === 0) {
    return null;
  }
  const values = fields.map((field) => updateData[field]);
  const setQuery = fields.map((field, index) => `${field} = $${index + 1}`).join(", ");
  const result = await pool.query(
    `UPDATE events
  SET ${setQuery}, updated_at = NOW()
  WHERE id = $${values.length + 1}
  RETURNING *`,
    [...values, id]
  );
  return result.rows[0] ?? null;
};
var deleteEvent = async (id, organizerId) => {
  const eventResult = await pool.query(
    `SELECT organizer_id FROM events WHERE id = $1`,
    [id]
  );
  const existingEvent = eventResult.rows[0];
  if (!existingEvent) {
    return null;
  }
  if (existingEvent.organizer_id !== organizerId) {
    throw new Error("You are not authorized to delete this event");
  }
  const bookingResult = await pool.query(
    `SELECT COUNT(*) AS total_bookings
     FROM bookings
     WHERE event_id = $1
     AND status = 'confirmed'`,
    [id]
  );
  const totalBookings = Number(bookingResult.rows[0].total_bookings);
  if (totalBookings > 0) {
    throw new Error("Cannot delete event with confirmed bookings");
  }
  await pool.query(`DELETE FROM events WHERE id = $1`, [id]);
  return true;
};
var eventService = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent
};

// src/modules/event/event.controller.ts
var createEvent2 = async (req, res, next) => {
  try {
    const { title, description, category, date, location, total_seats, price } = req.body;
    if (!title || !description || !category || !date || !location || !total_seats || price === void 0) {
      throw new appError(400, "All fields are required");
    }
    const result = await eventService.createEvent(
      {
        title,
        description,
        category,
        date,
        location,
        total_seats,
        price
      },
      req.user.id
    );
    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};
var getAllEvents2 = async (req, res, next) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : void 0;
    const result = await eventService.getAllEvents(search);
    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};
var getSingleEvent2 = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new appError(400, "Invalid event ID");
    }
    const result = await eventService.getSingleEvent(id);
    if (!result) {
      throw new appError(404, "Event not found");
    }
    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};
var updateEvent2 = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new appError(400, "Invalid event ID");
    }
    const { title, description, category, date, location, total_seats, price } = req.body;
    const payload = {};
    if (title !== void 0) payload.title = title;
    if (description !== void 0) payload.description = description;
    if (category !== void 0) payload.category = category;
    if (date !== void 0) payload.date = date;
    if (location !== void 0) payload.location = location;
    if (total_seats !== void 0) payload.total_seats = total_seats;
    if (price !== void 0) payload.price = price;
    if (title !== void 0 && (typeof title !== "string" || !title.trim()) || description !== void 0 && (typeof description !== "string" || !description.trim()) || category !== void 0 && (typeof category !== "string" || !category.trim()) || location !== void 0 && (typeof location !== "string" || !location.trim())) {
      throw new appError(400, "Text fields must be non-empty strings");
    }
    if (date !== void 0) {
      if (typeof date !== "string" || !date.trim() || isNaN(Date.parse(date))) {
        throw new appError(400, "Invalid event date");
      }
    }
    if (total_seats !== void 0) {
      if (typeof total_seats !== "number" || !Number.isInteger(total_seats) || total_seats <= 0) {
        throw new appError(400, "Total seats must be a positive integer");
      }
    }
    if (price !== void 0) {
      if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
        throw new appError(400, "Price must be a non-negative number");
      }
    }
    if (Object.keys(payload).length === 0) {
      throw new appError(400, "At least one field is required to update");
    }
    const result = await eventService.updateEvent(id, req.user.id, payload);
    if (!result) {
      throw new appError(404, "Event not found");
    }
    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: result
    });
  } catch (error) {
    if (error.message === "You are not authorized to update this event") {
      next(new appError(403, error.message));
      return;
    }
    if (error.message === "Total seats cannot be less than sold tickets") {
      next(new appError(400, error.message));
      return;
    }
    next(error);
  }
};
var deleteEvent2 = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new appError(400, "Invalid event ID");
    }
    const result = await eventService.deleteEvent(id, req.user.id);
    if (!result) {
      throw new appError(404, "Event not found");
    }
    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null
    });
  } catch (error) {
    if (error.message === "You are not authorized to delete this event") {
      next(new appError(403, error.message));
      return;
    }
    if (error.message === "Cannot delete event with confirmed bookings") {
      next(new appError(400, error.message));
      return;
    }
    next(error);
  }
};
var eventController = {
  createEvent: createEvent2,
  getAllEvents: getAllEvents2,
  getSingleEvent: getSingleEvent2,
  updateEvent: updateEvent2,
  deleteEvent: deleteEvent2
};

// src/middleware/auth.middleware.ts
var auth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    res.status(401).json({
      success: false,
      message: "Unauthorized access"
    });
    return;
  }
  const token = authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : authHeader;
  if (!token) {
    res.status(401).json({
      success: false,
      message: "Unauthorized access"
    });
    return;
  }
  try {
    const decoded = jwtHelpers.verifyToken(token);
    if (typeof decoded === "string" || !decoded.id || decoded.role !== "attendee" && decoded.role !== "organizer") {
      res.status(401).json({
        success: false,
        message: "Invalid token"
      });
      return;
    }
    req.user = {
      id: Number(decoded.id),
      role: decoded.role
    };
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }
};
var authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Unauthorized access"
      });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource"
      });
      return;
    }
    next();
  };
};
var authMiddleware = {
  auth,
  authorize
};

// src/modules/event/event.route.ts
var router2 = Router2();
router2.get("/", eventController.getAllEvents);
router2.get("/:id", eventController.getSingleEvent);
router2.post(
  "/",
  authMiddleware.auth,
  authMiddleware.authorize("organizer"),
  eventController.createEvent
);
router2.patch(
  "/:id",
  authMiddleware.auth,
  authMiddleware.authorize("organizer"),
  eventController.updateEvent
);
router2.delete(
  "/:id",
  authMiddleware.auth,
  authMiddleware.authorize("organizer"),
  eventController.deleteEvent
);
var eventRoutes = router2;

// src/modules/booking/booking.route.ts
import { Router as Router3 } from "express";

// src/modules/booking/booking.service.ts
var createBooking = async (payload, attendeeId) => {
  const { event_id, tickets_booked } = payload;
  const eventResult = await pool.query(`SELECT * FROM events WHERE id = $1`, [
    event_id
  ]);
  const event = eventResult.rows[0];
  if (!event) {
    throw new Error("Event not found");
  }
  if (event.organizer_id === attendeeId) {
    throw new Error("Organizer cannot book own event");
  }
  if (new Date(event.date) < /* @__PURE__ */ new Date()) {
    throw new Error("Cannot book a past event");
  }
  if (event.available_seats < tickets_booked) {
    throw new Error("Not enough available seats");
  }
  const totalPrice = Number(event.price) * tickets_booked;
  await pool.query(
    `UPDATE events
     SET available_seats = available_seats - $1,
     updated_at = NOW()
     WHERE id = $2`,
    [tickets_booked, event_id]
  );
  const bookingResult = await pool.query(
    `INSERT INTO bookings (
      event_id,
      attendee_id,
      tickets_booked,
      total_price,
      status
    )
    VALUES ($1, $2, $3, $4, 'confirmed')
    RETURNING *`,
    [event_id, attendeeId, tickets_booked, totalPrice]
  );
  const booking = bookingResult.rows[0];
  if (!booking) {
    throw new Error("Booking creation failed");
  }
  return booking;
};
var getUserBookings = async (attendeeId) => {
  const result = await pool.query(
    `SELECT
      b.*,
      e.title AS event_title,
      e.date AS event_date,
      e.location AS event_location
    FROM bookings b
    JOIN events e ON b.event_id = e.id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC`,
    [attendeeId]
  );
  return result.rows.map((booking) => {
    return {
      id: booking.id,
      event: {
        id: booking.event_id,
        title: booking.event_title,
        date: booking.event_date,
        location: booking.event_location
      },
      tickets_booked: booking.tickets_booked,
      total_price: booking.total_price,
      status: booking.status,
      created_at: booking.created_at
    };
  });
};
var cancelBooking = async (bookingId, attendeeId) => {
  const bookingResult = await pool.query(
    `SELECT
      b.*,
      e.date AS event_date
    FROM bookings b
    JOIN events e ON b.event_id = e.id
    WHERE b.id = $1`,
    [bookingId]
  );
  const booking = bookingResult.rows[0];
  if (!booking) {
    throw new Error("Booking not found");
  }
  if (Number(booking.attendee_id) !== attendeeId) {
    throw new Error("You are not allowed to cancel this booking");
  }
  if (booking.status === "cancelled") {
    throw new Error("Booking is already cancelled");
  }
  if (new Date(booking.event_date) < /* @__PURE__ */ new Date()) {
    throw new Error("Cannot cancel booking after event has started");
  }
  const updatedBooking = await pool.query(
    `UPDATE bookings
     SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [bookingId]
  );
  await pool.query(
    `UPDATE events
     SET available_seats = available_seats + $1,
         updated_at = NOW()
     WHERE id = $2`,
    [booking.tickets_booked, booking.event_id]
  );
  const result = updatedBooking.rows[0];
  if (!result) {
    throw new Error("Booking cancellation failed");
  }
  return result;
};
var bookingService = {
  createBooking,
  getUserBookings,
  cancelBooking
};

// src/modules/booking/booking.controller.ts
var createBooking2 = async (req, res, next) => {
  try {
    const { event_id, tickets_booked } = req.body;
    if (typeof event_id !== "number" || !Number.isInteger(event_id) || event_id <= 0) {
      throw new appError(400, "Event ID must be a positive integer");
    }
    if (typeof tickets_booked !== "number" || !Number.isInteger(tickets_booked) || tickets_booked <= 0) {
      throw new appError(400, "Tickets booked must be a positive integer");
    }
    const payload = {
      event_id,
      tickets_booked
    };
    const result = await bookingService.createBooking(payload, req.user.id);
    res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: result
    });
  } catch (error) {
    if (error.message === "Event not found") {
      next(new appError(404, error.message));
      return;
    }
    if (error.message === "Organizer cannot book own event") {
      next(new appError(403, error.message));
      return;
    }
    if (error.message === "Cannot book a past event" || error.message === "Not enough available seats") {
      next(new appError(400, error.message));
      return;
    }
    next(error);
  }
};
var getUserBookings2 = async (req, res, next) => {
  try {
    const result = await bookingService.getUserBookings(req.user.id);
    res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};
var cancelBooking2 = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      throw new appError(400, "Booking ID must be a positive integer");
    }
    const result = await bookingService.cancelBooking(bookingId, req.user.id);
    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: result
    });
  } catch (error) {
    if (error.message === "Booking not found") {
      next(new appError(404, error.message));
      return;
    }
    if (error.message === "You are not allowed to cancel this booking") {
      next(new appError(403, error.message));
      return;
    }
    if (error.message === "Booking is already cancelled") {
      next(new appError(409, error.message));
      return;
    }
    if (error.message === "Cannot cancel booking after event has started") {
      next(new appError(400, error.message));
      return;
    }
    next(error);
  }
};
var bookingController = {
  createBooking: createBooking2,
  getUserBookings: getUserBookings2,
  cancelBooking: cancelBooking2
};

// src/modules/booking/booking.route.ts
var router3 = Router3();
router3.post(
  "/",
  authMiddleware.auth,
  bookingController.createBooking
);
router3.get(
  "/",
  authMiddleware.auth,
  bookingController.getUserBookings
);
router3.patch(
  "/:id/cancel",
  authMiddleware.auth,
  bookingController.cancelBooking
);
var bookingRoute = router3;

// src/middleware/error.middleware.ts
var errorHandler = (error, req, res, next) => {
  if (error instanceof appError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message
    });
  }
  console.error(error);
  return res.status(500).json({
    success: false,
    message: "Internal Server Error"
  });
};
var error_middleware_default = errorHandler;

// src/app.ts
var app = express();
app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoute);
app.get("/", async (req, res) => {
  res.status(200).json({
    success: true,
    message: "This is root route",
    author: "HA"
  });
});
app.use(error_middleware_default);
var app_default = app;

// src/server.ts
var main = () => {
  try {
    initDB();
    app_default.listen(env_default.port, () => {
      console.log(`Server Listening on PORT : ${env_default.port}`);
    });
  } catch (error) {
    console.log("Failed to connect server", error);
  }
};
main();
//# sourceMappingURL=server.js.map
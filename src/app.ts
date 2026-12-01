import express, { type Request, type Response } from "express";
import { authRoutes } from "./modules/auth/auth.route";
import { authMiddleware } from "./middleware/auth.middleware";
import { eventRoutes } from "./modules/event/event.route";
import { bookingRoute } from "./modules/booking/booking.route";
import errorHandler from "./middleware/error.middleware";

const app = express();

app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoute);

app.get(
  "/api/v1/test/organizer",
  authMiddleware.auth,
  authMiddleware.authorize("organizer"),
  (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: "Welcome Organizer!",
      data: req.user,
    });
  },
);

app.get(
  "/api/v1/test/attendee",
  authMiddleware.auth,
  authMiddleware.authorize("attendee"),
  (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: "Welcome Attendee!",
      data: req.user,
    });
  },
);

app.get("/", async (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "This is root route",
    author: "HA",
  });
});

app.use(errorHandler);

export default app;

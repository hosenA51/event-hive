import { Router } from "express";
import { bookingController } from "./booking.controller";
import { authMiddleware } from "../../middleware/auth.middleware";

const router = Router();

router.post(
  "/",
  authMiddleware.auth,
  bookingController.createBooking,
);

router.get(
  "/",
  authMiddleware.auth,
  bookingController.getUserBookings,
);

export const bookingRoute = router;
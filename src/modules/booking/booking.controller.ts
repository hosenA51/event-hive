import type { RequestHandler } from "express";
import { bookingService } from "./booking.service";
import type { IBookingPayload } from "./booking.interface";
import { appError } from "../../utils/appError";

const createBooking: RequestHandler = async (req, res, next) => {
  try {
    const { event_id, tickets_booked } = req.body;

    if (
      typeof event_id !== "number" ||
      !Number.isInteger(event_id) ||
      event_id <= 0
    ) {
      throw new appError(400, "Event ID must be a positive integer");
    }

    if (
      typeof tickets_booked !== "number" ||
      !Number.isInteger(tickets_booked) ||
      tickets_booked <= 0
    ) {
      throw new appError(400, "Tickets booked must be a positive integer");
    }

    const payload: IBookingPayload = {
      event_id,
      tickets_booked,
    };

    const result = await bookingService.createBooking(payload, req.user!.id);

    res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: result,
    });
  } catch (error: any) {
    if (error.message === "Event not found") {
      next(new appError(404, error.message));
      return;
    }

    if (error.message === "Organizer cannot book own event") {
      next(new appError(403, error.message));
      return;
    }

    if (
      error.message === "Cannot book a past event" ||
      error.message === "Not enough available seats"
    ) {
      next(new appError(400, error.message));
      return;
    }

    next(error);
  }
};

const getUserBookings: RequestHandler = async (req, res, next) => {
  try {
    const result = await bookingService.getUserBookings(req.user!.id);

    res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const cancelBooking: RequestHandler = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      throw new appError(400, "Booking ID must be a positive integer");
    }

    const result = await bookingService.cancelBooking(bookingId, req.user!.id);

    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: result,
    });
  } catch (error: any) {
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

export const bookingController = {
  createBooking,
  getUserBookings,
  cancelBooking,
};
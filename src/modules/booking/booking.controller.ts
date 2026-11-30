import type { RequestHandler } from "express";
import { bookingService } from "./booking.service";
import type { IBookingPayload } from "./booking.interface";

const createBooking: RequestHandler = async (req, res) => {
  try {
    const { event_id, tickets_booked } = req.body;

    if (
      typeof event_id !== "number" ||
      !Number.isInteger(event_id) ||
      event_id <= 0
    ) {
      res.status(400).json({
        success: false,
        message: "Event ID must be a positive integer",
      });
      return;
    }

    if (
      typeof tickets_booked !== "number" ||
      !Number.isInteger(tickets_booked) ||
      tickets_booked <= 0
    ) {
      res.status(400).json({
        success: false,
        message: "Tickets booked must be a positive integer",
      });
      return;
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
      res.status(404).json({
        success: false,
        message: error.message,
      });
      return;
    }

    if (error.message === "Organizer cannot book own event") {
      res.status(403).json({
        success: false,
        message: error.message,
      });
      return;
    }

    if (
      error.message === "Cannot book a past event" ||
      error.message === "Not enough available seats"
    ) {
      res.status(400).json({
        success: false,
        message: error.message,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

const getUserBookings: RequestHandler = async (req, res) => {
  try {
    const result = await bookingService.getUserBookings(req.user!.id);

    res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

const cancelBooking: RequestHandler = async (req, res) => {
  try {
    const bookingId = Number(req.params.id);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      res.status(400).json({
        success: false,
        message: "Booking ID must be a positive integer",
      });
      return;
    }

    const result = await bookingService.cancelBooking(bookingId, req.user!.id);

    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: result,
    });
  } catch (error: any) {
    if (error.message === "Booking not found") {
      res.status(404).json({
        success: false,
        message: error.message,
      });
      return;
    }

    if (error.message === "You are not allowed to cancel this booking") {
      res.status(403).json({
        success: false,
        message: error.message,
      });
      return;
    }

    if (error.message === "Booking is already cancelled") {
      res.status(409).json({
        success: false,
        message: error.message,
      });
      return;
    }

    if (error.message === "Cannot cancel booking after event has started") {
      res.status(400).json({
        success: false,
        message: error.message,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

export const bookingController = {
  createBooking,
  getUserBookings,
  cancelBooking,
};

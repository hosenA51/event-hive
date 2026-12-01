import { pool } from "../../config/db";
import type {
  IBooking,
  IBookingPayload,
  IBookingWithEvent,
} from "./booking.interface";

const createBooking = async (
  payload: IBookingPayload,
  attendeeId: number,
): Promise<IBooking> => {
  const { event_id, tickets_booked } = payload;

  const eventResult = await pool.query(`SELECT * FROM events WHERE id = $1`, [
    event_id,
  ]);

  const event = eventResult.rows[0];

  if (!event) {
    throw new Error("Event not found");
  }

  if (event.organizer_id === attendeeId) {
    throw new Error("Organizer cannot book own event");
  }

  if (new Date(event.date) < new Date()) {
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
    [tickets_booked, event_id],
  );

  const bookingResult = await pool.query<IBooking>(
    `INSERT INTO bookings (
      event_id,
      attendee_id,
      tickets_booked,
      total_price,
      status
    )
    VALUES ($1, $2, $3, $4, 'confirmed')
    RETURNING *`,
    [event_id, attendeeId, tickets_booked, totalPrice],
  );

  const booking = bookingResult.rows[0];

  if (!booking) {
    throw new Error("Booking creation failed");
  }

  return booking;
};

const getUserBookings = async (
  attendeeId: number,
): Promise<IBookingWithEvent[]> => {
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
    [attendeeId],
  );

  return result.rows.map((booking) => {
    return {
      id: booking.id,
      event: {
        id: booking.event_id,
        title: booking.event_title,
        date: booking.event_date,
        location: booking.event_location,
      },
      tickets_booked: booking.tickets_booked,
      total_price: booking.total_price,
      status: booking.status,
      created_at: booking.created_at,
    };
  });
};

const cancelBooking = async (
  bookingId: number,
  attendeeId: number,
): Promise<IBooking> => {
  const bookingResult = await pool.query(
    `SELECT
      b.*,
      e.date AS event_date
    FROM bookings b
    JOIN events e ON b.event_id = e.id
    WHERE b.id = $1`,
    [bookingId],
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

  if (new Date(booking.event_date) < new Date()) {
    throw new Error("Cannot cancel booking after event has started");
  }

  const updatedBooking = await pool.query<IBooking>(
    `UPDATE bookings
     SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [bookingId],
  );

  await pool.query(
    `UPDATE events
     SET available_seats = available_seats + $1,
         updated_at = NOW()
     WHERE id = $2`,
    [booking.tickets_booked, booking.event_id],
  );

  const result = updatedBooking.rows[0];

  if (!result) {
    throw new Error("Booking cancellation failed");
  }

  return result;
};

export const bookingService = {
  createBooking,
  getUserBookings,
  cancelBooking,
};

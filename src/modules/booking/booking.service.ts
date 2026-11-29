import { pool } from "../../config/db";
import type {
  IBooking,
  IBookingPayload,
} from "./booking.interface";

const createBooking = async (
  payload: IBookingPayload,
  attendeeId: number,
): Promise<IBooking> => {
  const { event_id, tickets_booked } = payload;

  const eventResult = await pool.query(
    `SELECT * FROM events WHERE id = $1`,
    [event_id],
  );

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
     SET available_seats = available_seats - $1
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

export const bookingService = {
  createBooking,
};
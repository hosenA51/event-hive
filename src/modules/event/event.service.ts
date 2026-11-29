import { pool } from "../../config/db";
import type {
  IEvent,
  IEventPayload,
  IEventQuery,
  IEventWithOrganizer,
  IUpdateEventPayload,
} from "./event.interface";

const createEvent = async (
  payload: IEventPayload,
  organizerId: number,
): Promise<IEvent> => {
  const { title, description, category, date, location, total_seats, price } =
    payload;

  const result = await pool.query<IEvent>(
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
      organizerId,
    ],
  );

  const event = result.rows[0];

  if (!event) {
    throw new Error("Event creation failed");
  }

  return event;
};

const getAllEvents = async (search?: string): Promise<IEvent[]> => {
  let result;

  if (search) {
    result = await pool.query<IEvent>(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [`%${search}%`],
    );
  } else {
    result = await pool.query<IEvent>(
      `SELECT * FROM events
       ORDER BY created_at DESC`,
    );
  }

  return result.rows;
};

const getSingleEvent = async (
  id: number,
): Promise<IEventWithOrganizer | null> => {
  const result = await pool.query<IEventQuery>(
    `SELECT events.*, 
            users.name AS organizer_name,
            users.email AS organizer_email
     FROM events
     INNER JOIN users
     ON events.organizer_id = users.id
     WHERE events.id = $1`,
    [id],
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
      email: organizer_email,
    },
  };
};

const updateEvent = async (
  id: number,
  organizerId: number,
  payload: IUpdateEventPayload,
): Promise<IEvent | null> => {
  const eventResult = await pool.query(
    `SELECT organizer_id FROM events WHERE id = $1`,
    [id],
  );

  const existingEvent = eventResult.rows[0];

  if (!existingEvent) {
    return null;
  }

  if (existingEvent.organizer_id !== organizerId) {
    throw new Error("You are not authorized to update this event");
  }
  const updateData: Record<string, string | number> = {
    ...payload,
  };

  if (payload.total_seats !== undefined) {
    const bookingResult = await pool.query(
      `SELECT COALESCE(SUM(tickets_booked), 0) AS sold_tickets
       FROM bookings
       WHERE event_id = $1
       AND status = 'confirmed'`,
      [id],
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
    "available_seats",
  ];

  const fields = Object.keys(updateData).filter((field) =>
    allowedFields.includes(field),
  );

  if (fields.length === 0) {
    return null;
  }

  const values = fields.map((field) => updateData[field]);

  const setQuery = fields
    .map((field, index) => `${field} = $${index + 1}`)
    .join(", ");

  const result = await pool.query<IEvent>(
    `UPDATE events
    SET ${setQuery}
    WHERE id = $${values.length + 1}
    RETURNING *`,
    [...values, id],
  );

  return result.rows[0] ?? null;
};

const deleteEvent = async (
  id: number,
  organizerId: number,
): Promise<boolean | null> => {
  const eventResult = await pool.query(
    `SELECT organizer_id FROM events WHERE id = $1`,
    [id],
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
    [id],
  );

  const totalBookings = Number(
    bookingResult.rows[0].total_bookings,
  );

  if (totalBookings > 0) {
    throw new Error("Cannot delete event with confirmed bookings");
  }

  await pool.query(
    `DELETE FROM events WHERE id = $1`,
    [id],
  );

  return true;
};

export const eventService = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};

export interface IBookingPayload {
  event_id: number;
  tickets_booked: number;
}

export type BookingStatus = "confirmed" | "cancelled";

export interface IBooking {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: number | string;
  status: BookingStatus;
  created_at: Date;
  updated_at: Date;
}

export interface IBookingWithEvent {
  id: number;
  event: {
    id: number;
    title: string;
    date: Date;
    location: string;
  };
  tickets_booked: number;
  total_price: number | string;
  status: BookingStatus;
  created_at: Date;
}

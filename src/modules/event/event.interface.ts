export interface IEventPayload {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
}

export interface IEvent {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: number | string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface IEventWithOrganizer extends IEvent {
  organizer: {
    id: number;
    name: string;
    email: string;
  };
}

export interface IEventQuery extends IEvent {
  organizer_name: string;
  organizer_email: string;
}

export interface IUpdateEventPayload {
  title?: string;
  description?: string;
  category?: string;
  date?: string;
  location?: string;
  total_seats?: number;
  price?: number;
}
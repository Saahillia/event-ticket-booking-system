export const eventCategories = [
  "CONCERT",
  "CONFERENCE",
  "SPORTS",
  "THEATRE",
  "OTHER",
] as const;

export type EventCategory = (typeof eventCategories)[number];

export interface EventFormFields {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: string;
}

export interface EventFormRecord extends EventFormFields {
  id: string;
  availableTickets: number;
}

export interface CreateEventFormData extends EventFormFields {
  availableTickets: number;
}

export type EventFormSubmission =
  | { mode: "create"; event: CreateEventFormData }
  | { mode: "edit"; event: EventFormFields };

export type Profile = {
  id: string;
  full_name: string;
  phone: string;
  is_admin: boolean;
};

export type Service = {
  id: string;
  name: string;
  description: string;
  duration_min: number;
  price_cents: number;
  active: boolean;
  sort_order: number;
};

export type WeeklyHours = {
  weekday: number;
  is_open: boolean;
  open_time: string; // "09:00:00"
  close_time: string;
};

export type BlockedDate = {
  date: string;
  reason: string;
};

export type AppointmentStatus = "booked" | "cancelled" | "completed";

export type Appointment = {
  id: string;
  customer_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  note: string;
  status: AppointmentStatus;
  created_at: string;
};

export type Review = {
  id: string;
  appointment_id: string;
  customer_id: string;
  customer_name: string;
  rating: number;
  comment: string;
  created_at: string;
};

export type GalleryPhoto = {
  id: string;
  storage_path: string;
  caption: string;
  created_at: string;
};

export type TimeRange = { starts_at: string; ends_at: string };

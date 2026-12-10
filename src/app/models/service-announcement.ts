// Replicate API response defined in pebbles.views.service_announcement in the backend
export interface ServiceAnnouncement {
  id: string;
  subject: string;
  content: string;
  level: number;
  targets: string;
  is_enabled: boolean;
  is_public: boolean;
  is_dismissible: boolean;
  created_at: string;
  updated_at: string;
}

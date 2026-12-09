export type MediaType = "image" | "video";

export interface GalleryItem {
  id: string;
  file_path: string;
  guest_name: string | null;
  created_at: string;
  note: string;
  media_type?: MediaType | null;
}

export type PhotoItem = GalleryItem;
export type PhotoRecord = GalleryItem;

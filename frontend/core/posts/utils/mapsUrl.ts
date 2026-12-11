import type { PostPlace } from "@/api/posts";

// The web address that opens a post's place in the phone's maps app: Apple
// Maps on iPhone, Google Maps elsewhere. Both are searched by name, so the
// place's own page comes up (hours, photos, directions) rather than a bare
// pin; on Apple Maps a known spot centers the search on the right branch.
export function mapsUrl(place: PostPlace, os: string): string {
  const words = encodeURIComponent([place.name, place.area].filter(Boolean).join(", "));
  if (os !== "ios") return `https://www.google.com/maps/search/?api=1&query=${words}`;
  if (place.lat == null || place.lng == null) return `https://maps.apple.com/?q=${words}`;
  return `https://maps.apple.com/?q=${encodeURIComponent(place.name)}&sll=${place.lat},${place.lng}`;
}

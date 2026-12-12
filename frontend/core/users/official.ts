// The official AnoUlam account (signs in like anyone else). Everything it
// posts shows as AnoUlam: the app's logo, the name, the verified badge, and
// a tap opens the official profile (/profile/anoulam). Matched by its id,
// which nobody else can have, never by name.
export const OFFICIAL_USER_ID = "99ad907b-f918-437e-9567-3cc3d734495c";
export const OFFICIAL_NAME = "AnoUlam";
export const isOfficialUser = (userId: string | null | undefined) => userId === OFFICIAL_USER_ID;

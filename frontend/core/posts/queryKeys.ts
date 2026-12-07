// Post lists depend on who's looking (each post's `liked`), so the viewer's
// id is part of every key.
export const postKeys = {
  all: (viewerId: string | null) => ["posts", viewerId] as const,
  feed: (viewerId: string | null) => ["posts", viewerId, "feed"] as const,
  user: (viewerId: string | null, userId: string) => ["posts", viewerId, "user", userId] as const,
  // Outside "posts" on purpose: post lists patch everything under it.
  count: (userId: string) => ["post-count", userId] as const,
  /** Discover's newest few posts (the Community tab's faces and new-post
   *  count, and the reel's Community slides). Outside "posts" too: it's a
   *  plain list, not the paged shape patchAllLists edits. */
  activity: (viewerId: string | null) => ["community-activity", viewerId] as const,
  /** Settings → Blocked accounts. */
  blocked: (viewerId: string | null) => ["blocked-users", viewerId] as const,
};

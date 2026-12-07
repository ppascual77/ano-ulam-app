import { useCallback, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { listCommunityPosts, type FoodPost } from "@/api/posts";
import { postKeys } from "@/frontend/core/posts/queryKeys";

// When this phone last opened the Community tab, so the tab can count what's
// been posted since.
const SEEN_KEY = "anoulam.communitySeenAt";
const RECENT_LIMIT = 10;
const FACES = 3;

export type CommunityFace = { id: string; name: string; avatarUrl: string | null };

/** The tab's count as shown: "9+" once the recent page is all new. */
export function newPostsLabel(count: number): string | null {
  if (count <= 0) return null;
  return count >= RECENT_LIMIT ? `${RECENT_LIMIT - 1}+` : String(count);
}

const time = (iso: string) => Date.parse(iso) || 0;

// What's happening in Community, for Discover's Recipes side: the newest
// posts by other people (signed-in only, like the feed itself), the faces of
// the latest few posters, and how many of those posts are newer than this
// phone's last look at the Community tab. Refreshed each visit to Discover.
export function useCommunityActivity(viewerId: string | null) {
  const query = useQuery({
    queryKey: postKeys.activity(viewerId),
    queryFn: () => listCommunityPosts(0, RECENT_LIMIT),
    enabled: !!viewerId,
    staleTime: 60_000,
  });

  // undefined until read, so a returning user never flashes a count.
  const [seenAt, setSeenAt] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    AsyncStorage.getItem(SEEN_KEY).then(setSeenAt, () => setSeenAt(null));
  }, []);

  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      if (viewerId) void refetch();
    }, [refetch, viewerId]),
  );

  const posts: FoodPost[] = useMemo(
    () => (query.data ?? []).filter((post) => !post.hidden && post.user_id !== viewerId),
    [query.data, viewerId],
  );

  const faces: CommunityFace[] = useMemo(() => {
    const byUser = new Map<string, CommunityFace>();
    for (const post of posts) {
      if (byUser.size >= FACES) break;
      if (!byUser.has(post.user_id)) {
        byUser.set(post.user_id, { id: post.user_id, name: post.display_name ?? "Cook", avatarUrl: post.avatar_url });
      }
    }
    return [...byUser.values()];
  }, [posts]);

  const newCount = useMemo(() => {
    if (seenAt === undefined) return 0;
    const since = seenAt ? time(seenAt) : 0;
    return posts.filter((post) => time(post.created_at) > since).length;
  }, [posts, seenAt]);

  const markSeen = useCallback(() => {
    const now = new Date().toISOString();
    setSeenAt(now);
    AsyncStorage.setItem(SEEN_KEY, now).catch(() => {});
  }, []);

  return { posts, faces, newCount, markSeen };
}

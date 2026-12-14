export interface Viewer {
  id: string | null;
  followingIds?: string[];
}

export interface VisibleProfile {
  id: string;
  visibility: 'public' | 'members' | 'private';
  deleted: boolean;
}

export interface VisiblePost {
  id: string;
  authorId: string;
  city: string;
  sport: string;
  moderationStatus: 'visible' | 'hidden';
}

export function isBlocked(blocks: { blockerId: string; blockedId: string }[], a: string, b: string): boolean {
  return blocks.some(
    (block) =>
      (block.blockerId === a && block.blockedId === b) || (block.blockerId === b && block.blockedId === a),
  );
}

export function canSeeProfile(viewer: Viewer, profile: VisibleProfile, blocks: { blockerId: string; blockedId: string }[]): boolean {
  if (profile.deleted) return false;
  if (viewer.id && isBlocked(blocks, viewer.id, profile.id)) return false;
  if (viewer.id === profile.id) return true;
  if (profile.visibility === 'public') return true;
  if (profile.visibility === 'members') return viewer.id !== null;
  return false;
}

export function canSeePost(
  viewer: Viewer,
  post: VisiblePost,
  author: VisibleProfile,
  blocks: { blockerId: string; blockedId: string }[],
  options?: { viewerCanModerate?: boolean },
): boolean {
  if (!canSeeProfile(viewer, author, blocks)) return false;
  if (post.moderationStatus === 'hidden') {
    if (viewer.id === post.authorId) return true;
    return options?.viewerCanModerate === true;
  }
  return true;
}

export function filterFeed<T extends VisiblePost & { author: VisibleProfile }>(
  viewer: Viewer,
  posts: T[],
  blocks: { blockerId: string; blockedId: string }[],
  filter: { city: string | 'all'; sport: string | 'all'; followingOnly: boolean },
): T[] {
  return posts.filter((post) => {
    if (filter.city !== 'all' && post.city !== filter.city) return false;
    if (filter.sport !== 'all' && post.sport !== filter.sport) return false;
    if (filter.followingOnly) {
      if (!viewer.id) return false;
      const following = viewer.followingIds ?? [];
      if (post.authorId !== viewer.id && !following.includes(post.authorId)) return false;
    }
    return canSeePost(viewer, post, post.author, blocks);
  });
}

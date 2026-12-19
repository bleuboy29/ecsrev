// services/2016-roblox-main/services/friends.js  (заменить целиком)
import request, { getFullUrl } from "../lib/request"

const call = async (method, url, body) => {
  const r = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed ' + r.status);
  return d;
}

export const getFriends = ({ userId }) => {
  return call('GET', '/api/friends?op=friends&userId=' + encodeURIComponent(userId));
}

/**
 * Get friend request count for the authenticated user
 * @returns {Promise<number>}
 */
export const getFriendRequestCount = () => {
  return call('GET', '/api/friends?op=count').then(d => d.count);
}

/**
 * @returns {Promise<number>}
 */
export const getFollowersCount = ({ userId }) => {
  return request('GET', getFullUrl('friends', `/v1/users/${userId}/followers/count`)).then(d => d.data.count);
}

export const getFollowers = ({ userId, cursor, limit, sort = 'Asc' }) => {
  return request('GET', getFullUrl('friends', `/v1/users/${userId}/followers?cursor=${encodeURIComponent(cursor || '')}&sort=${sort}&limit=${limit}`)).then(d => d.data);
}

/**
 * @returns {Promise<number>}
 */
export const getFollowingsCount = ({ userId }) => {
  return request('GET', getFullUrl('friends', `/v1/users/${userId}/followings/count`)).then(d => d.data.count);
}

export const getFollowings = ({ userId, cursor, limit, sort = 'Asc' }) => {
  return request('GET', getFullUrl('friends', `/v1/users/${userId}/followings?cursor=${encodeURIComponent(cursor || '')}&sort=${sort}&limit=${limit}`)).then(d => d.data);
}

/**@returns {Promise<string>} */
export const getFriendStatus = ({ authenticatedUserId, userId }) => {
  return call('GET', '/api/friends?op=status&userId=' + encodeURIComponent(userId)).then(d => d.status);
}

export const getFriendRequests = ({cursor, limit}) => {
  return call('GET', '/api/friends?op=requests');
}

export const unfriendUser = ({ userId }) => {
  return call('POST', '/api/friends?op=unfriend', { userId });
}

export const acceptFriendRequest = ({ userId }) => {
  return call('POST', '/api/friends?op=accept', { userId });
}

export const declineFriendRequest = ({ userId }) => {
  return call('POST', '/api/friends?op=decline', { userId });
}

export const sendFriendRequest = ({ userId }) => {
  return call('POST', '/api/friends?op=request', { userId });
}

export const followUser = ({ userId }) => {
  return request('POST', getFullUrl('friends', `/v1/users/${userId}/follow`));
}

export const unfollowUser = ({ userId }) => {
  return request('POST', getFullUrl('friends', `/v1/users/${userId}/unfollow`));
}

export const getFollowingStatus = ({ userIds }) => {
  return request('POST', getFullUrl('friends', `/v1/user/following-exists`), {
    targetUserIds: userIds,
  }).then(d => d.data.followings);
}

/**
 * Get if the authenticated user is following the provided userId
 * @returns {Promise<boolean>}
 */
export const isAuthenticatedUserFollowingUserId = ({ userId }) => {
  return getFollowingStatus({ userIds: [userId] }).then(result => {
    return result[0] && result[0].isFollowing || false;
  });
}

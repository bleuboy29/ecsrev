import { useEffect, useState } from "react";
import { createContainer } from "unstated-next";

const UserProfileStore = createContainer(() => {
  const [userId, setUserId] = useState(null);
  const [username, setUsername] = useState(null);
  const [lastError, setLastError] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [status, setStatus] = useState(null);
  const [previousNames, setPreviousNames] = useState([]);
  const [friends, setFriends] = useState([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingsCount, setFollowingsCount] = useState(0);
  const [friendStatus, setFriendStatus] = useState(null);
  const [groups, setGroups] = useState([]);
  const [createdGames, setCreatedGames] = useState([]);
  const [tab, setTab] = useState('About');
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setUserInfo(null);
    setLastError(null);
    fetch('/api/user-info?id=' + encodeURIComponent(userId))
      .then(r => {
        if (!r.ok) throw new Error('not found');
        return r.json();
      })
      .then(u => {
        setUsername(u.name);
        setUserInfo(u);
        setStatus({ status: '' });
      })
      .catch(() => setLastError('InvalidUserId'));
  }, [userId]);

  return {
    userId, setUserId,
    lastError, setLastError,
    username, userInfo,
    status, setStatus,
    previousNames, setPreviousNames,
    followersCount, setFollowersCount,
    followingsCount, setFollowingsCount,
    friends, setFriends,
    friendStatus, setFriendStatus,
    groups, setGroups,
    createdGames, setCreatedGames,
    tab, setTab,
    isFollowing, setIsFollowing,
    getFriendStatus: () => {},
  }
});

export default UserProfileStore;

import { useEffect, useState } from "react";
import { createContainer } from "unstated-next";
import request from "../lib/request";
import { getRobux } from "../services/economy";
import { getFriendRequestCount } from "../services/friends";
import { getUnreadMessageCount } from "../services/privateMessages";
import { getInboundTradeCount } from "../services/trades";
import { getMyInfo } from "../services/users";

const AuthenticationStore = createContainer(() => {
  const [userId, setUserId] = useState(null);
  const [username, setUsername] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isPending, setIsPending] = useState(true);
  const [robux, setRobux] = useState(null);
  const [tix, setTix] = useState(null);
  const [notificationCount, setNotificationCount] = useState({
    messages: 0,
    trades: 0,
    friendRequests: 0,
  })

  useEffect(() => {
    // Пытаемся получить инфу о юзере (session / .ROBLOSECURITY)
    getMyInfo().then(result => {
      if (typeof result === 'string') {
        throw new Error('Unexpected Response');
      }
      console.log(result)
      setUserId(result.id);
      setUsername(result.name);
      setIsAuthenticated(true);
      setIsPending(false);
    }).catch(e => {
      // session (JWT) не сработал — пробуем .ROBLOSECURITY (WebView)
      checkRoblosecurity().then(ok => {
        if (ok) {
          setIsPending(false);
        } else {
          setIsPending(false);
        }
      });
    });
  }, []);

  // Проверка .ROBLOSECURITY через API
  const checkRoblosecurity = async () => {
    try {
      const res = await fetch('/api/auth/check-roblosecurity', {
        credentials: 'include', // важно — кука .ROBLOSECURITY отправится
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data && data.UserID) {
        setUserId(data.UserID);
        setUsername(data.Username);
        setIsAuthenticated(true);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  };

  useEffect(() => {
    if (!userId) return;
    // Get Robux
    getRobux({ userId }).then((data) => {
      setRobux(data.robux || 0);
      setTix(data.tickets || 0);
    }).catch(e => {
      // what do we do here?
      console.error('[error] robux error', e);
    });
    // Get notifications
    Promise.all([
      getInboundTradeCount(),
      getUnreadMessageCount(),
      getFriendRequestCount(),
    ]).then(([inboundTradeCount, messageCount, friendRequestCount]) => {
      setNotificationCount({
        messages: messageCount,
        friendRequests: friendRequestCount,
        trades: inboundTradeCount,
      })
    })
  }, [userId]);

  return {
    userId,
    username,
    isAuthenticated,
    isPending,

    robux,
    tix,

    notificationCount,
  }
});

export default AuthenticationStore;

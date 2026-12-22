import React from "react";
import AuthenticationStore from "../../../stores/authentication";
import Link from "../../link";

// Второй ряд меню для темы Syntax (заменяет левый сайдбар).
// Ссылки Downloads/Discord поправь под свои реальные адреса.
const SyntaxSubNav = () => {
  const auth = AuthenticationStore.useContainer();
  if (!auth.isAuthenticated) return null;
  const friendRequests = auth.notificationCount && auth.notificationCount.friendRequests;
  const messages = auth.notificationCount && auth.notificationCount.messages;
  const trades = auth.notificationCount && auth.notificationCount.trades;

  const entries = [
    { name: 'Profile', url: `/users/${auth.userId}/profile` },
    { name: 'Friends', url: `/users/${auth.userId}/friends`, count: friendRequests },
    { name: 'Users', url: '/search/users' },
    { name: 'Avatar', url: '/My/Character.aspx' },
    { name: 'Messages', url: '/My/Messages', count: messages },
    { name: 'Groups', url: '/My/Groups.aspx' },
    { name: 'Trades', url: '/My/Trades.aspx', count: trades },
    { name: 'Downloads', url: '/download' },
    { name: 'Discord', url: 'https://discord.gg/syntax', external: true },
  ];

  return <div className='syn-subnav'>
    <div className='syn-subnav-inner'>
      {entries.map(e => <span key={e.name} className='syn-subnav-item'>
        {e.external
          ? <a href={e.url} target='_blank' rel='noreferrer'>{e.name}</a>
          : <Link href={e.url}><a>{e.name}</a></Link>}
        {e.count ? <span className='syn-badge'>{e.count > 99 ? '99+' : e.count}</span> : null}
      </span>)}
    </div>
  </div>
}

export default SyntaxSubNav;

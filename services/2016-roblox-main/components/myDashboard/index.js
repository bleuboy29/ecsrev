import React, { useEffect, useState } from "react";
import { createUseStyles } from "react-jss";
import { getFriends } from "../../services/friends";
import { getMembershipType } from "../../services/users";
import AuthenticationStore from "../../stores/authentication";
import AdSkyscraper from "../ad/adSkyscraper"
import useCardStyles from "../userProfile/styles/card";
import DashboardStore from "./stores/dashboardStore";

const useStyles = createUseStyles({
  container: {
    maxWidth: '1200px!Important',
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'nowrap',
    gap: '16px',
    padding: '12px 0',
  },
  avatarCircle: {
    flex: '0 0 auto',
    width: '28vw',
    minWidth: '84px',
    maxWidth: '150px',
    aspectRatio: '1 / 1',
    borderRadius: '50%',
    background: 'white',
    border: '1px solid #c3c3c3',
    boxShadow: '0 -5px 20px rgba(25,25,25,0.15)',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
    transition: 'opacity 0.4s ease',
  },
  helloMessage: {
    margin: 0,
    minWidth: 0,
    fontWeight: 600,
    fontSize: 'clamp(22px, 6vw, 40px)',
    overflowWrap: 'anywhere',
    '@media(min-width: 980px)': {
      marginLeft: '20px',
    }
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '8px',
  },
  subHeader: {
    margin: 0,
    fontWeight: 300,
    fontSize: '24px',
    color: '#4a4a4a',
  },
  seeAll: {
    background: '#00a2ff',
    color: 'white !important',
    fontSize: '16px',
    lineHeight: '1.2',
    padding: '6px 28px',
    textDecoration: 'none',
    borderRadius: '3px',
    border: '1px solid #0092e6',
    boxShadow: 'inset 0 -2px 0 rgba(0,0,0,0.1), 0 1px 1px rgba(0,0,0,0.15)',
    '&:hover': {
      background: '#25b0ff',
    },
    '&:active': {
      background: '#0092e6',
      boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.25)',
    },
  },
  card: {
    boxShadow: '0 -5px 20px rgba(25,25,25,0.15)',
  },
  friendsCard: {
    background: 'white',
    boxShadow: '0 -5px 20px rgba(25,25,25,0.15)',
    padding: '20px 14px 14px',
  },
  friendRow: {
    display: 'flex',
    flexWrap: 'nowrap',
    overflowX: 'auto',
    gap: '12px',
  },
  friend: {
    flex: '0 0 auto',
    width: '112px',
    textAlign: 'center',
    textDecoration: 'none',
    color: '#4a4a4a !important',
  },
  friendAvatar: {
    width: '112px',
    height: '112px',
    borderRadius: '50%',
    background: 'white',
    border: '1px solid #e3e3e3',
    boxShadow: '0 2px 6px rgba(25,25,25,0.2)',
    overflow: 'hidden',
    marginBottom: '8px',
  },
  friendName: {
    fontSize: '16px',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  mainBody: {
    background: '#e3e3e3',
  },
});

const categories = ['Continue Playing', 'Recommended'];

const MyDashboard = props => {
  const s = useStyles();
  const cardStyles = useCardStyles();
  const auth = AuthenticationStore.useContainer();
  const { friends, setFriends } = DashboardStore.useContainer();
  const [avatarVisible, setAvatarVisible] = useState(false);
  const [bcLevel, setBcLevel] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setAvatarVisible(true), 1000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!auth.userId) return;
    getMembershipType({ userId: auth.userId }).then(setBcLevel).catch(() => {});
  }, [auth.userId]);

  useEffect(() => {
    if (!auth.userId) return;
    getFriends({
      userId: auth.userId,
    }).then(d => {
      if (Array.isArray(d) && d.length > 0) {
        setFriends(d);
      }
    }).catch(() => {});
  }, [auth.userId]);

  if (!auth.userId) return null;
  const list = Array.isArray(friends) ? friends : [];
  return <div className={'container ' + s.container}>
    <div className='row'>
      <div className='d-none d-lg-flex col-2'><AdSkyscraper context='dashboard-left' /></div>
      <div className={'col-12 col-lg-8 ' + s.mainBody}>
        <div className={s.headerRow}>
          <div className={s.avatarCircle}>
            <img
              className={s.avatarImage}
              src='/img/bacon.png'
              alt={auth.username}
              style={{ opacity: avatarVisible ? 1 : 0 }}
            />
          </div>
          <h3 className={s.helloMessage}>Hello, {auth.username}! {bcLevel > 0 && <span className={bcLevel === 2 ? 'icon-tbc' : bcLevel === 3 ? 'icon-obc' : 'icon-bc'} />}</h3>
        </div>

        <div className='mt-4'>
          <div className={s.sectionHeader}>
            <h3 className={s.subHeader}>Friends ({list.length})</h3>
            <a className={s.seeAll} href={`/users/${auth.userId}/friends`}>See All</a>
          </div>
          <div className={s.friendsCard}>
            {list.length === 0 ? <div>No friends yet</div> : <div className={s.friendRow}>
              {list.map(v => {
                const name = v.name || v.username || v.displayName || 'User';
                return <a key={v.id} className={s.friend} href={`/users/${v.id}/profile`}>
                  <div className={s.friendAvatar}>
                    <img className={s.avatarImage} src='/img/bacon.png' alt={name} />
                  </div>
                  <div className={s.friendName}>{name}</div>
                </a>
              })}
            </div>}
          </div>
        </div>

        {categories.map(title => <div className='mt-4' key={title}>
          <div className={s.sectionHeader}>
            <h3 className={s.subHeader}>{title}</h3>
            <a className={s.seeAll} href='/games'>See All</a>
          </div>
          <div className={'card p-3 ' + s.card}>No games yet</div>
        </div>)}

        <div className='row mt-4'>
          <div className='col-12 col-md-6'>
            <div className={cardStyles.card}>
              <div className='p-2'>
                <h3 className={s.subHeader}>MY FEED</h3>
                <p>Nothing here yet</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className='d-none d-lg-flex col-2'><AdSkyscraper context='dashboard-right'></AdSkyscraper></div>
    </div>
  </div>
}

export default MyDashboard;

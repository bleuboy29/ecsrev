import React, { useEffect, useState } from "react";
import { createUseStyles } from "react-jss";
import { getFriends } from "../../services/friends";
import AuthenticationStore from "../../stores/authentication";
import AdSkyscraper from "../ad/adSkyscraper"
import useCardStyles from "../userProfile/styles/card";
import FriendEntry from "./components/friendEntry";
import DashboardStore from "./stores/dashboardStore";

const useStyles = createUseStyles({
  container: {
    maxWidth: '1200px!Important',
  },
  // шапка: аватар + приветствие, на телефоне тоже в одну строку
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
  subHeader: {
    fontWeight: 300,
    fontSize: '24px',
    color: '#4a4a4a',
  },
  card: {
    boxShadow: '0 -5px 20px rgba(25,25,25,0.15)',
  },
  friendRow: {
    flexFlow: 'row',
    marginRight: '-7px',
    overflow: 'auto',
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

  // сначала пустой круг, через 1 секунду появляется бекон
  useEffect(() => {
    const t = setTimeout(() => setAvatarVisible(true), 1000);
    return () => clearTimeout(t);
  }, []);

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
          <h3 className={s.helloMessage}>Hello, {auth.username}!</h3>
        </div>
        {friends && <div className='row mt-4'>
          <div className='col-12'>
            <h3 className={s.subHeader}>Friends ({friends.length})</h3>
            <div className={'card pt-3 pb-3 ps-3 pe-2 ' + s.card}>
              <div className={'row ' + s.friendRow}>
                {friends.map(v => <FriendEntry key={v.id} {...v} />)}
              </div>
            </div>
          </div>
        </div>
        }
        {categories.map(title => <div className='row mt-4' key={title}>
          <div className='col-12'>
            <h3 className={s.subHeader}>{title}</h3>
            <div className={'card p-3 ' + s.card}>No games yet</div>
          </div>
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

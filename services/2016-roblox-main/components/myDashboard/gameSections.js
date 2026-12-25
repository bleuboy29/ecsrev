import React, { useEffect, useState } from "react";
import { createUseStyles } from "react-jss";
import { getGameList, getGameSorts } from "../../services/games";
import { multiGetUniverseIcons } from "../../services/thumbnails";
import SmallGameCard from "../smallGameCard";
import { getTheme, themeType } from "../../services/theme";
import { is2021 } from "../../services/siteYear";

const useStyles = createUseStyles({
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' },
  title: { margin: 0, fontWeight: 300, fontSize: '24px', color: 'var(--syn-text, #4a4a4a)' },
  seeAll: {
    background: '#00a2ff', color: 'white !important', fontSize: '16px', padding: '6px 28px',
    borderRadius: '3px', border: '1px solid #0092e6', textDecoration: 'none',
  },
  row: { display: 'flex', flexWrap: 'wrap', gap: '10px' },
  gameCard: { width: '150px' },
  empty: { background: 'var(--syn-card, white)', borderRadius: 'var(--syn-radius, 0)', boxShadow: '0 -5px 20px rgba(25,25,25,0.15)' },
});

// written by BrowserClient2019 every time a game is opened
const getRecentIds = () => {
  try {
    const ids = JSON.parse(localStorage.getItem('sx_recent'));
    return Array.isArray(ids) ? ids : [];
  } catch (e) {
    return [];
  }
};

const GameSections = () => {
  const s = useStyles();
  const [games, setGames] = useState(null);
  const [icons, setIcons] = useState({});

  useEffect(() => {
    // same source as the /games page
    getGameSorts({ gameSortsContext: 'GamesDefaultSorts' })
      .then(d => Promise.all(d.sorts.map(sort =>
        getGameList({ sortToken: sort.token, limit: 100, keyword: '' }).then(r => r.games))))
      .then(lists => {
        const unique = {};
        lists.forEach(list => list.forEach(g => { unique[g.universeId] = g; }));
        const all = Object.values(unique);
        setGames(all);
        if (!all.length) return;
        multiGetUniverseIcons({ universeIds: all.map(g => g.universeId), size: '150x150' }).then(result => {
          const map = {};
          result.forEach(i => { map[i.targetId] = i.imageUrl; });
          setIcons(map);
        });
      })
      .catch(() => setGames([]));
  }, []);

  const recent = getRecentIds()
    .map(id => (games || []).find(g => g.placeId === id))
    .filter(Boolean);

  const section = (title, list, emptyText) => <div className='mt-4'>
    <div className={s.header}>
      <h3 className={s.title + ' home-subheader'}>{title}</h3>
      <a className={s.seeAll + ' home-seeall'} href='/games'>See All{is2021(getTheme(), themeType) ? ' \u2192' : ''}</a>
    </div>
    {list.length === 0
      ? <div className={'card p-3 ' + s.empty}>{games === null ? 'Loading...' : emptyText}</div>
      : <div className={s.row}>
        {list.slice(0, 6).map(g => <SmallGameCard
          key={g.universeId}
          className={s.gameCard}
          placeId={g.placeId}
          creatorId={g.creatorId}
          creatorType={g.creatorType}
          creatorName={g.creatorName}
          iconUrl={icons[g.universeId]}
          likes={g.totalUpVotes}
          dislikes={g.totalDownVotes}
          name={g.name}
          playerCount={g.playerCount}
        />)}
      </div>}
  </div>;

  return <>
    {section(is2021(getTheme(), themeType) ? 'Recent' : 'Continue Playing', recent, 'No games yet')}
    {section('Recommended', games || [], 'No games yet')}
  </>;
};

export default GameSections;

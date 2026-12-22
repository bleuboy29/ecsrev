import { useEffect, useState } from "react";
import { createUseStyles } from "react-jss";
import {getGroupGames, getUserGames} from "../../../../services/games";
import AuthenticationStore from "../../../../stores/authentication";
import useButtonStyles from "../../../../styles/buttonStyles";
import ActionButton from "../../../actionButton";
import AssetList from "../assetList";
import request, { getFullUrl } from "../../../../lib/request";

const useStyles = createUseStyles({

});

const MAX_GAMES = 10;

const GamesSubPage = props => {
  const s = useStyles();
  const buttonStyles = useButtonStyles();
  const [games, setGames] = useState(null);
  const [activeOnly, setActiveOnly] = useState(false);
  const auth = AuthenticationStore.useContainer();

  useEffect(() => {
    setGames(null);

    if (props.groupId) {
      getGroupGames({
        groupId: props.groupId,
        cursor: '',
      }).then(data => setGames(data));
    }else if (auth.userId) {
      getUserGames({
        userId: auth.userId,
        cursor: '',
      }).then(data => setGames(data));
    }
  }, [auth.userId, props.groupId]);

  const createGame = async () => {
    try {
      await request('POST', getFullUrl('develop', '/v1/universes/create'), {});
      setGames(null);
      setGames(await getUserGames({ userId: auth.userId, cursor: '' }));
      // через 5 сек Verification.png заменяется на Rendered-картинку
      setTimeout(() => window.location.reload(), 5200);
    } catch (e) {
      alert(e.response?.data?.errors?.[0]?.message || e.message);
    }
  };

  return <div className='row'>
    <div className='col-12'>
      <ActionButton className={buttonStyles.buyButton + ' w-auto ms-0'} label='Create New Game' onClick={createGame}/>
      <div className='d-flex justify-content-between align-items-end mt-2'>
        <div className='d-flex align-items-baseline'>
          <h2 className='mb-0'>Games</h2>
          {games && !props.groupId ? <span className='text-muted ms-3'>{games.data.length} of {MAX_GAMES} slots used</span> : null}
        </div>
        {!props.groupId ? <div className='text-end'>
          <div>
            <b>Created by:</b>
            <select className='ms-1' defaultValue='me' style={{minWidth: 190}}>
              <option value='me'>Me</option>
            </select>
          </div>
          <label className='mt-1' style={{fontSize: 14}}>
            <input type='checkbox' className='me-1' checked={activeOnly} onChange={e => setActiveOnly(e.target.checked)}/>
            Show Active Only
          </label>
        </div> : null}
      </div>
      {
        games ? (games.data.length === 0 ? <p className='mt-4'>You haven't created any games.</p> : <AssetList assets={games.data.filter(v => !activeOnly || v.isPublic).map(v => {
          return {
            assetId: v.rootPlace.id,
            assetType: 9,
            name: v.name,
            universeId: v.id,

            // todo:
            isPublic: v.isPublic !== false,

          }
        })}/>) : null
      }
    </div>
  </div>
}

export default GamesSubPage;

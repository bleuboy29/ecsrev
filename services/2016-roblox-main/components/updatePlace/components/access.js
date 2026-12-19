import updatePlaceStore from "../stores/updatePlaceStore";
import {useEffect, useState} from "react";
import ActionButton from "../../actionButton";
import useButtonStyles from "../../../styles/buttonStyles";
import {setUniverseMaxPlayers} from "../../../services/develop";
import request, {getFullUrl} from "../../../lib/request";

const Access = props => {
  const s = useButtonStyles();
  const store = updatePlaceStore.useContainer();
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [isPublic, setIsPublic] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const resetForm = () => {
    if (!store.details) return;
    setFeedback(null);
    setMaxPlayers(store.details.maxPlayerCount);
    setIsPublic(!!store.details.isPublic);
  }

  const save = () => {
    store.setLocked(true);
    setFeedback(null);
    Promise.all([
      setUniverseMaxPlayers({
        universeId: store.details.universeId,
        maxPlayers: maxPlayers,
      }),
      request('PATCH', getFullUrl('develop', `/v1/universes/${store.details.universeId}`), {isPublic}),
    ]).then(() => {
      window.location.reload();
    }).catch(e => {
      store.setLocked(false);
      setFeedback(e.message);
    })
  }

  useEffect(() => {
    resetForm();
  }, [store.details]);

  return <div className='row mt-4'>
    <div className='col-12'>
      <h2 className='fw-200f mb-4'>Access</h2>
      {
        feedback ? <p className='text-danger'>{feedback}</p> : null
      }
      <div>
        <p className='fw-bold'>Maximum Visitor Count:</p>
        <select value={maxPlayers} className='br-none border-1 border-secondary pe-2' onChange={v => {
          setMaxPlayers(parseInt(v.currentTarget.value, 10));
        }}>
          {[... new Array(11)].map((_, i) => {
            return <option value={i+10} key={i}>{i+10}</option>
          })}
        </select>
      </div>

      <div className='mt-4'>
        <p className='fw-bold mb-1'>Visibility:</p>
        <label>
          <input type='checkbox' checked={isPublic} onChange={e => setIsPublic(e.target.checked)} /> Public
          (shown in Games and in your profile Creations)
        </label>
      </div>

      <div className='mt-4'>
        <div className='d-inline-block'>
          <ActionButton disabled={store.locked} className={s.normal + ' ' + s.continueButton} label='Save' onClick={save} />
        </div>
        <div className='d-inline-block ms-4'>

          <ActionButton disabled={store.locked} className={s.normal + ' ' + s.cancelButton} label='Cancel' onClick={() => {
            resetForm();
          }} />
        </div>
      </div>
    </div>
  </div>
}

export default Access;

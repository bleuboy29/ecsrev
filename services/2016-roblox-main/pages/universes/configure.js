import { useEffect, useState } from "react";
import { useRouter } from "next/dist/client/router";
import request, { getFullUrl } from "../../lib/request";
import ActionButton from "../../components/actionButton";

const ConfigureUniverse = () => {
  const router = useRouter();
  const id = router.query.id;
  const [g, setG] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!id) return;
    request('GET', getFullUrl('develop', `/v1/universes/${id}`))
      .then(r => setG(r.data))
      .catch(() => setMsg('Game not found'));
  }, [id]);

  const save = async () => {
    try {
      await request('PATCH', getFullUrl('develop', `/v1/universes/${id}`), g);
      setMsg('Saved!');
    } catch (e) {
      setMsg('Error: ' + e.message);
    }
  };

  if (!g) return <div className='container'><p className='mt-4'>{msg || 'Loading...'}</p></div>;

  return <div className='container'>
    <h2 className='mt-3'>Configure Game</h2>
    <div className='row'>
      <div className='col-6'>
        <label className='mt-2'>Name</label>
        <input className='form-control' value={g.name} maxLength={50}
          onChange={e => setG({ ...g, name: e.target.value })}/>
        <label className='mt-2'>Description</label>
        <textarea className='form-control' rows={5} value={g.description}
          onChange={e => setG({ ...g, description: e.target.value })}/>
        <label className='mt-2'>Max players</label>
        <input className='form-control' type='number' min={1} max={100} value={g.maxPlayers}
          onChange={e => setG({ ...g, maxPlayers: Number(e.target.value) })}/>
        <label className='mt-3'>
          <input type='checkbox' checked={g.isPublic}
            onChange={e => setG({ ...g, isPublic: e.target.checked })}/> Public
        </label>
        <ActionButton label='Save' onClick={save} divClassName='mt-3'/>
        <p className='mt-2'>{msg}</p>
      </div>
    </div>
  </div>;
};

ConfigureUniverse.getInitialProps = () => ({ title: 'Configure Game - ROBLOX' });

export default ConfigureUniverse;

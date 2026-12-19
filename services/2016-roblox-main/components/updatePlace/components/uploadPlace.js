import updatePlaceStore from "../stores/updatePlaceStore";
import {useRef, useState} from "react";
import ActionButton from "../../actionButton";
import useButtonStyles from "../../../styles/buttonStyles";
import request, {getFullUrl} from "../../../lib/request";

const MAX_BYTES = 3 * 1024 * 1024;

const readBase64 = file => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = () => reject(new Error('Could not read file'));
  r.readAsDataURL(file);
});

const UploadPlace = props => {
  const store = updatePlaceStore.useContainer();
  const fileRef = useRef(null);
  const s = useButtonStyles();
  const [feedback, setFeedback] = useState(null);
  const [ok, setOk] = useState(false);

  const uploadPlace = async () => {
    const file = fileRef.current && fileRef.current.files[0];
    setOk(false);
    if (!file) return setFeedback('Choose a .rbxl file first');
    if (!/\.(rbxl|rbxlx)$/i.test(file.name)) return setFeedback('Only .rbxl or .rbxlx files are allowed');
    if (file.size > MAX_BYTES) return setFeedback('File is larger than 3 MB');
    store.setLocked(true);
    setFeedback(null);
    try {
      const data = await readBase64(file);
      await request('POST', getFullUrl('develop', `/v1/places/${store.placeId}/upload`), {fileName: file.name, data});
      setOk(true);
    } catch (e) {
      setFeedback(e.response?.data?.errors?.[0]?.message || e.message);
    }
    store.setLocked(false);
  }

  return <div className='row mt-4'>
    <div className='col-12'>
      <h2 className='fw-bolder mb-4'>Upload Place</h2>
      {feedback ? <p className='mb-0 text-danger'>{feedback}</p> : null}
      {ok ? <p className='mb-0 text-success'>Uploaded!</p> : null}
    </div>
    <div className='col-6'>
      {store.details && store.details.rbxlName ? <p className='mb-0'>Current file: {store.details.rbxlName}</p> : null}
      <p className='mb-0 fw-bold mt-2'>RBXL File (max 3 MB):</p>
      <input ref={fileRef} type='file' accept='.rbxl,.rbxlx' />
      <div className='mt-4'>
        <div className='d-inline-block'>
          <ActionButton disabled={store.locked} className={s.normal + ' ' + s.continueButton} label='Upload' onClick={uploadPlace} />
        </div>
      </div>
    </div>
  </div>
}

export default UploadPlace;

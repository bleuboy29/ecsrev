import updatePlaceStore from "../stores/updatePlaceStore";
import {useEffect, useRef, useState} from "react";
import ActionButton from "../../actionButton";
import useButtonStyles from "../../../styles/buttonStyles";
import request, {getFullUrl} from "../../../lib/request";
import {multiGetUniverseIcons} from "../../../services/thumbnails";

// обрезает картинку до квадрата 420x420 и превращает в data URL
const toDataUrl = file => new Promise((resolve, reject) => {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 420;
    c.height = 420;
    const size = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 420, 420);
    URL.revokeObjectURL(url);
    resolve(c.toDataURL('image/jpeg', 0.85));
  };
  img.onerror = () => reject(new Error('This file is not an image'));
  img.src = url;
});

const Icon = props => {
  const store = updatePlaceStore.useContainer();
  const s = useButtonStyles();
  const fileRef = useRef(null);
  const [icon, setIcon] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!store.details) return;
    multiGetUniverseIcons({universeIds: [store.details.universeId], size: '420x420'}).then(img => {
      if (img.length && img[0].imageUrl) {
        setIcon(img[0].imageUrl);
      }
    })
  }, [store.details]);

  const save = async () => {
    const file = fileRef.current && fileRef.current.files[0];
    if (!file) {
      setFeedback('Choose an image first');
      return;
    }
    store.setLocked(true);
    setFeedback(null);
    try {
      const image = await toDataUrl(file);
      await request('POST', getFullUrl('develop', `/v1/places/${store.placeId}/icon`), {image});
      window.location.reload();
    } catch (e) {
      store.setLocked(false);
      setFeedback(e.response?.data?.errors?.[0]?.message || e.message);
    }
  }

  return <div className='row mt-4'>
    <div className='col-12'>
      <h2 className='fw-bolder mb-4'>Game Icon</h2>
      {feedback ? <p className='mb-2 text-danger'>{feedback}</p> : null}
    </div>
    <div className='col-6'>
      <img className='w-100 mx-auto d-block' src={icon || '/img/placeholder.png'} alt='Your game icon' />
    </div>
    <div className='col-6'>
      <p className='mb-0 fw-bold'>Upload new icon (PNG, JPG or WEBP):</p>
      <input ref={fileRef} type='file' accept='image/png,image/jpeg,image/webp' />
      <div className='mt-4'>
        <ActionButton disabled={store.locked} className={s.normal + ' ' + s.continueButton} label='Save' onClick={save} />
      </div>
    </div>
  </div>
}

export default Icon;

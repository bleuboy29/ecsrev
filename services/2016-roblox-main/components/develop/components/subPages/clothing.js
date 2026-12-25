import React, { useEffect, useRef, useState } from "react";
import { createUseStyles } from "react-jss";
import { getBaseUrl, getFullUrl } from "../../../../lib/request";
import { getCreatedItems, uploadAsset } from "../../../../services/develop";
import AuthenticationStore from "../../../../stores/authentication";
import ActionButton from "../../../actionButton";
import AssetList from "../assetList";

const detailsMap = {
  2: {
    name: 'T-Shirt',
    namePlural: 'T-Shirts',
    title: 'a T-Shirt',
    templateUrl: '',
    fileLabel: 'image',
  },
  11: {
    name: 'Shirt',
    namePlural: 'Shirts',
    title: 'a Shirt',
    templateUrl: `${getFullUrl('rbxcdn', `/static/images/Template-Shirts-R15_07262019.png`)}`,
    fileLabel: 'image',
  },
  12: {
    name: 'Pants',
    namePlural: 'pants',
    title: 'Pants',
    templateUrl: `${getFullUrl('rbxcdn', `/static/images/Template-Shirts-R15_07262019.png`)}`,
    fileLabel: 'image',
  },
  3: {
    name: 'Audio',
    namePlural: 'audio',
    title: 'Audio',
    fileLabel: '.mp3 or .ogg file',
    subtext: `Audio uploads cost 350 Robux regardless of size, however this will change in the future. Audio uploads must be less than 7 minutes and smaller than 19.5 MB.`,
  },
  1: {
    name: 'Image',
    namePlural: 'images',
    title: 'Image',
    fileLabel: '.png or .jpeg',
  },
}

const CLOTHES = [2, 11, 12];

const dataUrl = file => new Promise((ok, bad) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => bad(new Error('Cannot read the file'));
  r.readAsDataURL(file);
});

const uploadClothing = async (assetType, name, file) => {
  if (!/^image\/(png|jpeg)$/.test(file.type)) throw new Error('Only PNG or JPG images are allowed');
  if (file.size > 1500000) throw new Error('Image must be under 1.5 MB');
  const url = await dataUrl(file);
  const size = await new Promise((ok, bad) => {
    const im = new Image();
    im.onload = () => ok([im.width, im.height]);
    im.onerror = () => bad(new Error('This is not an image'));
    im.src = url;
  });
  if (assetType !== 2 && (size[0] !== 585 || size[1] !== 559)) throw new Error('Use the 585x559 template');
  if (!window.__renderClothing) throw new Error('Renderer is not loaded, reload the page');
  const thumb = await window.__renderClothing(assetType, url);
  const res = await fetch('/api/develop-upload', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assetType, name, file: url.split(',')[1], thumb: thumb.split(',')[1] }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Upload failed: ' + res.status);
};

const useStyles = createUseStyles({
  subtext: {
    color: '#d2d2d2',
    fontSize: '14px',
    marginLeft: '8px',
  },
  inputItemName: {
    width: 'calc(100% - 200px)',
    marginLeft: '28px',
  },
})

const Clothing = props => {
  const { id, groupId } = props;
  const details = detailsMap[id];

  const auth = AuthenticationStore.useContainer();

  const [feedback, setFeedback] = useState(null);
  const [locked, setLocked] = useState(false);
  const [assetList, setAssetList] = useState(null);
  const nameRef = useRef(null);
  /**
   * @type {React.Ref<HTMLInputElement>}
   */
  const fileRef = useRef(null);

  const onSubmit = e => {
    e.preventDefault();
    if (locked) return;
    if (!fileRef.current.files.length) return setFeedback('You must select a file');
    if (!nameRef.current.value) return setFeedback('You must specify a name');
    let image = fileRef.current.files[0];
    if (image.size >= 8e+7) return setFeedback('The file is too large');
    if (image.size === 0) return setFeedback('The file is empty');

    setLocked(true);
    const job = CLOTHES.includes(id) ? uploadClothing(id, nameRef.current.value, image) : uploadAsset({
      name: nameRef.current.value,
      assetTypeId: id,
      file: image,
      groupId,
    });
    job.then(() => {
      window.location.reload();
    }).catch(e => {
      setFeedback(e.message);
      setLocked(false);
    })
  }

  useEffect(() => {
    setAssetList(null);
    if (!auth.userId && !groupId) return;
    if (CLOTHES.includes(id)) {
      fetch('/api/develop-upload?type=' + id, { credentials: 'same-origin' })
        .then(r => r.ok ? r.json() : { data: [] }).then(setAssetList);
      return;
    }
    getCreatedItems({
      limit: 100,
      cursor: '',
      assetType: id,
      groupId,
    }).then(d => {
      setAssetList(d);
    });
  }, [auth.userId, id, groupId]);

  const s = useStyles();

  if (!details) return null;
  return <div className='row'>
    <div className='col-12'>
      <h2>Create {details.title} {!details.subtext ? <span className={s.subtext}>Don't know how? <a href='https://developer.roblox.com/articles/How-to-Make-Shirts-and-Pants-for-Roblox-Characters'>Click Here</a></span> : null}

      </h2>

      {details.subtext ? <p>{details.subtext}</p> : null}
    </div>
    <div className='col-12'>
      <div className='ms-4 me-4 mt-4'>
        {details.templateUrl ? <p>Did you use the template? If not, <a href={details.templateUrl}>download it here</a>.</p> : null}
        <p>Find your {details.fileLabel}: <input ref={fileRef} type='file' accept={CLOTHES.includes(id) ? 'image/png,image/jpeg' : undefined}/> {feedback && <span className='text-danger'>{feedback}</span>}</p>
        <p>{details.name} Name: <input ref={nameRef} type='text' className={s.inputItemName}/></p>
        <div className='float-left'>
          <ActionButton disabled={locked} label='Upload' onClick={onSubmit}/>
        </div>
      </div>
    </div>
    <div className='col-12 mt-4'>
      {assetList ? (
        assetList.data.length === 0 ?
          <p>You haven't created any {details.namePlural.toLowerCase()}.</p>
          : CLOTHES.includes(id) ? assetList.data.map(a => <p key={a.id}>
            <a href={'/catalog/' + a.id + '/item'}><img src={'/api/item-thumb?id=' + a.id} width='110' height='110' alt=''/> {a.name}</a>
          </p>) : <AssetList assets={assetList.data}/>
      ) : null}
    </div>
  </div>
}

export default Clothing;

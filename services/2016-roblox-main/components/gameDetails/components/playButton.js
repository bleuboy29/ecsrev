import { useState } from "react";
import { createUseStyles } from "react-jss";
import AuthenticationStore from "../../../stores/authentication";
import useButtonStyles from "../../../styles/buttonStyles";
import ActionButton from "../../actionButton";

const useStyles = createUseStyles({
  buttonWrapper: {
    width: '100%',
    maxWidth: '200px',
  },
  button: {
    width: '100%',
    paddingTop: '2px',
    paddingBottom: '4px',
  },
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0,0,0,0.5)',
    zIndex: 99999,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modal: {
    position: 'relative',
    background: '#fff',
    width: '500px',
    maxWidth: '92vw',
    padding: '40px 30px 30px',
    textAlign: 'center',
    boxShadow: '0 0 20px rgba(0,0,0,0.4)',
  },
  close: {
    position: 'absolute',
    top: '8px',
    right: '14px',
    fontSize: '30px',
    lineHeight: '30px',
    color: '#bbb',
    cursor: 'pointer',
    userSelect: 'none',
    '&:hover': { color: '#888' },
  },
  logo: {
    height: '40px',
    maxWidth: '80%',
    marginBottom: '24px',
  },
  title: {
    fontSize: '18px',
    color: '#333',
    marginBottom: '18px',
  },
  buttons: {
    display: 'flex',
    justifyContent: 'center',
    gap: '14px',
    flexWrap: 'wrap',
  },
  greenBtn: {
    background: '#02b757',
    color: '#fff',
    border: 'none',
    borderRadius: '3px',
    padding: '10px 20px',
    fontSize: '17px',
    fontWeight: 600,
    cursor: 'pointer',
    '&:hover': { background: '#029f4c' },
  },
})

/**
 * Play button
 * @param {{placeId: number}} props 
 * @returns 
 */
const PlayButton = props => {
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const auth = AuthenticationStore.useContainer();
  const s = useStyles();
  const buttonStyles = useButtonStyles();

  const onClick = e => {
    e && e.preventDefault && e.preventDefault();
    if (!auth.isAuthenticated) {
      window.location.href = '/Login';
      return
    }
    setOpen(true);
  }

  const play = path => {
    window.location.href = '/games/' + props.placeId + '/' + path + '/start';
  }

  return <div className='row'>
    <div className={'col-12 mx-auto ' + s.buttonWrapper}>
      {error && <p className='text-danger mb-1 mt-1'>{error}</p>}
      <ActionButton label='Play' className={s.button + ' ' + buttonStyles.buyButton} onClick={onClick}></ActionButton>
    </div>
    {open && <div className={s.overlay} onClick={() => setOpen(false)}>
      <div className={s.modal} onClick={e => e.stopPropagation()}>
        <span className={s.close} onClick={() => setOpen(false)}>×</span>
        <img className={s.logo} src='/img/roblox_logo.svg' alt='Roblox' />
        <div className={s.title}>How do you want to play?</div>
        <div className={s.buttons}>
          <button className={s.greenBtn} onClick={() => play('BrowserClient')}>Play in browser 2015</button>
          <button className={s.greenBtn} onClick={() => play('BrowserClient2019')}>Play in browser 2019</button>
        </div>
      </div>
    </div>}
  </div>
}

export default PlayButton;

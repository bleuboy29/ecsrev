import { createUseStyles } from "react-jss";
import CreatorLink from "../../creatorLink";
import PlayerImage from "../../playerImage";

const useStyles = createUseStyles({
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  avatar: {
    flex: '0 0 auto',
    width: '64px',
    height: '64px',
    borderRadius: '50%',
    overflow: 'hidden',
    border: '1px solid #c3c3c3',
    background: 'white',
    // перебиваем стиль самой картинки (она по умолчанию растягивается на всю колонку)
    position: 'relative',
    '& img': {
      position: 'absolute !important',
      top: '0 !important',
      left: '0 !important',
      width: '100% !important',
      height: '100% !important',
      maxWidth: 'none !important',
      margin: '0 !important',
      objectFit: 'cover !important',
      objectPosition: 'center !important',
      display: 'block !important',
    },
  },
  text: {
    minWidth: 0,
  },
});

const BuilderDetails = props => {
  const s = useStyles();
  const { creatorId, creatorType, creatorName } = props;

  return <div className={s.row}>
    <div className={s.avatar}>
      {
        creatorType === 'User' ? <PlayerImage name={creatorName} id={creatorId}></PlayerImage> : null
      }
    </div>
    <div className={s.text}>
      <p className='mb-0 fw-600 lighten-2 font-size-15'>Builder:</p>
      <p className='mb-0 fw-500 font-size-18'><CreatorLink id={creatorId} name={creatorName} type={creatorType}></CreatorLink></p>
      {/* TODO: Creator join date (if user), or group creation date (if group) */}
    </div>
  </div>
}

export default BuilderDetails;

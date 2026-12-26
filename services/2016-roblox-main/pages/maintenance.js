// services/2016-roblox-main/pages/maintenance.js
export default function Maintenance() {
  return <main className='mt'>
    <img src='/img/syntax-logo.png' alt='Syntax logo' />
    <h1>We’ll Be Back Soon</h1>
    <p>Thanks for your patience.</p>
    <p>We are working to get back online as soon as possible.</p>
    <p className='status'>Please visit our <a href='https://discord.com/invite/uWRrJWCNQR' target='_blank' rel='noopener noreferrer'>status page</a> for more information.</p>
    <a className='privacy' href='/privacy'>Privacy Policy</a>
    <style jsx>{`
      @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap');
      .mt { position: fixed; inset: 0; z-index: 2147483647; overflow: auto; display: flex; flex-direction: column; align-items: center;
        justify-content: center; padding: 40px 16px 90px; text-align: center; color: #fff; font-family: Montserrat, Arial, sans-serif;
        background: #17181c url(/img/privacy-bg.png) center / cover; }
      img { width: 250px; max-width: 70%; }
      h1 { color: #fff; font-size: clamp(28px, 3vw, 36px); font-weight: 700; margin: 70px 0 30px; }
      p { margin: 0 0 14px; font-size: 17px; }
      .status { margin-top: 90px; }
      a { color: #fff; text-decoration: underline; }
      a:hover { color: #d0d1d4; }
      .privacy { position: absolute; bottom: 40px; }
    `}</style>
  </main>;
}

export async function getStaticProps() {
  return { props: { title: 'Maintenance - Syntax' } };
}

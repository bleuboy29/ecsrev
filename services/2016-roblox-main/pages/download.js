// services/2016-roblox-main/pages/download.js
import { useState } from 'react';
import Head from 'next/head';

// Вставьте ссылку, когда клиент будет готов. Пустая строка = "Coming soon".
const DEVICES = [
  { name: 'iOS', icon: 'apple', url: '' },
  { name: 'Android', icon: 'android', url: '' },
  { name: 'Windows', icon: 'windows', url: '/setup/version-syntax0ne16-RobloxApp.zip' },
  { name: 'Mac', icon: 'apple', url: '' },
  { name: 'Linux', icon: 'linux', url: '' },
];

export default function DownloadPage() {
  const [soon, setSoon] = useState('');
  return <main className='dl'>
    <Head>
      <link rel='stylesheet' href='https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css' />
    </Head>
    <header>
      <img src='/img/syntax-logo.png' alt='Syntax logo' />
      <h1>Download Syntax</h1>
      <p>Choose your device</p>
      <div className='devices'>
        {DEVICES.map(d => <a key={d.name} href={d.url || '#'} onClick={e => {
          if (!d.url) { e.preventDefault(); setSoon(d.name); } else setSoon('');
        }}>
          <i className={'fab fa-' + d.icon} aria-hidden='true' />
          <span>{d.name}</span>
        </a>)}
      </div>
      <p className='soon' role='status'>{soon && soon + ' is coming soon'}</p>
    </header>
    <style jsx>{`
      @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700&display=swap');
      .dl { min-height: 100vh; background: #f2f4f5; font-family: Montserrat, Arial, sans-serif; }
      header { text-align: center; color: #fff; padding: 55px 16px 75px; background: #17181c url(/img/privacy-bg.png) center / cover;
        clip-path: polygon(0 0, 100% 0, 100% 100%, 0 89%); }
      img { width: 220px; max-width: 70%; }
      h1 { font-size: clamp(30px, 4vw, 52px); font-weight: 700; color: #fff; margin: 30px 0 12px; }
      p { font-size: 20px; color: #d0d1d4; margin: 0; }
      .devices { display: flex; flex-wrap: wrap; justify-content: center; gap: 30px; margin-top: 55px; }
      a { width: 130px; color: #dcdde0; text-decoration: none; }
      a:hover, a:focus-visible { color: #fff; }
      i { display: block; font-size: 68px; margin-bottom: 18px; }
      span { font-size: 19px; }
      .soon { min-height: 28px; margin-top: 24px; font-size: 16px; }
    `}</style>
  </main>;
}

export async function getStaticProps() {
  return { props: { title: 'Download - Syntax' } };
}

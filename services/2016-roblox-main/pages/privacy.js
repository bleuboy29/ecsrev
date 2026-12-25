// services/2016-roblox-main/pages/privacy.js
const ITEMS = [
  ['If all you do is visit the website', ', we add nothing about you to our database. Like any website, our hosting provider technically receives your IP address and browser details to deliver the page.'],
  ['If you create an account', ', we store your username, your password as a bcrypt hash (never as readable text), and the account data created with it.'],
  ['If you register or log in on the website', ', your IP address is turned into a keyed hash. Our database stores that hash, not your real IP. It is used to limit spam, find alt accounts and enforce IP bans.'],
  ['If you use the chat', ', your messages are saved with your chat name and IP hash.'],
  ['You do not need Discord', '. No linked Discord account is required to create a Syntax account.'],
];

export default function Privacy() {
  return <main className='pv'>
    <header>
      <img src='/img/syntax-logo.png' alt='Syntax logo' />
      <h1>Privacy Information</h1>
      <div>Last Updated: December 25th, 2026</div>
    </header>
    <div className='wrap'>
      <nav>
        <a className='active' href='#privacy'>Privacy Information<small>December 25th, 2026</small></a>
        <a href='#contact'>Contact</a>
        <a href='#deletion'>Account Deletion</a>
      </nav>
      <div className='body' id='privacy'>
        <p className='intro'>Here’s a list of the type of data we store, as well as how you can delete it.</p>
        <ol>
          {ITEMS.map(([bold, rest], i) => <li key={bold}><b className='num'>{'0' + (i + 1)}</b><p><strong>{bold}</strong>{rest}</p></li>)}
        </ol>
        <p className='para'>Information you type into the website, such as descriptions, is saved. Cookies keep you logged in. Administrators can see IP hashes and which accounts share one.</p>
        <p className='para' id='contact'>Want proof? Contact an administrator and they can show you your own account record in the database or admin panel. We will not screenshot the whole database or panel, to keep other players safe.</p>
        <p className='para' id='deletion'>To delete your account and its data, contact an administrator.</p>
      </div>
    </div>
    <style jsx>{`
      @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;700&display=swap');
      .pv { min-height: 100vh; padding-bottom: 60px; color: #3b3d40; font-family: Montserrat, Arial, sans-serif; background: #f2f4f5; }
      header { text-align: center; color: #fff; padding: 45px 16px 80px; background: #17181c url(/img/privacy-bg.png) center / cover;
        clip-path: polygon(0 0, 100% 0, 100% 100%, 0 87%); }
      header img { width: 240px; max-width: 70%; }
      header h1 { font-size: clamp(28px, 3vw, 40px); font-weight: 700; margin: 24px 0 10px; color: #fff; }
      header div { font-size: 16px; color: #d0d1d4; }
      .wrap { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: center; gap: 40px; padding: 24px 16px; }
      nav { width: 200px; background: #fff; }
      nav a { display: block; padding: 10px 16px !important; color: #55585c; font-size: 15px; font-weight: 500; border-left: 4px solid transparent; }
      nav a.active { box-shadow: inset 4px 0 #333; color: #222; }
      nav small { display: block; font-size: 12px; font-weight: 400; }
      .body { flex: 1 1 320px; max-width: 680px; font-size: 15px; line-height: 1.4; }
      .intro { font-size: 17px; padding-bottom: 14px; border-bottom: 1px solid #d5d8db; margin: 0; }
      ol { list-style: none; margin: 0 0 30px; padding: 0; }
      li { display: flex; gap: 28px; padding: 18px 0; border-bottom: 1px solid #d5d8db; }
      li p { margin: 0; }
      .num { font-size: 22px; color: #9a9da0; min-width: 32px; }
      .para { margin-bottom: 26px; line-height: 1.65; }
    `}</style>
  </main>;
}

export async function getStaticProps() {
  return { props: { title: 'Privacy - Syntax' } };
}

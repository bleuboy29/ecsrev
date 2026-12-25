// services/2016-roblox-main/pages/privacy.js
const ITEMS = [
  ['If all you do is visit the website', ', we add nothing about you to our database. Like any website, our hosting provider technically receives your IP address and browser details to deliver the page.'],
  ['If you create an account', ', we store your username, your password as a bcrypt hash (never as readable text), and the account data created with it.'],
  ['If you register or log in on the website', ', your IP address is turned into a keyed hash. Our database stores that hash, not your real IP. It is used to limit spam, find alt accounts and enforce IP bans.'],
  ['If you use the chat', ', your messages are saved with your chat name and IP hash.'],
  ['You do not need Discord', '. No linked Discord account is required to create a Syntax account.'],
];
const COLORS = ['#8b1e2d', '#f5b73b', '#55c95a', '#3f7ff0'];

export default function Privacy() {
  return <main className='pv'>
    <div className='lights' aria-hidden='true'>
      {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ background: COLORS[i % 4], marginTop: i % 3 * 5 }} />)}
    </div>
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
      .pv { min-height: 100vh; padding-bottom: 60px; color: #3b3d40; font-family: Montserrat, Arial, sans-serif; background-color: #f2f4f5;
        background-image: radial-gradient(circle, #cfd5da 3px, transparent 4px), radial-gradient(circle, #d8dde1 2px, transparent 3px);
        background-size: 230px 190px, 150px 170px; background-position: 20px 40px, 90px 100px; }
      .lights { display: flex; justify-content: space-around; border-top: 3px solid #5b9fd0; overflow: hidden; height: 60px; }
      .lights i { width: 18px; height: 30px; border-radius: 50%; border-top: 8px solid #3c86bd; }
      .wrap { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: center; gap: 60px; padding: 30px 16px; }
      nav { width: 262px; background: #fff; }
      nav a { display: block; padding: 14px 22px; color: #55585c; font-size: 20px; font-weight: 500; border-left: 4px solid transparent; }
      nav a.active { border-left-color: #333; color: #222; }
      nav small { display: block; font-size: 15px; font-weight: 400; }
      .body { flex: 1 1 320px; max-width: 890px; font-size: 20px; line-height: 1.4; }
      .intro { font-size: 23px; padding-bottom: 20px; border-bottom: 1px solid #d5d8db; margin: 0; }
      ol { list-style: none; margin: 0 0 30px; padding: 0; }
      li { display: flex; gap: 40px; padding: 26px 0; border-bottom: 1px solid #d5d8db; }
      li p { margin: 0; }
      .num { font-size: 30px; color: #9a9da0; min-width: 40px; }
      .para { margin-bottom: 26px; line-height: 1.65; }
    `}</style>
  </main>;
}

export async function getStaticProps() {
  return { props: { title: 'Privacy - Syntax' } };
}

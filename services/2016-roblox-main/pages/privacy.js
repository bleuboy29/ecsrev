// services/2016-roblox-main/pages/privacy.js
const SECTIONS = [
  ['Just visiting', 'Looking around without an account adds nothing about you to our database. Like any website, our hosting provider technically receives your IP address and browser details to deliver the page.'],
  ['Creating an account', 'We store your username, your password as a bcrypt hash (never as readable text), and the account data created with it. No Discord account is needed.'],
  ['IP protection', 'When you register, log in through the website or use the chat, we turn your IP address into a keyed hash. Our database stores that hash, not your real IP. We use it only to limit spam, find alt accounts and enforce IP bans.'],
  ['Who sees the hash', 'Administrators can see IP hashes in the admin panel and which accounts share one. A hash does not show them your address.'],
  ['Chat and content', 'Chat messages are saved with your chat name and IP hash. Descriptions and other things you submit are saved too.'],
  ['Cookies', 'We use cookies to keep you logged in.'],
  ['Proof', 'Ask an administrator and they can show you your own account record in the database or admin panel. We will not screenshot the whole database or panel, to keep other players safe.'],
  ['Deleting your account', 'Contact an administrator to ask for your account and its data to be removed.'],
];

export default function Privacy() {
  return <main className='pv'>
    <article>
      <div className='logo'>SYN<span>TAX</span></div>
      <h1>Privacy</h1>
      <p>What we keep, why we keep it, and how we protect it.</p>
      {SECTIONS.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
    </article>
    <style jsx>{`
      .pv { min-height: 100vh; padding: 120px 16px 48px; background: #101114 url(/img/privacy-bg.png) center / cover fixed; }
      article { max-width: 720px; margin: 0 auto; padding: 32px; background: rgba(31,31,31,.94); color: #e6e6e6; border-top: 4px solid #e0252e; }
      .logo { font-size: 32px; letter-spacing: 1px; color: #fff; }
      .logo span { color: #e0252e; }
      h1 { color: #fff; margin: 16px 0 4px; }
      h2 { color: #fff; font-size: 18px; margin: 0 0 6px; }
      section { border-top: 1px solid #3a3a3a; padding-top: 16px; margin-top: 16px; }
      p { margin: 0; line-height: 1.6; }
    `}</style>
  </main>;
}

export async function getStaticProps() {
  return { props: { title: 'Privacy - Syntax' } };
}

import React from "react";

const SECTIONS = [
  ['Membership Badges', [
    ['Welcome To The Club', 'This badge is awarded to players who have ever had Builders Club. They are part of a long tradition of Syntax greatness.'],
    ['Builders Club', 'Shown by members of Builders Club.'],
    ['Turbo Builders Club', 'Shown by members of Turbo Builders Club.'],
    ['Outrageous Builders Club', 'Shown by members of Outrageous Builders Club, the VIPs of Syntax.'],
  ]],
  ['Community Badges', [
    ['Administrator', 'This badge identifies an official Syntax administrator. If someone claims to be an admin but does not have it, they may be trying to mislead you.'],
    ['Veteran', 'This badge recognizes members who have played Syntax for one year or more.'],
    ['Friendship', 'This badge is given to players who have made at least 20 friends.'],
    ['Ambassador', 'Awarded during the Ambassador program. It is retired.'],
    ['Inviter', 'Awarded for inviting friends. It is retired.'],
  ]],
  ['Developer Badges', [
    ['Homestead', 'Earned when your personal place has been visited 100 times.'],
    ['Bricksmith', 'Earned when your personal place has been visited 1,000 times.'],
    ['Official Model Maker', 'Awarded to members whose models are so good that they are endorsed by Syntax.'],
  ]],
  ['Gamer Badges', [
    ['Combat Initiation', 'For 10 victories in games with classic combat scripts. It is retired.'],
    ['Warrior', 'For 100 victories in games with classic combat scripts. It is retired.'],
    ['Bloxxer', 'For 250 victories with fewer than 250 wipeouts. It is retired.'],
  ]],
];

const gray = { color: '#606162' };

const BadgesPage = () => <div style={{ background: '#f2f4f5', padding: '16px 0' }}>
  <div className='container'>
    <h1 className='fw-bold' style={gray}>Badges</h1>
    {SECTIONS.map(([title, badges]) => <div key={title} className='mt-3'>
      <h4 className='fw-bold' style={gray}>{title}</h4>
      {badges.map(([name, text]) => <div key={name} className='d-flex p-3 mb-2' style={{ background: '#fff' }}>
        <div style={{ flex: '0 0 auto', marginRight: 16 }}>
          <span className={'icon-' + name.toLowerCase().replace(/ /g, '-')} />
        </div>
        <div>
          <h5 className='fw-bold' style={{ color: '#393b3d' }}>{name} Badge</h5>
          <p className='mb-0' style={gray}>{text}</p>
        </div>
      </div>)}
    </div>)}
  </div>
</div>;

export default BadgesPage;

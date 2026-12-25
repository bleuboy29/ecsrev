import React from "react";

const BADGES = [
  ['Administrator', 'Marks an official Syntax administrator.'],
  ['Builders Club', 'Shown by Builders Club members.'],
  ['Turbo Builders Club', 'Shown by Turbo Builders Club members.'],
  ['Outrageous Builders Club', 'Shown by Outrageous Builders Club members.'],
  ['Welcome To The Club', 'For players who have ever had Builders Club.'],
  ['Veteran', 'For playing for one year or more.'],
  ['Friendship', 'For making at least 20 friends.'],
  ['Ambassador', 'Retired badge from the Ambassador program.'],
  ['Inviter', 'Retired badge for inviting friends.'],
  ['Combat Initiation', 'For 10 victories in classic combat games. Retired.'],
  ['Warrior', 'For 100 victories in classic combat games. Retired.'],
  ['Bloxxer', 'For 250 victories with fewer than 250 wipeouts. Retired.'],
];

const BadgesPage = () => <div className='container mt-3'>
  <h1>Badges</h1>
  {BADGES.map(([name, text]) => <div className='card p-3 mb-2 text-dark' key={name}>
    <div className='d-flex align-items-center'>
      <div style={{ flex: '0 0 auto', marginRight: 16 }}>
        <span className={'icon-' + name.toLowerCase().replace(/ /g, '-')} />
      </div>
      <div>
        <h5 className='mb-1'>{name}</h5>
        <p className='mb-0'>{text}</p>
      </div>
    </div>
  </div>)}
</div>;

export default BadgesPage;

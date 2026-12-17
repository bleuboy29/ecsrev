import { useRouter } from "next/dist/client/router";
import React from "react";
import Theme2016 from "../../../components/theme2016";
import AuthenticationStore from "../../../stores/authentication";

const Profile = () => {
  const auth = AuthenticationStore.useContainer();
  const userId = useRouter().query['userId'];

  if (!auth.userId) return null;
  if (String(userId) !== String(auth.userId)) {
    return <div className='container mt-4'>User not found</div>;
  }

  return <div className='container mt-4'>
    <div className='card p-4'>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div style={{ width: 120, height: 120, borderRadius: '50%', background: '#bbb' }}></div>
        <h2 className='mb-0'>{auth.username}</h2>
      </div>
    </div>
    <h4 className='mt-4'>About</h4>
    <div className='card p-3'>No description yet</div>
    <h4 className='mt-4'>Friends</h4>
    <div className='card p-3'>No friends yet</div>
  </div>
}

const UserProfilePage = () => {
  return <Theme2016>
    <Profile />
  </Theme2016>
}

export default UserProfilePage;

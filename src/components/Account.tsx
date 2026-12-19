import type { Status } from '../../shared/api.ts';
import { logout } from '../lib/api.ts';

/** Header badge: who's connected, with a way out. */
export default function Account({ status, failed }: { status: Status | null; failed: boolean }) {
  if (!status) return <span className="badge">{failed ? 'Not connected' : 'Connecting…'}</span>;

  const signOut = async () => {
    await logout();
    window.location.assign('/');
  };

  if (status.mode === 'oauth') {
    const { username, profilePic } = status.user ?? {};
    return (
      <div className="account">
        {profilePic ? <img src={profilePic} alt="" /> : <span className="avatar">{(username ?? '?')[0].toUpperCase()}</span>}
        <span>{username}</span>
        <button className="link" onClick={signOut}>Log out</button>
      </div>
    );
  }
  if (status.mode === 'live') return <span className="badge live">Personal key · {status.user?.username ?? 'you'}</span>;
  return null;
}

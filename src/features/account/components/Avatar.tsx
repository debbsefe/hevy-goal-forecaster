import type { User } from '../../../../shared/api.ts';

/** The user's picture, or the first letter of their name. Size and text size come from `className`. */
export default function Avatar({ user, className = '' }: { user: User; className?: string }) {
  if (user.profilePic) return <img src={user.profilePic} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />;
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-primary font-medium text-primary-foreground uppercase ${className}`}>{user.username[0]}</span>;
}

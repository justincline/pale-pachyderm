import { useId } from 'react';

/** The elephant mark, in whatever colour the surrounding text is. client/public/favicon.svg draws the same shapes. */
export default function Logo() {
  const cut = useId();
  return (
    <svg className="logo" viewBox="0 0 100 76" role="img" aria-label="Pale Pachyderm" fill="currentColor">
      <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="76">
        <rect width="100" height="76" fill="#fff" />
        <path fill="#000" d="M36 0H47C39 19 42 35 57 47C37 42 27 22 36 0Z" />
      </mask>
      <path mask={`url(#${cut})`} d="M5 74C3 67 2 59 2 51C2 23 23 3 51 3S98 24 98 51C98 66 91 75 81 75S65 68 65 57H73C73 62 75 65 78 65S83 61 82 55C80 46 74 40 65 38C62 46 61 60 63 74H46V62C46 53 41 48 35 48S23 54 23 64L24 74Z" />
      <path d="M61.5 43C64 50 70 53 76 50C72 56 65 57 61.5 52Z" />
    </svg>
  );
}

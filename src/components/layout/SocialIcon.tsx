/** Brand silhouettes, with the accessible name supplied by the surrounding link. */
export function SocialIcon({ name }: { name: string }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      {name === "X" && (
        <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l8.2-9.4L.8 2h6.5l4.4 6.7L18.9 2ZM17.8 20h1.7L6.4 4H4.6L17.8 20Z" />
      )}
      {name === "Instagram" && (
        <>
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle
            cx="12"
            cy="12"
            r="4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle cx="17.5" cy="6.7" r="1.1" />
        </>
      )}
      {name === "YouTube" && (
        <>
          <path d="M21.6 6.3c-.2-1-1-1.8-2-2C17.8 4 12 4 12 4s-5.8 0-7.6.3c-1 .2-1.8 1-2 2C2 8 2 12 2 12s0 4 .4 5.7c.2 1 1 1.8 2 2C6.2 20 12 20 12 20s5.8 0 7.6-.3c1-.2 1.8-1 2-2C22 16 22 12 22 12s0-4-.4-5.7Z" />
          <path d="m10 8 6 4-6 4Z" fill="white" />
        </>
      )}
      {name === "TikTok" && (
        <path d="M16.6 2c.3 2.6 1.8 4.2 4.4 4.4v3.4a9.3 9.3 0 0 1-4.4-1.4v7.1a6.5 6.5 0 1 1-5.6-6.4v3.5a3.1 3.1 0 1 0 2.1 2.9V2h3.5Z" />
      )}
    </svg>
  );
}

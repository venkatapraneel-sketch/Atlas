export default function Loading() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0a0a0a',
        zIndex: 9999,
      }}
    >
      {/* Atlas logo */}
      <svg
        style={{ width: 48, height: 48, marginBottom: 20 }}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="ll-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5b73ff" />
            <stop offset="100%" stopColor="#00c781" />
          </linearGradient>
        </defs>
        <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#ll-grad)" />
        <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#ll-grad)" />
      </svg>

      {/* Thin progress bar */}
      <div
        style={{
          width: 120,
          height: 2,
          background: 'rgba(255,255,255,0.06)',
          borderRadius: 999,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div className="animate-progress-bar"
          style={{
            background: 'linear-gradient(to right, #5b73ff, #00c781)',
            height: '100%',
            borderRadius: 999,
          }}
        />
      </div>
    </div>
  )
}

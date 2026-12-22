// GearlyGym's mark: a G drawn as a thick ring, lime into orange, whose crossbar is a dumbbell.
// The same drawing as the home-screen icon (resources/gearlygym-logo.svg), without the tile.
export default function GearlyLogo({ size = 64, className = '' }) {
  return <svg className={'gg-logo ' + className} viewBox="70 70 372 372" width={size} height={size} aria-hidden="true">
    <defs>
      <linearGradient id="gglA" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stopColor="#dcff48" /><stop offset=".5" stopColor="#c6f432" /><stop offset="1" stopColor="#ff5a1f" /></linearGradient>
      <linearGradient id="gglB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f6f6f2" /><stop offset="1" stopColor="#ff7a32" /></linearGradient>
    </defs>
    <g transform="translate(256 256) scale(1.1) translate(-256 -256)">
      <path className="gg-logo-g" d="M360 148 A150 150 0 1 0 406 256" fill="none" stroke="url(#gglA)" strokeWidth="64" strokeLinecap="round" />
      <rect x="226" y="242" width="180" height="28" rx="14" fill="url(#gglB)" />
      <g className="gg-logo-w">
        <rect x="214" y="200" width="36" height="112" rx="12" fill="#f6f6f2" />
        <rect x="256" y="216" width="22" height="80" rx="9" fill="#e4e4de" />
        <rect x="196" y="236" width="14" height="40" rx="6" fill="#f6f6f2" />
      </g>
    </g>
  </svg>
}

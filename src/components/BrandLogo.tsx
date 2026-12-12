export function BrandLogo() {
  return (
    <a
      href="#studio"
      className="flex items-center gap-3 whitespace-nowrap shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
    >
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 shadow-[0_0_24px_rgba(99,102,241,0.45)] ring-1 ring-white/20">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-white"
        >
          <rect x="3" y="9" width="2.4" height="6" rx="1.2" fill="currentColor" opacity="0.8" />
          <rect x="7.4" y="5" width="2.4" height="14" rx="1.2" fill="currentColor" />
          <rect x="11.8" y="3" width="2.4" height="18" rx="1.2" fill="currentColor" />
          <rect x="16.2" y="7" width="2.4" height="10" rx="1.2" fill="currentColor" opacity="0.9" />
          <rect x="20.6" y="10" width="2.4" height="4" rx="1.2" fill="currentColor" opacity="0.7" />
        </svg>
      </span>
      <span className="font-display text-xl font-bold tracking-tight text-white">
        AJAY{' '}
        <span className="bg-gradient-to-r from-violet-400 via-indigo-300 to-blue-400 bg-clip-text text-transparent">
          AI
        </span>
      </span>
    </a>
  );
}

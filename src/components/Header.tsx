interface HeaderProps {
  isAuthenticated: boolean;
  onPrimaryAction: () => void;
}

export function Header({ isAuthenticated, onPrimaryAction }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E3DDD2] bg-[#FBF9F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        <a
          href="#top"
          className="font-serif text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
        >
          Yılbaşı Çekilişi
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
          <a
            href="#top"
            className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Çekiliş
          </a>
          <a
            href="#takvim"
            className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Takvim
          </a>
          <a
            href="#kurallar"
            className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Kurallar
          </a>
          <a
            href="#katilimcilar"
            className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Katılımcılar
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D] ${
              isAuthenticated
                ? 'border border-[#D6CEBE] bg-transparent text-[#1C1917] hover:bg-[#EFEAE0]'
                : 'bg-[#14532D] text-[#FBF9F5] hover:bg-[#0F3F22]'
            }`}
          >
            {isAuthenticated ? 'Çıkış Yap' : 'Giriş Yap'}
          </button>
        </div>
      </div>
    </header>
  );
}

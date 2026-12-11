import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import type { ActiveTab } from '../../lib/types';

const NAV_SECTIONS: { id: ActiveTab; label: string }[] = [
  { id: 'access', label: 'API Access' },
  { id: 'roi', label: 'ROI & Flow' },
  { id: 'abm', label: 'Funnel & Spend' },
  { id: 'capi', label: 'Deal Attribution' },
  { id: 'organic', label: 'Content & Rivals' },
  { id: 'trace', label: 'API Trace' },
];

export function scrollToSection(id: ActiveTab) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

export function Header() {
  const { exportScenarioJson } = useSimulation();
  const [activeSection, setActiveSection] = useState<ActiveTab>('access');

  useEffect(() => {
    const sectionIds = NAV_SECTIONS.map((s) => s.id);
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id as ActiveTab);
        }
      },
      {
        rootMargin: '-18% 0px -65% 0px',
        threshold: [0.05, 0.2, 0.5],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleJump = (id: ActiveTab) => {
    setActiveSection(id);
    scrollToSection(id);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleJump('roi')}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 hover:text-[#0A66C2] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66C2] rounded"
        >
          LinkedIn ABM Simulator
        </button>

        {/* Zone 2: 4 clean single-line executive section links */}
        <nav
          aria-label="Simulator sections"
          className="hidden md:flex items-center gap-4 h-full min-w-0 overflow-x-auto"
        >
          {NAV_SECTIONS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleJump(item.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`relative h-full flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66C2] ${
                  isActive
                    ? 'text-[#0A66C2]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0A66C2]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={exportScenarioJson}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0A66C2] hover:bg-[#004182] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66C2] focus-visible:ring-offset-2"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download Summary</span>
          </button>
        </div>
      </div>

      {/* Compact mobile section jump bar */}
      <nav
        aria-label="Mobile section navigation"
        className="md:hidden flex items-center gap-1 overflow-x-auto px-4 pr-6 border-t border-slate-100 bg-white"
      >
        {NAV_SECTIONS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleJump(item.id)}
              className={`relative py-2.5 px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive ? 'text-[#0A66C2]' : 'text-slate-600'
              }`}
            >
              <span>{item.label}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#0A66C2]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

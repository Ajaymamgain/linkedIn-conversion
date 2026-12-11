import { SimulationProvider } from './context/SimulationContext';
import { Header } from './components/layout/Header';
import { TabRoiAndFlow } from './components/tabs/TabRoiAndFlow';
import { Tab1AbmStateMachine } from './components/tabs/Tab1AbmStateMachine';
import { Tab2CapiAttribution } from './components/tabs/Tab2CapiAttribution';
import { Tab3OrganicAndCompetitor } from './components/tabs/Tab3OrganicAndCompetitor';
import { Tab4ExecutionTrace } from './components/tabs/Tab4ExecutionTrace';
import { ApiAccessPanel } from './components/tabs/ApiAccessPanel';
import { LINKEDIN_CONSTANTS } from './lib/engine/constants';

function SimulatorShell() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section 0: Executive ROI & Closed-Loop Demand Flow */}
        <section id="access" className="scroll-mt-24 py-8 sm:py-10">
          <ApiAccessPanel />
        </section>

        <section id="roi" className="scroll-mt-24 py-8 sm:py-10 border-t border-slate-200">
          <TabRoiAndFlow />
        </section>

        {/* Section 1: Account Funnel & Wasted Ad Spend */}
        <section
          id="abm"
          className="scroll-mt-24 py-10 sm:py-12 border-t border-slate-200"
        >
          <Tab1AbmStateMachine />
        </section>

        {/* Section 2: Deal Attribution & Tracking Windows */}
        <section
          id="capi"
          className="scroll-mt-24 py-10 sm:py-12 border-t border-slate-200"
        >
          <Tab2CapiAttribution />
        </section>

        {/* Section 3: Top Organic Content & Competitor Ad Radar */}
        <section
          id="organic"
          className="scroll-mt-24 py-10 sm:py-12 border-t border-slate-200"
        >
          <Tab3OrganicAndCompetitor />
        </section>

        <section
          id="trace"
          className="scroll-mt-24 py-10 sm:py-12 border-t border-slate-200"
        >
          <Tab4ExecutionTrace />
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Interactive B2B Marketing Simulator · Modeled on LinkedIn’s real platform rules
            (no ad account login required).
          </span>
          <span className="font-mono tabular-nums">
            Min audience {LINKEDIN_CONSTANTS.MATCHED_AUDIENCE_MIN_MEMBERS} · Cookie{' '}
            {LINKEDIN_CONSTANTS.LI_FAT_ID_COOKIE_TTL_DAYS}d · Upload cutoff{' '}
            {LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS}d · Default post-click{' '}
            {LINKEDIN_CONSTANTS.DEFAULT_POST_CLICK_WINDOW_DAYS}d · API {LINKEDIN_CONSTANTS.API_VERSIONING_HEADER}
          </span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <SimulationProvider>
      <SimulatorShell />
    </SimulationProvider>
  );
}

import { SimulationProvider } from './context/SimulationContext';
import { Header } from './components/layout/Header';
import { TabRoiAndFlow } from './components/tabs/TabRoiAndFlow';
import { Tab1AbmStateMachine } from './components/tabs/Tab1AbmStateMachine';
import { Tab2CapiAttribution } from './components/tabs/Tab2CapiAttribution';
import { Tab3OrganicAndCompetitor } from './components/tabs/Tab3OrganicAndCompetitor';
import { LINKEDIN_CONSTANTS } from './lib/engine/constants';

function SimulatorShell() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section 0: Executive ROI & Closed-Loop Demand Flow */}
        <section id="roi" className="scroll-mt-24 py-8 sm:py-10">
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
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Interactive B2B Marketing Simulator · Modeled on LinkedIn’s real platform rules
            (no ad account login required).
          </span>
          <span className="font-mono tabular-nums">
            Min Audience {LINKEDIN_CONSTANTS.MATCHED_AUDIENCE_MIN_MEMBERS} · Cookie{' '}
            {LINKEDIN_CONSTANTS.LI_FAT_ID_COOKIE_TTL_DAYS}d · CRM Upload Limit{' '}
            {LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS}d · Deal Window{' '}
            {LINKEDIN_CONSTANTS.CAPI_EXTENDED_LOOKBACK_DAYS}d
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

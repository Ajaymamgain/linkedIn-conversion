import { SimulationProvider } from './context/SimulationContext';
import { DeveloperViewProvider, useDeveloperView } from './context/DeveloperView';
import { Header } from './components/layout/Header';
import { TabRoiAndFlow } from './components/tabs/TabRoiAndFlow';
import { Tab1AbmStateMachine } from './components/tabs/Tab1AbmStateMachine';
import { Tab2CapiAttribution } from './components/tabs/Tab2CapiAttribution';
import { Tab3OrganicAndCompetitor } from './components/tabs/Tab3OrganicAndCompetitor';
import { Tab4ExecutionTrace } from './components/tabs/Tab4ExecutionTrace';
import { ApiAccessPanel } from './components/tabs/ApiAccessPanel';
import { PlayableFunnel } from './components/strategy/PlayableFunnel';

function SimulatorShell() {
  const developerView = useDeveloperView();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        <section id="funnel" className="scroll-mt-20 py-7 sm:py-9">
          <TabRoiAndFlow part="funnel" />
        </section>

        <section
          id="timeline"
          className="scroll-mt-20 py-10 sm:py-12 border-t border-slate-200"
        >
          <Tab2CapiAttribution />
        </section>

        <section
          id="flow"
          className="scroll-mt-20 py-10 sm:py-12 border-t border-slate-200 space-y-6"
        >
          <TabRoiAndFlow part="flow" />
          <PlayableFunnel />
          <Tab1AbmStateMachine part="all" />
        </section>

        <section
          id="budget"
          className="scroll-mt-20 py-10 sm:py-12 border-t border-slate-200 space-y-10"
        >
          <TabRoiAndFlow part="budget" />
          <Tab3OrganicAndCompetitor part="all" />
        </section>

        {developerView && (
          <>
            <section
              id="access"
              className="scroll-mt-20 py-10 sm:py-12 border-t border-slate-200"
            >
              <ApiAccessPanel />
            </section>
            <section
              id="trace"
              className="scroll-mt-20 py-10 sm:py-12 border-t border-slate-200"
            >
              <Tab4ExecutionTrace />
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500">
          Illustrative LinkedIn ABM planning model · Rules modeled: 300-member list minimum, 30-day
          click cookie, 90-day CRM upload limit · No data is sent to LinkedIn.
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <DeveloperViewProvider>
      <SimulationProvider>
        <SimulatorShell />
      </SimulationProvider>
    </DeveloperViewProvider>
  );
}

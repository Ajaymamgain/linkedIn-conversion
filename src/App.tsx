import { SimulationProvider } from './context/SimulationContext';
import { DeveloperViewProvider, useDeveloperView } from './context/DeveloperView';
import { Header } from './components/layout/Header';
import { TabRoiAndFlow } from './components/tabs/TabRoiAndFlow';
import { Tab1AbmStateMachine } from './components/tabs/Tab1AbmStateMachine';
import { Tab2CapiAttribution } from './components/tabs/Tab2CapiAttribution';
import { Tab3OrganicAndCompetitor } from './components/tabs/Tab3OrganicAndCompetitor';
import { Tab4ExecutionTrace } from './components/tabs/Tab4ExecutionTrace';
import { ApiAccessPanel } from './components/tabs/ApiAccessPanel';
import { StepHeading } from './components/strategy/StrategyBrief';
import { ExecutiveBrief } from './components/strategy/ExecutiveBrief';
import { PlayableFunnel } from './components/strategy/PlayableFunnel';
import { CustomerBench } from './components/strategy/CustomerBench';
import { StrategyExplainer } from './components/strategy/StrategyExplainer';
import { SpendPipeline } from './components/strategy/SpendPipeline';
import { AudienceKinds } from './components/strategy/AudienceKinds';

function SimulatorShell() {
  const developerView = useDeveloperView();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        <section id="plan" className="scroll-mt-24 py-6 sm:py-8 space-y-6">
          <StrategyExplainer />
          <ExecutiveBrief />
        </section>

        <section id="accounts" className="scroll-mt-24 pb-8 space-y-6">
          <CustomerBench />
          <SpendPipeline />
          <PlayableFunnel />
          <Tab1AbmStateMachine part="setup" />
        </section>

        <section id="audiences" className="scroll-mt-28 py-10 sm:py-12 border-t border-slate-200 space-y-6">
          <StepHeading step="2 · Audiences" title="Lists LinkedIn can actually run">
            A company list, a contact list, and a website visitor list each need 300 matched people. That 300 is a LinkedIn rule. The people counts here are a planning estimate.
          </StepHeading>
          <AudienceKinds />
          <Tab1AbmStateMachine part="audiences" />
        </section>

        <section id="content" className="scroll-mt-28 py-10 sm:py-12 border-t border-slate-200 space-y-6">
          <StepHeading step="3 · Content" title="What the buying committee should see">
            Sponsor the posts that already earn attention, then point them at the accounts in this plan.
          </StepHeading>
          <Tab3OrganicAndCompetitor part="content" />
        </section>

        <section id="leads" className="scroll-mt-28 py-10 sm:py-12 border-t border-slate-200 space-y-6">
          <StepHeading step="4 · Leads" title="Capture the people who raise a hand">
            A Lead Gen Form is the form a buyer fills in on LinkedIn. Recording one moves the account forward and gives you a stronger way to match them later.
          </StepHeading>
          <Tab1AbmStateMachine part="leads" />
        </section>

        <section id="attribution" className="scroll-mt-28 py-10 sm:py-12 border-t border-slate-200 space-y-6">
          <StepHeading step="5 · Credit" title="Which closed deals LinkedIn can count">
            The click cookie lasts 30 days. The credit window starts at 30 days and you can lengthen it for some milestones. A CRM upload older than 90 days is rejected.
          </StepHeading>
          <Tab2CapiAttribution embedded />
        </section>

        <section id="results" className="scroll-mt-28 py-10 sm:py-12 border-t border-slate-200 space-y-8">
          <StepHeading step="6 · Results" title="Spend, return, and what competitors keep running">
            Dollar figures and return are planning estimates. Competitor ads are examples of creative that has stayed in market, so you can decide what to answer.
          </StepHeading>
          <Tab1AbmStateMachine part="spend" />
          <TabRoiAndFlow embedded />
          <Tab3OrganicAndCompetitor part="competitors" />
        </section>

        {developerView && (
          <>
            <section id="access" className="scroll-mt-28 py-10 sm:py-12 border-t border-slate-200">
              <ApiAccessPanel />
            </section>
            <section id="trace" className="scroll-mt-28 py-10 sm:py-12 border-t border-slate-200">
              <Tab4ExecutionTrace />
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-500 leading-relaxed">
          Planning tool for LinkedIn account-based ads. LinkedIn rules, such as the 300-person
          list minimum, the 30-day click cookie, the 90-day upload limit, and the 30-day starting
          credit window, are labeled as rules. Dollar figures and match rates are planning
          estimates. Nothing on this page is sent to LinkedIn.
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

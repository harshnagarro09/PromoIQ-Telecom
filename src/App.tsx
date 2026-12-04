import { Navigate, Route, Routes } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import { Toaster } from "@/components/shared";
import PostEventAnalytics from "@/pages/PostEventAnalytics";
import MarketInsights from "@/pages/MarketInsights";
import Planning from "@/pages/Planning";
import Simulation from "@/pages/Simulation";
import InFlight from "@/pages/InFlight";
import AIAdvisor from "@/pages/AIAdvisor";
import SmartAlerts from "@/pages/SmartAlerts";
import SettingsPage from "@/pages/Settings";

export default function App() {
  return (
    <div className="min-h-full">
      <Sidebar />
      <div className="ml-16 min-h-screen xl:ml-[216px]">
        <Routes>
          <Route path="/" element={<Navigate to="/analytics" replace />} />
          <Route path="/analytics" element={<PostEventAnalytics />} />
          <Route path="/insights" element={<MarketInsights />} />
          <Route path="/market-opportunity" element={<Navigate to="/insights?view=markets" replace />} />
          <Route path="/planning" element={<Planning />} />
          <Route path="/simulation" element={<Simulation />} />
          <Route path="/in-flight" element={<InFlight />} />
          <Route path="/digital-journey" element={<Navigate to="/insights?view=journey" replace />} />
          <Route path="/ai-advisor" element={<AIAdvisor />} />
          <Route path="/smart-alerts" element={<SmartAlerts />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/analytics" replace />} />
        </Routes>
      </div>
      <Toaster />
    </div>
  );
}

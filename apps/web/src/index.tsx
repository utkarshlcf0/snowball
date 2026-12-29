import { Activity, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import SignInScreen from "./modules/auth/screens/SignInScreen";
import Sidebar from "./modules/common/Sidebar";
import HomeScreen from "./modules/home/screens/HomeScreen";
import ProblemsScreen from "./modules/problems/screens/ProblemsScreen";
import { LogProvider } from "./modules/problems/components/LogAttempt";
import "./index.css";

function App() {
  const [problems, setProblems] = useState(location.hash === "#problems");

  useLayoutEffect(() => {
    function navigate() {
      setProblems(location.hash === "#problems");
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);

  return (
    <LogProvider>
      <div className="flex h-dvh flex-col lg:flex-row">
        <Sidebar problems={problems} />
        <Activity mode={problems ? "hidden" : "visible"}>
          <div className="min-w-0 flex-1 overflow-y-auto"><HomeScreen /></div>
        </Activity>
        <Activity mode={problems ? "visible" : "hidden"}>
          <ProblemsScreen />
        </Activity>
      </div>
    </LogProvider>
  );
}

createRoot(document.getElementById("root")!).render(<SignInScreen><App /></SignInScreen>);

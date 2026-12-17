import { ErrorBoundary } from "./components/ErrorBoundary";
import JackettSearch from "./components/JackettSearch";
import { LiveAnnouncerProvider } from "./components/LiveAnnouncer";

function App() {
  return (
    <ErrorBoundary>
      <LiveAnnouncerProvider>
        <div className="App" data-modal-app-root>
          <JackettSearch />
        </div>
      </LiveAnnouncerProvider>
    </ErrorBoundary>
  );
}

export default App;

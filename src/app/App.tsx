import { CaptureModal } from "../features/capture/CaptureModal";
import { CaptureModalProvider } from "../features/capture/CaptureModalContext";
import { SettingsModalProvider } from "../features/settings/SettingsModalContext";
import { PreferencesProvider } from "../shared/preferences/PreferencesProvider";
import { AppRouter } from "./router";
import "./styles/index.css";

export function App() {
  return (
    <PreferencesProvider>
      <SettingsModalProvider>
        <CaptureModalProvider>
          <AppRouter />
          <CaptureModal />
        </CaptureModalProvider>
      </SettingsModalProvider>
    </PreferencesProvider>
  );
}

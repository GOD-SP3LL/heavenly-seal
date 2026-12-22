import React, { useCallback, useEffect, useRef, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { ErrorDisguiseScreen } from "./components/ErrorDisguiseScreen";
import { FirstSetupScreen } from "./components/FirstSetupScreen";
import { FullscreenWindowBar } from "./components/FullscreenWindowBar";
import { LoginScreen } from "./components/LoginScreen";
import { SplashScreen } from "./components/SplashScreen";
import { VaultWorkspace } from "./components/VaultWorkspace";
import {
  FORCE_LOCK_EVENT,
  formatVaultError,
  vaultApi,
  type AuthResult,
  type SessionInitInfo,
  type VaultFileEntry,
} from "./types/vault";

type AppScreen = "loading" | "setup" | "disguise" | "login" | "vault";

export const App: React.FC = () => {
  const [screen, setScreen] = useState<AppScreen>("loading");
  const [initInfo, setInitInfo] = useState<SessionInitInfo | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [files, setFiles] = useState<VaultFileEntry[]>([]);
  const [isDecoySession, setIsDecoySession] = useState(false);
  const [autoLockSeconds, setAutoLockSeconds] = useState<number>(300);
  const [splashDone, setSplashDone] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const lockingRef = useRef<boolean>(false);

  const resetSensitiveState = useCallback((nextInfo?: SessionInitInfo) => {
    setFiles([]);
    setIsDecoySession(false);
    if (nextInfo) {
      setInitInfo(nextInfo);
      setScreen(nextInfo.is_initialized ? "disguise" : "setup");
    } else {
      setScreen((prev) => (prev === "setup" ? "setup" : "disguise"));
    }
  }, []);

  const triggerPanicLock = useCallback(async () => {
    if (lockingRef.current) return;
    lockingRef.current = true;
    resetSensitiveState();
    try {
      const freshInfo = await vaultApi.lockVault();
      resetSensitiveState(freshInfo);
    } catch {
      // Sensitive UI state is already cleared; remain safely on disguise screen.
    } finally {
      lockingRef.current = false;
    }
  }, [resetSensitiveState]);

  const loadInitialSession = useCallback(async () => {
    setInitError(null);
    setScreen("loading");
    try {
      const info = await vaultApi.getSessionInitInfo();
      setInitInfo(info);
      setScreen(info.is_initialized ? "disguise" : "setup");
    } catch (err) {
      setInitError(formatVaultError(err));
    }
  }, []);

  useEffect(() => {
    void loadInitialSession();
  }, [loadInitialSession]);

  // Listen for backend-initiated locks (e.g., system tray Panic Seal or window minimize).
  useEffect(() => {
    let unlisten: UnlistenFn | null = null;
    let active = true;

    listen<SessionInitInfo>(FORCE_LOCK_EVENT, (event) => {
      if (!active) return;
      resetSensitiveState(event.payload);
    })
      .then((fn) => {
        if (!active) {
          fn();
        } else {
          unlisten = fn;
        }
      })
      .catch(() => {
        // Ignore if running outside Tauri webview context.
      });

    return () => {
      active = false;
      if (unlisten) unlisten();
    };
  }, [resetSensitiveState]);

  // Global panic-lock shortcuts: Ctrl+Shift+L always locks; Esc closes open overlays first, then locks.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isCtrlShiftL =
        (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "l";
      const isEsc = e.key === "Escape";

      if (screen === "vault") {
        if (isCtrlShiftL) {
          e.preventDefault();
          void triggerPanicLock();
          return;
        }
        if (isEsc) {
          const hasOpenOverlay =
            document.querySelector('[data-hs-modal-open="true"]') !== null;
          if (hasOpenOverlay) {
            // Let the active modal / Quick Look overlay consume Esc first.
            return;
          }
          e.preventDefault();
          void triggerPanicLock();
          return;
        }
      }

      if (screen === "login" && (isCtrlShiftL || isEsc)) {
        e.preventDefault();
        setScreen("disguise");
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [screen, triggerPanicLock]);

  // Wall-clock idle auto-lock while vault is unlocked (also detects sleep/screen-lock elapsed time).
  useEffect(() => {
    if (screen !== "vault" || autoLockSeconds <= 0) {
      return;
    }

    lastActivityRef.current = Date.now();

    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const checkIdle = () => {
      if (Date.now() - lastActivityRef.current >= autoLockSeconds * 1000) {
        void triggerPanicLock();
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "wheel",
      "touchstart",
    ];
    for (const evt of activityEvents) {
      window.addEventListener(evt, markActivity, { passive: true });
    }
    window.addEventListener("focus", checkIdle);
    document.addEventListener("visibilitychange", checkIdle);

    const timer = window.setInterval(checkIdle, 1000);

    return () => {
      window.clearInterval(timer);
      for (const evt of activityEvents) {
        window.removeEventListener(evt, markActivity);
      }
      window.removeEventListener("focus", checkIdle);
      document.removeEventListener("visibilitychange", checkIdle);
    };
  }, [screen, autoLockSeconds, triggerPanicLock]);

  const handleSetupComplete = useCallback((info: SessionInitInfo) => {
    setInitInfo(info);
    setFiles([]);
    setIsDecoySession(false);
    setScreen("disguise");
  }, []);

  const handleAuthenticated = useCallback((result: AuthResult) => {
    if (result.status === "WrongPassword") {
      return;
    }

    lastActivityRef.current = Date.now();
    setIsDecoySession(result.status === "UnlockedDecoy");
    setFiles(result.files);
    setScreen("vault");

    vaultApi
      .getSecurityStatus()
      .then((status) => {
        setAutoLockSeconds(status.auto_lock_seconds);
      })
      .catch(() => {
        // Retain default idle timeout if status query fails transiently.
      });
  }, []);

  const handleSplashFinished = useCallback(() => {
    setSplashDone(true);
  }, []);

  if (initError) {
    return (
      <main
        style={{
          width: "100%",
          height: "100%",
          background: "#0f0e0d",
          color: "#f2f1ef",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
          padding: "24px",
          textAlign: "center",
        }}
      >
        <p style={{ margin: 0, fontSize: "15px", fontWeight: 600 }}>
          Unable to initialize local security enclave
        </p>
        <p style={{ margin: 0, fontSize: "13px", color: "#9b968e", maxWidth: "460px" }}>
          {initError}
        </p>
        <button
          type="button"
          onClick={() => void loadInitialSession()}
          style={{
            marginTop: "6px",
            padding: "9px 18px",
            borderRadius: "999px",
            border: "1px solid rgba(255,255,255,0.16)",
            background: "#f2f1ef",
            color: "#141210",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Retry
        </button>
      </main>
    );
  }

  const appReady = screen !== "loading" && initInfo !== null;
  const showSplash = !splashDone || !appReady;

  let activeContent: React.ReactNode = null;
  if (appReady && initInfo) {
    if (screen === "setup") {
      activeContent = (
        <FirstSetupScreen
          hardwareIdPreview={initInfo.hardware_id_preview}
          screenshotBlocked={initInfo.screenshot_blocked}
          onSetupComplete={handleSetupComplete}
        />
      );
    } else if (screen === "login") {
      activeContent = (
        <LoginScreen
          onAuthenticated={handleAuthenticated}
          onBackToDisguise={() => setScreen("disguise")}
        />
      );
    } else if (screen === "vault") {
      activeContent = (
        <VaultWorkspace
          files={files}
          isDecoySession={isDecoySession}
          initInfo={initInfo}
          onFilesChanged={setFiles}
          onPanicLock={() => void triggerPanicLock()}
          onAutoLockTimeoutChange={setAutoLockSeconds}
        />
      );
    } else {
      activeContent = (
        <ErrorDisguiseScreen
          initInfo={initInfo}
          onUnlockLogin={() => setScreen("login")}
          onExitApp={() => {
            void vaultApi.exitApp();
          }}
        />
      );
    }
  }

  return (
    <>
      {activeContent}
      {showSplash && (
        <SplashScreen
          isReady={appReady}
          onFinished={handleSplashFinished}
          minDurationMs={1400}
        />
      )}
      <FullscreenWindowBar />
    </>
  );
};

export default App;

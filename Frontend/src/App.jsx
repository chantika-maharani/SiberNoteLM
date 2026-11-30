import { useEffect, useState } from "react";
import { getRefreshToken, logout } from "./api";
import { Header } from "./components/ui/primitives";
import { ToastStack } from "./components/ui/ToastStack";
import { useToasts } from "./hooks/useToasts";
import { useProfile } from "./hooks/useProfile";
import { clearLastView, loadLastView, restoreSession, saveLastView } from "./hooks/session";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { WorkspacePage } from "./pages/WorkspacePage";
import { EditPasswordPage, EditUsernamePage, ProfilePage } from "./features/profile/ProfilePages";
import { LandingPage } from "./landingpage";

/* ---------- Root ---------- */

export default function App() {
  const [view, setView] = useState("login");
  const [notice, setNotice] = useState("");
  const [accessToken, setAccessToken] = useState(null);
  const [activeNotebook, setActiveNotebook] = useState(null);
  const {
    profile,
    setProfile,
    loading: profileLoading,
    error: profileError,
    reload: reloadProfile,
  } = useProfile(accessToken);
  // Toast di tingkat root supaya tetap tampil walau halaman berpindah (mis. setelah simpan username).
  const { toasts, notify, dismiss } = useToasts();

  // true selama aplikasi menukar refresh token dengan accessToken baru (hanya kalau ada refresh token).
  const [booting, setBooting] = useState(() => Boolean(getRefreshToken()));

  const [authView, setAuthView] = useState("landing"); // "landing" | "login" | "register"

  // Saat aplikasi dibuka/di-refresh: kalau ada refresh token, pulihkan sesi dan halaman terakhir.
  useEffect(() => {
    if (!getRefreshToken()) return undefined;
    let cancelled = false;
    restoreSession()
      .then((token) => {
        if (cancelled || !token) return;
        const saved = loadLastView();
        setAccessToken(token);
        if (saved?.view === "workspace" && saved.notebook?._id) {
          setActiveNotebook(saved.notebook);
          setView("workspace");
        } else if (saved?.view === "profile") {
          setView("profile");
        } else {
          setView("dashboard");
        }
      })
      .catch(() => {
        // Refresh token tidak berlaku lagi (kedaluwarsa/dicabut): tetap di halaman login.
        clearLastView();
      })
      .finally(() => {
        if (!cancelled) setBooting(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Ingat halaman terakhir (per tab) supaya refresh tidak melempar pengguna ke dashboard/login.
  useEffect(() => {
    if (!accessToken) return;
    if (view === "workspace" && activeNotebook) {
      saveLastView("workspace", { _id: activeNotebook._id, title: activeNotebook.title });
    } else if (view === "profile" || view === "edit-username" || view === "edit-password") {
      saveLastView("profile");
    } else if (view === "dashboard") {
      saveLastView("dashboard");
    }
  }, [view, activeNotebook, accessToken]);

  function handleLoginSuccess(token) {
    setAccessToken(token);
    setView("dashboard");
  }

  function handleLogout() {
    logout(accessToken).catch((err) => console.error("Gagal mencabut token di server:", err));
    localStorage.removeItem("accessToken"); 
    localStorage.removeItem("user");
    localStorage.removeItem("role");
    clearLastView();
    setAccessToken(null);
    setActiveNotebook(null);
    setNotice("");
    setAuthView("landing");
    setView("login");
  }

  function handleOpenNotebook(notebook) {
    setActiveNotebook(notebook);
    setView("workspace");
  }

  function handleBackToDashboard() {
    setActiveNotebook(null);
    setView("dashboard");
  }

  // Edit Profil (dropdown akun) -> halaman profil.
  function handleEditProfile() {
    setView("profile");
  }

  // Username baru diterapkan ke profil hanya setelah API sukses, lalu kembali ke halaman profil.
  function handleUsernameSaved(nextProfile) {
    setProfile(nextProfile);
    setView("profile");
  }

  function renderView() {
    if (!accessToken) {
      if (authView === "landing") {
        return (
          <LandingPage
            onNavigateLogin={() => setAuthView("login")}
            onNavigateRegister={() => setAuthView("register")}
          />
        );
      }

      return (
        <>
          <Header />
          {authView === "register" ? (
            <RegisterPage
              goLogin={() => setAuthView("login")}
              onRegistered={() => setAuthView("login")}
            />
          ) : (
            <LoginPage
              notice={notice}
              goRegister={() => {
                setNotice("");
                setAuthView("register");
              }}
              onLoginSuccess={handleLoginSuccess}
            />
          )}
        </>
      );
    }

    if (view === "edit-password" && accessToken && profile) {
      return (
        <EditPasswordPage
          accessToken={accessToken}
          notify={notify}
          onSaved={() => setView("profile")}
          onCancel={() => setView("profile")}
        />
      );
    }

    if (view === "edit-username" && accessToken && profile) {
      return (
        <EditUsernamePage
          accessToken={accessToken}
          profile={profile}
          notify={notify}
          onSaved={handleUsernameSaved}
          onCancel={() => setView("profile")}
        />
      );
    }

    if ((view === "profile" || view === "edit-username" || view === "edit-password") && accessToken) {
      return (
        <ProfilePage
          accessToken={accessToken}
          profile={profile}
          loading={profileLoading}
          error={profileError}
          notify={notify}
          onReload={reloadProfile}
          onProfileUpdated={setProfile}
          onEditUsername={() => setView("edit-username")}
          onEditPassword={() => setView("edit-password")}
          onBack={handleBackToDashboard}
          onLogout={handleLogout}
          onEditProfile={handleEditProfile}
        />
      );
    }

    if (view === "workspace" && accessToken && activeNotebook) {
      return (
        <WorkspacePage
          key={activeNotebook._id} 
          notebook={activeNotebook}
          accessToken={accessToken}
          profile={profile}
          onOpenNotebook={handleOpenNotebook} 
          onBack={handleBackToDashboard}
          onLogout={handleLogout}
          onEditProfile={handleEditProfile}
        />
      );
    }

    if (view === "dashboard" && accessToken) {
      return (
        <DashboardPage
          accessToken={accessToken}
          profile={profile}
          onLogout={handleLogout}
          onEditProfile={handleEditProfile}
          onOpenNotebook={handleOpenNotebook}
        />
      );
    }

    return (
      <>
        <Header />
        {view === "register" ? (
          <RegisterPage
            goLogin={() => setView("login")}
            onRegistered={() => {
              // setNotice("Akun berhasil dibuat. Silakan login.");
              setView("login");
            }}
          />
        ) : (
          <LoginPage
            notice={notice}
            goRegister={() => { setNotice(""); setView("register"); }}
            onLoginSuccess={handleLoginSuccess}
          />
        )}
      </>
    );
  }

  if (booting) {
    return (
      <>
        <Header />
        <main className="auth">
          <p className="empty-state" role="status"></p>
        </main>
      </>
    );
  }

  return (
    <>
      {renderView()}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </>
  );
}
import { lazy, Suspense, useEffect, useSyncExternalStore } from "react";
import { Link, navigate, usePathname } from "./app/router";
import { LaboratoryRoute } from "./app/LaboratoryRoute";
import { LogoMark } from "./components/brand/Logo";
import { AccountMenu } from "./features/account/AccountMenu";
import { Gallery } from "./features/account/ProjectShowcase";
import { ThemeToggle } from "./features/theme/ThemeToggle";
import { messages } from "./i18n";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProjectsPage } from "./pages/ProjectsPage";

const ConfirmEmailPage = lazy(() => import("./pages/ConfirmEmailPage").then(({ ConfirmEmailPage }) => ({ default: ConfirmEmailPage })));
const VerifyNoticePage = lazy(() => import("./pages/VerifyNoticePage").then(({ VerifyNoticePage }) => ({ default: VerifyNoticePage })));
const SignInPage = lazy(() => import("./pages/SignInPage").then(({ SignInPage }) => ({ default: SignInPage })));
const AccountSecurityPage = lazy(() => import("./pages/AccountSecurityPage").then(({ AccountSecurityPage }) => ({ default: AccountSecurityPage })));
const ForgotPasswordPage = lazy(() => import("./pages/PasswordRecoveryPages").then(({ ForgotPasswordPage }) => ({ default: ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("./pages/PasswordRecoveryPages").then(({ ResetPasswordPage }) => ({ default: ResetPasswordPage })));
const ParcoursPage = lazy(() => import("./pages/ParcoursPage").then(({ ParcoursPage }) => ({ default: ParcoursPage })));
const LessonPage = lazy(() => import("./pages/LessonPage").then(({ LessonPage }) => ({ default: LessonPage })));
const PracticePage = lazy(() => import("./pages/PracticePage").then(({ PracticePage }) => ({ default: PracticePage })));
const ClassroomsPage = lazy(() => import("./pages/ClassroomsPage").then(({ ClassroomsPage }) => ({ default: ClassroomsPage })));
const TrainerCasesPage = lazy(() => import("./pages/TrainerCasesPage").then(({ TrainerCasesPage }) => ({ default: TrainerCasesPage })));
const EvaluationPage = lazy(() => import("./pages/EvaluationPage").then(({ EvaluationPage }) => ({ default: EvaluationPage })));
const ExercisesPage = lazy(() => import("./pages/ExercisesPage").then(({ ExercisesPage }) => ({ default: ExercisesPage })));

const { app, nav } = messages;

const NAV_ITEMS = [
  { to: "/projets", label: nav.projects },
  { to: "/laboratoire", label: nav.lab },
  { to: "/parcours", label: nav.courses },
] as const;

function subscribeConnection(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const online = () => navigator.onLine;

function CurrentPage({ pathname }: { pathname: string }) {
  if (pathname === "/laboratoire") return <LaboratoryRoute />;
  if (pathname === "/projets") return <ProjectsPage />;
  if (pathname === "/parcours") return <ParcoursPage />;
  if (pathname === "/parcours/atelier") return <PracticePage />;
  const lesson = /^\/parcours\/cours\/([a-z0-9-]+)$/.exec(pathname);
  if (lesson?.[1]) return <LessonPage id={lesson[1]} />;
  if (pathname === "/classes") return <ClassroomsPage />;
  if (pathname === "/securite-compte") return <AccountSecurityPage />;
  const teacher = /^\/classes\/([0-9a-f-]{36})\/fiches-formateur$/i.exec(pathname);
  if (teacher?.[1]) return <TrainerCasesPage id={teacher[1]} />;
  if (pathname === "/galerie") return <Gallery />;
  if (pathname === "/exercices") return <ExercisesPage exerciseId={null} />;
  const exercise = /^\/exercices\/([0-9a-f-]{36})$/.exec(pathname);
  if (exercise?.[1]) return <ExercisesPage exerciseId={exercise[1]} />;
  const evaluation = /^\/evaluation\/([a-z2-7]{12})$/.exec(pathname);
  if (evaluation?.[1]) return <EvaluationPage code={evaluation[1]} />;
  if (pathname === "/connexion") return <SignInPage />;
  if (pathname === "/inscription") return <SignInPage initialTab="register" />;
  if (pathname === "/verifier-email") return <VerifyNoticePage />;
  if (pathname === "/confirmer-email") return <ConfirmEmailPage />;
  if (pathname === "/mot-de-passe-oublie") return <ForgotPasswordPage />;
  if (pathname === "/reinitialiser-mot-de-passe") return <ResetPasswordPage />;
  if (pathname === "/") return null;
  return <NotFoundPage />;
}

export function App() {
  const pathname = usePathname();
  const connected = useSyncExternalStore(subscribeConnection, online);

  useEffect(() => {
    // L'accès invité ouvre directement le laboratoire.
    if (pathname === "/") navigate("/laboratoire", { replace: true });
  }, [pathname]);

  return (
    <div className="flex h-dvh flex-col">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-canvas focus:p-2 focus:text-text">{app.skipNavigation}</a>
      <header className="shrink-0 border-b border-border bg-canvas">
        {/* Petit écran : la navigation passe sur une seconde ligne, rien ne déborde à 360 px. */}
        <div className="flex min-h-12 flex-wrap items-center gap-x-6 gap-y-1 px-4 py-1 sm:py-0">
          <Link to="/laboratoire" aria-label={app.homeLabel} className="flex items-center gap-2 rounded-sm">
            <LogoMark size={26} />
            <span className="text-base font-semibold tracking-wide text-text">{app.name}</span>
          </Link>
          <nav aria-label={app.mainNav} className="order-last w-full sm:order-none sm:w-auto">
            <ul className="flex gap-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="inline-flex min-h-9 items-center rounded-sm px-3 text-sm text-text-muted underline-offset-4 transition-colors duration-(--duration-fast) hover:text-text aria-[current=page]:font-semibold aria-[current=page]:text-text aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-2"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <AccountMenu />
            <ThemeToggle />
          </div>
        </div>
      </header>
      {!connected && <p role="status" className="shrink-0 border-b border-border bg-surface px-4 py-2 text-sm text-text">{app.offline}</p>}
      <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto">
        <Suspense fallback={<p role="status" className="p-4 text-sm text-text-muted">{app.loadingPage}</p>}>
          <CurrentPage pathname={pathname} />
        </Suspense>
      </main>
    </div>
  );
}

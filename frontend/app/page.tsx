"use client";

import { useEffect, useRef, useState } from "react";

// =========================================================
// CONFIG
// =========================================================

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ??
  "http://127.0.0.1:8001";


// =========================================================
// TYPES
// =========================================================

type Page =
  | "Dashboard"
  | "AI Inspection"
  | "Inspection History"
  | "Analytics"
  | "Model Monitoring"
  | "Settings";

type InspectionStatus =
  | "PASS"
  | "REVIEW"
  | "ALERT";

type InspectionResult = {
  success: boolean;
  inspection_id: string;
  original_filename: string;
  stored_filename: string;
  file_size: number;
  content_type: string;
  status: string;
  prediction: "NORMAL" | "ANOMALOUS";
  severity: string;
  anomaly_score: number;
  threshold: number;
  heatmap: string | null;
  overlay: string | null;
};

type Inspection = {
  id: string;
  product: string;
  score: number;
  threshold: number;
  status: InspectionStatus;
  time: number;
};

type ViewMode =
  | "Original"
  | "Overlay"
  | "Heatmap"
  | "Compare";


// =========================================================
// NAVIGATION
// =========================================================

const NAVIGATION: {
  name: Page;
  icon: string;
}[] = [
  { name: "Dashboard", icon: "⌂" },
  { name: "AI Inspection", icon: "✦" },
  { name: "Inspection History", icon: "◷" },
  { name: "Analytics", icon: "▥" },
  { name: "Model Monitoring", icon: "◎" },
];


// =========================================================
// HELPERS
// =========================================================

const resultUrl = (filename: string) =>
  `${API_BASE}/inspect/heatmap/${filename}`;

const formatScore = (value: number) =>
  Number(value).toFixed(6);

const formatTime = (time: number) =>
  new Date(time).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1024 / 1024).toFixed(2)} MB`;


// =========================================================
// BACKEND HEALTH
// =========================================================

function useBackendHealth() {

  // null = still checking
  const [online, setOnline] =
    useState<boolean | null>(null);

  useEffect(() => {

    let cancelled = false;

    const check = async () => {
      try {
        const response = await fetch(
          `${API_BASE}/health`,
          { cache: "no-store" }
        );
        if (!cancelled) setOnline(response.ok);
      } catch {
        if (!cancelled) setOnline(false);
      }
    };

    check();

    const interval = setInterval(check, 15000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };

  }, []);

  return online;
}


// =========================================================
// MAIN APPLICATION
// =========================================================

export default function Home() {

  const [activePage, setActivePage] =
    useState<Page>("Dashboard");

  const [history, setHistory] =
    useState<Inspection[]>([]);

  const online = useBackendHealth();

  const navigate = (page: Page) => {
    setActivePage(page);
  };

  const recordInspection = (
    result: InspectionResult
  ) => {
    setHistory((previous) => [
      {
        id: result.inspection_id,
        product: result.original_filename,
        score: result.anomaly_score,
        threshold: result.threshold,
        status:
          result.prediction === "ANOMALOUS"
            ? "ALERT"
            : "PASS",
        time: Date.now(),
      },
      ...previous,
    ]);
  };

  return (
    <main className="min-h-screen bg-[#05070a] text-white">

      <div className="flex min-h-screen">

        {/* SIDEBAR */}

        <Sidebar
          activePage={activePage}
          navigate={navigate}
          online={online}
        />


        {/* MAIN CONTENT */}

        <section className="min-w-0 flex-1">

          {/* TOP BAR */}

          <header className="flex h-[78px] items-center justify-between border-b border-white/[0.07] px-6 md:px-10">

            <div>

              <p className="text-[10px] tracking-[0.2em] text-gray-600">
                PHARMAINSPECT AI
              </p>

              <p className="mt-1 text-xs text-gray-500">
                {activePage}
              </p>

            </div>


            <div className="flex items-center gap-4">

              <BackendPill online={online} />

              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-400/20 bg-cyan-400/10 text-xs font-semibold text-cyan-300">
                AD
              </div>

            </div>

          </header>


          {/* MOBILE NAVIGATION */}

          <nav className="flex gap-2 overflow-x-auto border-b border-white/[0.07] px-4 py-3 lg:hidden">

            {[...NAVIGATION, { name: "Settings" as Page, icon: "⚙" }].map((item) => (

              <button
                key={item.name}
                onClick={() => navigate(item.name)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs transition ${
                  activePage === item.name
                    ? "bg-cyan-400/[0.1] text-cyan-300"
                    : "text-gray-500 hover:text-white"
                }`}
              >
                <span>{item.icon}</span>
                {item.name}
              </button>

            ))}

          </nav>


          {/* PAGE */}

          <div className="p-6 md:p-10">

            {activePage === "Dashboard" && (
              <Dashboard
                navigate={navigate}
                history={history}
                online={online}
              />
            )}

            {/* Kept mounted so the current result survives navigation */}
            <div className={activePage === "AI Inspection" ? "" : "hidden"}>
              <InspectionPage
                onComplete={recordInspection}
                online={online}
              />
            </div>

            {activePage === "Inspection History" && (
              <HistoryPage history={history} />
            )}

            {activePage === "Analytics" && (
              <AnalyticsPage />
            )}

            {activePage === "Model Monitoring" && (
              <ModelMonitoringPage />
            )}

            {activePage === "Settings" && (
              <SettingsPage />
            )}

          </div>

        </section>

      </div>

    </main>
  );
}


// =========================================================
// BACKEND STATUS PILL
// =========================================================

function BackendPill({
  online,
}: {
  online: boolean | null;
}) {

  const style =
    online === null
      ? { dot: "bg-gray-500", text: "text-gray-400", label: "Connecting…" }
      : online
        ? { dot: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]", text: "text-gray-300", label: "AI Engine Online" }
        : { dot: "bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.8)]", text: "text-red-300", label: "Backend Offline" };

  return (

    <div className="hidden items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-2 sm:flex">

      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />

      <span className={`text-[11px] ${style.text}`}>
        {style.label}
      </span>

    </div>

  );
}


// =========================================================
// SIDEBAR
// =========================================================

function Sidebar({
  activePage,
  navigate,
  online,
}: {
  activePage: Page;
  navigate: (page: Page) => void;
  online: boolean | null;
}) {

  return (

    <aside className="hidden w-[250px] shrink-0 border-r border-white/[0.07] bg-[#080b10] lg:flex lg:flex-col">

      {/* LOGO */}

      <div className="border-b border-white/[0.07] px-7 py-7">

        <button
          onClick={() => navigate("Dashboard")}
          className="flex items-center gap-3 text-left"
        >

          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400 text-black shadow-[0_0_25px_rgba(34,211,238,0.25)]">

            <span className="text-lg font-black">
              P
            </span>

          </div>


          <div>

            <h1 className="text-[15px] font-bold tracking-[0.16em]">

              PHARMA

              <span className="text-cyan-400">
                INSPECT
              </span>

            </h1>

            <p className="mt-0.5 text-[9px] tracking-[0.2em] text-gray-600">
              AI QUALITY INTELLIGENCE
            </p>

          </div>

        </button>

      </div>


      {/* NAVIGATION */}

      <div className="flex-1 px-4 py-7">

        <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.2em] text-gray-600">
          WORKSPACE
        </p>


        <nav className="space-y-1">

          {NAVIGATION.map((item) => {

            const selected =
              activePage === item.name;

            return (

              <button
                key={item.name}
                onClick={() => navigate(item.name)}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[13px] transition-all ${
                  selected
                    ? "bg-cyan-400/[0.08] text-cyan-300"
                    : "text-gray-500 hover:bg-white/[0.035] hover:text-white"
                }`}
              >

                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm ${
                    selected
                      ? "bg-cyan-400/10 text-cyan-300"
                      : "bg-white/[0.025] text-gray-600"
                  }`}
                >
                  {item.icon}
                </span>


                {item.name}


                {selected && (

                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.8)]" />

                )}

              </button>

            );

          })}

        </nav>


        <p className="mb-3 mt-10 px-3 text-[10px] font-semibold tracking-[0.2em] text-gray-600">
          SYSTEM
        </p>


        <button
          onClick={() => navigate("Settings")}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[13px] transition ${
            activePage === "Settings"
              ? "bg-cyan-400/[0.08] text-cyan-300"
              : "text-gray-500 hover:bg-white/[0.035] hover:text-white"
          }`}
        >

          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.025]">
            ⚙
          </span>

          Settings

        </button>

      </div>


      {/* SYSTEM STATUS */}

      <div className="m-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">

        <div className="flex items-center justify-between">

          <span className="text-[10px] tracking-[0.15em] text-gray-600">
            BACKEND
          </span>

          <span
            className={`flex items-center gap-1.5 text-[10px] ${
              online === null
                ? "text-gray-500"
                : online
                  ? "text-emerald-400"
                  : "text-red-400"
            }`}
          >

            <span
              className={`h-1.5 w-1.5 rounded-full ${
                online === null
                  ? "bg-gray-500"
                  : online
                    ? "bg-emerald-400"
                    : "bg-red-400"
              }`}
            />

            {online === null
              ? "CHECKING"
              : online
                ? "ONLINE"
                : "OFFLINE"}

          </span>

        </div>


        <p className="mt-3 truncate font-mono text-[10px] text-gray-600">
          {API_BASE}
        </p>

      </div>

    </aside>
  );
}


// =========================================================
// DASHBOARD
// =========================================================

function Dashboard({
  navigate,
  history,
  online,
}: {
  navigate: (page: Page) => void;
  history: Inspection[];
  online: boolean | null;
}) {

  const total = history.length;

  const anomalies = history.filter(
    (item) => item.status === "ALERT"
  ).length;

  const passRate =
    total > 0
      ? `${(((total - anomalies) / total) * 100).toFixed(1)}%`
      : "—";

  const averageScore =
    total > 0
      ? formatScore(
          history.reduce((sum, item) => sum + item.score, 0) / total
        )
      : "—";

  const threshold =
    history[0]?.threshold;

  return (
    <>

      <div className="mb-8">

        <p className="mb-2 text-[11px] tracking-[0.22em] text-cyan-400">
          AI QUALITY CONTROL
        </p>


        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">

          <div>

            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Quality Intelligence
            </h2>

            <p className="mt-2 max-w-xl text-sm leading-6 text-gray-500">
              Visual inspection and anomaly localization
              for pharmaceutical manufacturing.
            </p>

          </div>


          <button
            onClick={() => navigate("AI Inspection")}
            className="rounded-xl bg-cyan-400 px-5 py-3 text-xs font-bold tracking-wide text-black transition hover:bg-cyan-300"
          >
            + NEW INSPECTION
          </button>

        </div>

      </div>


      {/* KPI CARDS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          label="INSPECTIONS"
          value={String(total)}
          change="SESSION"
          description="run since page load"
        />

        <MetricCard
          label="PASS RATE"
          value={passRate}
          change="SESSION"
          description="classified normal"
        />

        <MetricCard
          label="ANOMALIES DETECTED"
          value={String(anomalies)}
          change={anomalies > 0 ? "REVIEW" : "CLEAR"}
          description="above decision threshold"
          warning={anomalies > 0}
        />

        <MetricCard
          label="AVG ANOMALY SCORE"
          value={averageScore}
          change="MSE"
          description="mean reconstruction error"
        />

      </div>


      {/* MAIN DASHBOARD */}

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[1.5fr_1fr]">


        {/* INSPECTION ENGINE */}

        <div className="rounded-2xl border border-white/[0.07] bg-[#090d13] p-6">

          <div className="flex items-start justify-between">

            <div>

              <p className="text-[10px] tracking-[0.2em] text-gray-600">
                INSPECTION ENGINE
              </p>

              <h3 className="mt-2 text-xl font-semibold">
                AI Visual Analysis
              </h3>

            </div>


            <span className="rounded-full border border-cyan-400/15 bg-cyan-400/[0.06] px-3 py-1.5 text-[10px] text-cyan-300">
              MODEL v1.0
            </span>

          </div>


          <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">

            {[
              ["01", "UPLOAD", "Pill image"],
              ["02", "RECONSTRUCT", "Autoencoder"],
              ["03", "ERROR MAP", "Pixel-wise MSE"],
              ["04", "DECISION", "Score vs threshold"],
            ].map(([number, label, hint]) => (

              <div
                key={label}
                className="rounded-xl border border-white/[0.06] bg-black/20 p-3"
              >

                <p className="text-[9px] text-cyan-400">
                  {number}
                </p>

                <p className="mt-2 text-[10px] font-semibold text-gray-300">
                  {label}
                </p>

                <p className="mt-1 text-[10px] text-gray-600">
                  {hint}
                </p>

              </div>

            ))}

          </div>


          <button
            onClick={() => navigate("AI Inspection")}
            className="mt-6 w-full rounded-2xl border border-dashed border-white/[0.12] bg-black/20 px-6 py-12 text-center transition hover:border-cyan-400/30 hover:bg-cyan-400/[0.015]"
          >

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.06] text-xl text-cyan-300">
              ↑
            </div>

            <h4 className="mt-5 text-sm font-semibold">
              Open AI Inspection
            </h4>

            <p className="mt-2 text-xs text-gray-600">
              Upload an image to get a verdict and an anomaly heatmap.
            </p>

          </button>

        </div>


        {/* MODEL STATUS */}

        <div className="rounded-2xl border border-white/[0.07] bg-[#090d13] p-6">

          <p className="text-[10px] tracking-[0.2em] text-gray-600">
            MODEL INTELLIGENCE
          </p>

          <h3 className="mt-2 text-xl font-semibold">
            AI Engine Status
          </h3>


          <div
            className={`mt-7 rounded-xl border p-4 ${
              online === false
                ? "border-red-400/15 bg-red-400/[0.03]"
                : "border-emerald-400/10 bg-emerald-400/[0.025]"
            }`}
          >

            <div className="flex justify-between">

              <span className="text-xs text-gray-400">
                Anomaly Detection API
              </span>

              <span
                className={`text-[10px] ${
                  online === false
                    ? "text-red-400"
                    : online
                      ? "text-emerald-400"
                      : "text-gray-500"
                }`}
              >
                {online === null
                  ? "CHECKING"
                  : online
                    ? "READY"
                    : "UNREACHABLE"}
              </span>

            </div>

            {online === false && (

              <p className="mt-3 text-[11px] leading-5 text-gray-500">
                Start FastAPI with{" "}
                <code className="text-gray-300">
                  uvicorn backend.main:app --port 8001
                </code>
              </p>

            )}

          </div>


          <div className="mt-6 space-y-5">

            <AIStat
              label="Model"
              value="pill_autoencoder"
            />

            <AIStat
              label="Input size"
              value="128 × 128 RGB"
            />

            <AIStat
              label="Decision threshold"
              value={threshold !== undefined ? formatScore(threshold) : "—"}
            />

            <AIStat
              label="Training data"
              value="MVTec AD · pill"
            />

          </div>

        </div>

      </div>


      {/* RECENT INSPECTIONS */}

      <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#090d13]">

        <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-5">

          <div>

            <p className="text-[10px] tracking-[0.2em] text-gray-600">
              ACTIVITY
            </p>

            <h3 className="mt-1 text-lg font-semibold">
              Recent Inspections
            </h3>

          </div>


          <button
            onClick={() =>
              navigate("Inspection History")
            }
            className="text-[11px] text-cyan-400 hover:text-cyan-300"
          >
            View all →
          </button>

        </div>


        <InspectionTable items={history.slice(0, 5)} />

      </div>

    </>
  );
}


// =========================================================
// AI INSPECTION
// =========================================================

function InspectionPage({
  onComplete,
  online,
}: {
  onComplete: (result: InspectionResult) => void;
  online: boolean | null;
}) {

  const inputRef =
    useRef<HTMLInputElement>(null);

  const [file, setFile] =
    useState<File | null>(null);

  const [image, setImage] =
    useState<string | null>(null);

  const [status, setStatus] =
    useState<
      "WAITING"
      | "IMAGE_READY"
      | "PROCESSING"
      | "COMPLETE"
      | "ERROR"
    >("WAITING");

  const [result, setResult] =
    useState<InspectionResult | null>(null);

  const [error, setError] =
    useState("");

  const [dragging, setDragging] =
    useState(false);

  const [view, setView] =
    useState<ViewMode>("Original");


  // Release the previous preview URL when it is replaced
  useEffect(() => {
    return () => {
      if (image) URL.revokeObjectURL(image);
    };
  }, [image]);


  // -------------------------------------------------------
  // SELECT IMAGE
  // -------------------------------------------------------

  const selectImage = () => {
    inputRef.current?.click();
  };


  const handleFile = (
    selected: File | undefined
  ) => {

    if (!selected) {
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
    ];

    if (!allowedTypes.includes(selected.type)) {
      setError("Please select a JPG, JPEG or PNG image.");
      return;
    }

    setFile(selected);
    setImage(URL.createObjectURL(selected));
    setStatus("IMAGE_READY");
    setResult(null);
    setView("Original");
    setError("");

  };


  // -------------------------------------------------------
  // SEND IMAGE TO FASTAPI
  // -------------------------------------------------------

  const startInspection = async () => {

    if (!file) {
      setError("Please select an image first.");
      return;
    }

    setStatus("PROCESSING");
    setError("");

    let response: Response;

    try {

      const formData = new FormData();
      formData.append("file", file);

      response = await fetch(
        `${API_BASE}/inspect/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

    } catch (err) {

      console.error("Inspection upload error:", err);
      setStatus("ERROR");
      setError(
        `Could not connect to the PharmaInspect AI backend at ${API_BASE}. Make sure FastAPI is running.`
      );
      return;

    }

    try {

      if (!response.ok) {
        throw new Error(`Backend returned ${response.status}.`);
      }

      const data: InspectionResult = await response.json();

      if (!data.success) {
        throw new Error(
          (data as unknown as { error?: string }).error ||
          "Inspection failed."
        );
      }

      setResult(data);
      setStatus("COMPLETE");
      setView(data.overlay ? "Overlay" : "Heatmap");
      onComplete(data);

    } catch (err) {

      setStatus("ERROR");
      setError(
        err instanceof Error
          ? err.message
          : "Inspection failed."
      );

    }

  };


  const reset = () => {
    setFile(null);
    setImage(null);
    setResult(null);
    setStatus("WAITING");
    setView("Original");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };


  return (
    <>

      <PageHeading
        eyebrow="AI QUALITY CONTROL"
        title="AI Inspection"
        description="Upload a pill image. The autoencoder reconstructs it, and the regions it cannot reconstruct are highlighted as potential defects."
      />


      {online === false && (

        <div className="mb-5 rounded-xl border border-red-400/15 bg-red-400/[0.04] px-4 py-3 text-xs text-red-300">
          Backend at {API_BASE} is not responding. Inspections will fail until FastAPI is running.
        </div>

      )}


      {/* HIDDEN FILE INPUT */}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg"
        className="hidden"
        onChange={(event) => {
          handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />


      {/* MAIN GRID */}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.45fr_1fr]">


        {/* VISUAL PANEL */}

        <div className="rounded-2xl border border-white/[0.07] bg-[#090d13] p-6">

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div>

              <p className="text-[10px] tracking-[0.2em] text-gray-600">
                {result ? "ANOMALY LOCALIZATION" : "INSPECTION INPUT"}
              </p>

              <h3 className="mt-2 text-xl font-semibold">
                {result ? "Visual Explanation" : "Visual Sample"}
              </h3>

            </div>


            {image && (

              <ViewTabs
                view={view}
                setView={setView}
                hasResult={!!result}
                hasOverlay={!!result?.overlay}
              />

            )}

          </div>


          {!image ? (

            /* DROP ZONE */

            <button
              onClick={selectImage}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                handleFile(event.dataTransfer.files?.[0]);
              }}
              className={`mt-7 flex min-h-[420px] w-full flex-col items-center justify-center rounded-2xl border border-dashed transition ${
                dragging
                  ? "border-cyan-400/60 bg-cyan-400/[0.05]"
                  : "border-white/[0.12] bg-black/20 hover:border-cyan-400/40 hover:bg-cyan-400/[0.02]"
              }`}
            >

              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.06] text-2xl text-cyan-300">
                ↑
              </div>

              <h3 className="mt-6 text-sm font-semibold">
                {dragging ? "Drop to load image" : "Drag & drop or click to upload"}
              </h3>

              <p className="mt-2 max-w-sm text-center text-xs leading-5 text-gray-600">
                PNG or JPEG pill image, e.g. from data/mvtec/pill/test.
              </p>

              <span className="mt-6 rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-semibold text-black">
                Select Image
              </span>

            </button>

          ) : (

            <div className="mt-6">

              <ImageViewer
                original={image}
                result={result}
                view={view}
                processing={status === "PROCESSING"}
              />


              {result && view !== "Original" && (
                <HeatmapLegend />
              )}


              {/* FILE INFO */}

              <div className="mt-5 flex items-center justify-between gap-4">

                <div className="min-w-0">

                  <p className="truncate text-xs text-gray-300">
                    {file?.name}
                  </p>

                  <p className="mt-1 text-[10px] text-gray-600">
                    {file ? formatBytes(file.size) : ""}
                  </p>

                </div>


                <div className="flex shrink-0 gap-2">

                  <button
                    onClick={selectImage}
                    disabled={status === "PROCESSING"}
                    className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-gray-400 hover:text-white disabled:opacity-40"
                  >
                    Change
                  </button>

                  <button
                    onClick={reset}
                    disabled={status === "PROCESSING"}
                    className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-gray-400 hover:text-white disabled:opacity-40"
                  >
                    Clear
                  </button>

                </div>

              </div>


              {/* START */}

              {status !== "COMPLETE" && (

                <button
                  onClick={startInspection}
                  disabled={status === "PROCESSING"}
                  className="mt-5 w-full rounded-xl bg-cyan-400 py-3 text-xs font-bold text-black transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {status === "PROCESSING"
                    ? "ANALYZING…"
                    : status === "ERROR"
                      ? "RETRY INSPECTION"
                      : "START AI INSPECTION"}
                </button>

              )}

              {status === "COMPLETE" && (

                <button
                  onClick={selectImage}
                  className="mt-5 w-full rounded-xl border border-cyan-400/30 bg-cyan-400/[0.06] py-3 text-xs font-bold text-cyan-300 transition hover:bg-cyan-400/[0.12]"
                >
                  INSPECT ANOTHER IMAGE
                </button>

              )}

            </div>

          )}


          {/* VALIDATION ERROR (before upload) */}

          {error && status !== "ERROR" && (

            <div className="mt-4 rounded-xl border border-red-400/15 bg-red-400/[0.04] p-4">

              <p className="text-xs text-red-400">
                {error}
              </p>

            </div>

          )}

        </div>


        {/* RESULT PANEL */}

        <div className="rounded-2xl border border-white/[0.07] bg-[#090d13] p-6">

          <p className="text-[10px] tracking-[0.2em] text-gray-600">
            AI INSPECTION RESULT
          </p>

          <h3 className="mt-2 text-xl font-semibold">
            Inspection Status
          </h3>


          {status === "WAITING" && (
            <EmptyResult />
          )}


          {status === "IMAGE_READY" && (

            <div className="mt-8 rounded-xl border border-cyan-400/10 bg-cyan-400/[0.025] p-5">

              <p className="text-xs text-cyan-300">
                IMAGE READY
              </p>

              <p className="mt-3 text-sm leading-6 text-gray-400">
                Start the inspection to get a verdict, an anomaly
                score and a heatmap of suspicious regions.
              </p>

            </div>

          )}


          {status === "PROCESSING" && (

            <div className="mt-8 space-y-4">

              {[
                "Uploading image",
                "Reconstructing with autoencoder",
                "Computing error map & heatmap",
              ].map((step) => (

                <div
                  key={step}
                  className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3"
                >
                  <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
                  <span className="text-xs text-gray-400">{step}</span>
                </div>

              ))}

            </div>

          )}


          {status === "COMPLETE" && result && (
            <ResultSummary result={result} />
          )}


          {status === "ERROR" && (

            <div className="mt-7 rounded-xl border border-red-400/15 bg-red-400/[0.04] p-5">

              <p className="text-xs font-semibold text-red-400">
                INSPECTION FAILED
              </p>

              <p className="mt-3 text-sm leading-6 text-gray-400">
                {error}
              </p>

            </div>

          )}

        </div>

      </div>

    </>
  );
}


// =========================================================
// VIEW TABS
// =========================================================

function ViewTabs({
  view,
  setView,
  hasResult,
  hasOverlay,
}: {
  view: ViewMode;
  setView: (view: ViewMode) => void;
  hasResult: boolean;
  hasOverlay: boolean;
}) {

  const modes: ViewMode[] =
    ["Original", "Overlay", "Heatmap", "Compare"];

  const enabled = (mode: ViewMode) =>
    mode === "Original" ||
    (hasResult && (mode === "Heatmap" || hasOverlay));

  return (

    <div className="flex rounded-xl border border-white/[0.07] bg-black/30 p-1">

      {modes.map((mode) => (

        <button
          key={mode}
          disabled={!enabled(mode)}
          onClick={() => setView(mode)}
          className={`rounded-lg px-3 py-1.5 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-30 ${
            view === mode
              ? "bg-cyan-400/15 text-cyan-300"
              : "text-gray-500 hover:text-white"
          }`}
        >
          {mode}
        </button>

      ))}

    </div>

  );
}


// =========================================================
// IMAGE VIEWER
// =========================================================

function ImageViewer({
  original,
  result,
  view,
  processing,
}: {
  original: string;
  result: InspectionResult | null;
  view: ViewMode;
  processing: boolean;
}) {

  const [split, setSplit] =
    useState(50);

  const heatmapSrc =
    result?.heatmap ? resultUrl(result.heatmap) : null;

  const overlaySrc =
    result?.overlay ? resultUrl(result.overlay) : null;

  const layerSrc =
    view === "Heatmap"
      ? heatmapSrc
      : view === "Overlay" || view === "Compare"
        ? overlaySrc
        : null;

  return (

    <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-black">

      {/* Base image keeps the frame size for every mode */}
      <img
        src={original}
        alt="Inspection sample"
        className="mx-auto block max-h-[520px] w-full object-contain"
      />


      {layerSrc && (

        <ResultLayer
          key={layerSrc}
          src={layerSrc}
          alt={view === "Heatmap" ? "Anomaly heatmap" : "Anomaly overlay"}
          clip={view === "Compare" ? split : 0}
        />

      )}


      {view === "Compare" && layerSrc && (

        <>

          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/80 shadow-[0_0_10px_rgba(0,0,0,0.6)]"
            style={{ left: `${split}%` }}
          >
            <span className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xs font-bold text-black">
              ⇔
            </span>
          </div>

          <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-black/60 px-2 py-1 text-[10px] tracking-wider text-gray-200">
            ORIGINAL
          </span>

          <span className="pointer-events-none absolute top-3 right-3 rounded-md bg-black/60 px-2 py-1 text-[10px] tracking-wider text-gray-200">
            AI OVERLAY
          </span>

          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(event) => setSplit(Number(event.target.value))}
            aria-label="Comparison slider"
            className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
          />

        </>

      )}


      {processing && (

        <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-[1px]">

          <div className="absolute inset-x-0 h-0.5 animate-[scan_1.6s_ease-in-out_infinite] bg-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.9)]" />

          <span className="rounded-lg bg-black/70 px-3 py-2 text-xs text-cyan-300">
            Analyzing image…
          </span>

        </div>

      )}

    </div>

  );
}


// =========================================================
// RESULT LAYER (heatmap / overlay image from backend)
// =========================================================

function ResultLayer({
  src,
  alt,
  clip,
}: {
  src: string;
  alt: string;
  clip: number;
}) {

  const [state, setState] =
    useState<"loading" | "loaded" | "failed">("loading");

  return (
    <>

      <img
        src={src}
        alt={alt}
        onLoad={() => setState("loaded")}
        onError={() => setState("failed")}
        className="absolute inset-0 h-full w-full object-contain"
        style={{
          clipPath: `inset(0 0 0 ${clip}%)`,
          opacity: state === "loaded" ? 1 : 0,
        }}
      />

      {state === "loading" && (
        <span className="absolute bottom-3 left-3 rounded-md bg-black/70 px-2 py-1 text-[10px] text-gray-300">
          Loading heatmap…
        </span>
      )}

      {state === "failed" && (
        <div className="absolute inset-x-3 bottom-3 rounded-lg border border-red-400/20 bg-black/80 p-3 text-[11px] text-red-300">
          Could not load {alt.toLowerCase()} from {src}
        </div>
      )}

    </>
  );
}


// =========================================================
// HEATMAP LEGEND
// =========================================================

function HeatmapLegend() {

  return (

    <div className="mt-4">

      <div
        className="h-2 rounded-full"
        style={{
          background:
            "linear-gradient(to right, #00007f, #0000ff, #00ffff, #ffff00, #ff0000, #7f0000)",
        }}
      />

      <div className="mt-1.5 flex justify-between text-[10px] text-gray-500">
        <span>Low reconstruction error</span>
        <span>High</span>
      </div>

      <p className="mt-2 text-[10px] leading-4 text-gray-600">
        Colors are scaled per image: they show where this sample differs most
        from what the model expects. Use the anomaly score for the verdict.
      </p>

    </div>

  );
}


// =========================================================
// RESULT SUMMARY
// =========================================================

function ResultSummary({
  result,
}: {
  result: InspectionResult;
}) {

  const anomalous =
    result.prediction === "ANOMALOUS";

  // Gauge spans 0 → 2× threshold (or further if the score is higher)
  const scaleMax =
    Math.max(result.threshold * 2, result.anomaly_score * 1.1);

  const scorePosition =
    Math.min((result.anomaly_score / scaleMax) * 100, 100);

  const thresholdPosition =
    (result.threshold / scaleMax) * 100;

  const ratio =
    (result.anomaly_score / result.threshold) * 100;

  return (

    <div className="mt-7 space-y-4">


      {/* VERDICT */}

      <div
        className={`rounded-xl border p-5 ${
          anomalous
            ? "border-red-400/25 bg-red-400/[0.05]"
            : "border-emerald-400/25 bg-emerald-400/[0.05]"
        }`}
      >

        <div className="flex items-center justify-between">

          <p
            className={`text-[10px] font-semibold tracking-[0.15em] ${
              anomalous ? "text-red-400" : "text-emerald-400"
            }`}
          >
            AI VERDICT
          </p>

          <StatusBadge status={anomalous ? "ALERT" : "PASS"} />

        </div>

        <p
          className={`mt-3 text-3xl font-semibold ${
            anomalous ? "text-red-400" : "text-emerald-400"
          }`}
        >
          {anomalous ? "Anomaly detected" : "Normal"}
        </p>

        <p className="mt-1 text-xs text-gray-500">
          Severity {result.severity} · {result.inspection_id}
        </p>

      </div>


      {/* SCORE GAUGE */}

      <div className="rounded-xl border border-white/[0.07] bg-[#0c1118] p-4">

        <div className="flex items-end justify-between">

          <div>

            <p className="text-[10px] tracking-[0.15em] text-gray-600">
              ANOMALY SCORE
            </p>

            <p className="mt-1 font-mono text-xl font-semibold text-white">
              {formatScore(result.anomaly_score)}
            </p>

          </div>

          <p className="text-right text-[11px] text-gray-500">
            {ratio.toFixed(1)}% of threshold
          </p>

        </div>


        <div className="relative mt-4 h-2 rounded-full bg-white/[0.06]">

          <div
            className={`h-2 rounded-full ${
              anomalous ? "bg-red-400" : "bg-emerald-400"
            }`}
            style={{ width: `${Math.max(scorePosition, 1)}%` }}
          />

          <div
            className="absolute -top-1 h-4 w-0.5 bg-orange-300"
            style={{ left: `${thresholdPosition}%` }}
          />

        </div>


        <div className="relative mt-2 h-4 text-[10px] text-gray-500">

          <span className="absolute left-0">0</span>

          <span
            className="absolute -translate-x-1/2 text-orange-300"
            style={{ left: `${thresholdPosition}%` }}
          >
            threshold {formatScore(result.threshold)}
          </span>

        </div>

      </div>


      {/* DETAILS */}

      <div className="rounded-xl border border-white/[0.07] bg-[#0c1118] p-4">

        <p className="text-[10px] tracking-[0.15em] text-gray-600">
          INSPECTION DETAILS
        </p>

        <div className="mt-4 space-y-3">

          <ResultRow
            label="Original file"
            value={result.original_filename}
          />

          <ResultRow
            label="Stored as"
            value={result.stored_filename}
          />

          <ResultRow
            label="File size"
            value={formatBytes(result.file_size)}
          />

          <ResultRow
            label="Backend status"
            value={result.status}
          />

        </div>


        <div className="mt-4 flex gap-2">

          {result.heatmap && (

            <a
              href={resultUrl(result.heatmap)}
              target="_blank"
              rel="noreferrer"
              className="flex-1 rounded-lg border border-white/10 py-2 text-center text-[11px] text-gray-400 hover:text-white"
            >
              Open heatmap ↗
            </a>

          )}

          {result.overlay && (

            <a
              href={resultUrl(result.overlay)}
              target="_blank"
              rel="noreferrer"
              className="flex-1 rounded-lg border border-white/10 py-2 text-center text-[11px] text-gray-400 hover:text-white"
            >
              Open overlay ↗
            </a>

          )}

        </div>

      </div>

    </div>

  );
}


// =========================================================
// HISTORY PAGE
// =========================================================

function HistoryPage({
  history,
}: {
  history: Inspection[];
}) {

  return (
    <>

      <PageHeading
        eyebrow="ACTIVITY"
        title="Inspection History"
        description="Inspections run in this browser session and their AI decisions."
      />


      <div className="rounded-2xl border border-white/[0.07] bg-[#090d13]">

        <div className="border-b border-white/[0.06] px-6 py-5">

          <p className="text-[10px] tracking-[0.2em] text-gray-600">
            INSPECTIONS
          </p>

          <h3 className="mt-1 text-lg font-semibold">
            {history.length} this session
          </h3>

        </div>


        <InspectionTable items={history} />

      </div>

    </>
  );
}


// =========================================================
// ANALYTICS PAGE
// =========================================================

function AnalyticsPage() {

  return (
    <>

      <PageHeading
        eyebrow="QUALITY ANALYTICS"
        title="Inspection Analytics"
        description="Monitor inspection volume, quality trends and anomaly patterns. (Sample data)"
      />


      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">

        <MetricCard
          label="INSPECTION VOLUME"
          value="1,248"
          change="+12.4%"
          description="monthly inspections"
        />

        <MetricCard
          label="ANOMALY RATE"
          value="3.4%"
          change="-0.8%"
          description="detected deviations"
        />

        <MetricCard
          label="REVIEW RATE"
          value="1.8%"
          change="-0.4%"
          description="human review required"
        />

      </div>


      <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#090d13] p-6">

        <p className="text-[10px] tracking-[0.2em] text-gray-600">
          QUALITY TREND
        </p>

        <h3 className="mt-2 text-xl font-semibold">
          Inspection Performance
        </h3>


        <div className="mt-8 flex h-56 items-end gap-3">

          {[45, 60, 52, 75, 68, 88, 79, 94, 82, 96, 89, 98].map(
            (height, index) => (

              <div
                key={index}
                className="flex-1 rounded-t-lg bg-cyan-400/30 transition hover:bg-cyan-400/60"
                style={{
                  height: `${height}%`,
                }}
              />

            )
          )}

        </div>


        <div className="mt-3 flex justify-between text-[9px] text-gray-600">

          <span>JAN</span>
          <span>MAR</span>
          <span>JUN</span>
          <span>SEP</span>

        </div>

      </div>

    </>
  );
}


// =========================================================
// MODEL MONITORING
// =========================================================

function ModelMonitoringPage() {

  return (
    <>

      <PageHeading
        eyebrow="AI OPERATIONS"
        title="Model Monitoring"
        description="Monitor anomaly detection model health and inference performance. (Sample data)"
      />


      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">

        <MetricCard
          label="MODEL HEALTH"
          value="94%"
          change="STABLE"
          description="current health"
        />

        <MetricCard
          label="AVG INFERENCE"
          value="142ms"
          change="-11ms"
          description="average latency"
        />

        <MetricCard
          label="MODEL VERSION"
          value="v1.0"
          change="ACTIVE"
          description="MVTec benchmark model"
        />

      </div>


      <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#090d13] p-6">

        <div className="flex items-center justify-between">

          <div>

            <p className="text-[10px] tracking-[0.2em] text-gray-600">
              ANOMALY DETECTOR
            </p>

            <h3 className="mt-2 text-xl font-semibold">
              Model Operational Status
            </h3>

          </div>


          <span className="rounded-full bg-emerald-400/10 px-3 py-1.5 text-[10px] text-emerald-400">
            OPERATIONAL
          </span>

        </div>


        <div className="mt-8 h-3 rounded-full bg-white/[0.05]">

          <div className="h-3 w-[94%] rounded-full bg-cyan-400" />

        </div>

      </div>

    </>
  );
}


// =========================================================
// SETTINGS
// =========================================================

function SettingsPage() {

  return (
    <>

      <PageHeading
        eyebrow="SYSTEM"
        title="Settings"
        description="Configure PharmaInspect AI system preferences."
      />


      <div className="max-w-3xl rounded-2xl border border-white/[0.07] bg-[#090d13] p-6">

        <SettingRow
          title="AI Engine"
          description="Enable anomaly detection processing."
          enabled
        />

        <SettingRow
          title="Human Review"
          description="Route uncertain inspections for manual review."
          enabled
        />

        <SettingRow
          title="Model Monitoring"
          description="Track model health and inference latency."
          enabled
        />

      </div>

    </>
  );
}


// =========================================================
// PAGE HEADING
// =========================================================

function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {

  return (

    <div className="mb-8">

      <p className="text-[11px] tracking-[0.22em] text-cyan-400">
        {eyebrow}
      </p>

      <h2 className="mt-2 text-3xl font-semibold">
        {title}
      </h2>

      <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
        {description}
      </p>

    </div>

  );
}


// =========================================================
// METRIC CARD
// =========================================================

function MetricCard({
  label,
  value,
  change,
  description,
  warning = false,
}: {
  label: string;
  value: string;
  change: string;
  description: string;
  warning?: boolean;
}) {

  return (

    <div className="rounded-2xl border border-white/[0.07] bg-[#090d13] p-5 transition hover:border-white/[0.12]">

      <div className="flex justify-between">

        <p className="text-[9px] font-semibold tracking-[0.18em] text-gray-600">
          {label}
        </p>


        <span
          className={
            warning
              ? "text-[9px] text-orange-400"
              : "text-[9px] text-cyan-400"
          }
        >
          {change}
        </span>

      </div>


      <p className="mt-4 truncate text-3xl font-semibold">
        {value}
      </p>


      <p className="mt-1 text-[10px] text-gray-600">
        {description}
      </p>

    </div>

  );
}


// =========================================================
// AI STAT
// =========================================================

function AIStat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {

  return (

    <div className="flex items-end justify-between border-b border-white/[0.05] pb-4">

      <p className="text-xs text-gray-500">
        {label}
      </p>

      <p className="text-sm font-medium text-gray-200">
        {value}
      </p>

    </div>

  );
}


// =========================================================
// RESULT ROW
// =========================================================

function ResultRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {

  return (

    <div className="flex items-center justify-between gap-4 border-b border-white/[0.05] pb-3">

      <span className="text-xs text-gray-500">
        {label}
      </span>

      <span className="max-w-[65%] truncate text-right text-sm font-medium text-gray-200">
        {value}
      </span>

    </div>

  );
}


// =========================================================
// EMPTY RESULT
// =========================================================

function EmptyResult() {

  return (

    <div className="mt-7 flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.08] bg-black/10 text-center">

      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.03] text-xl text-gray-600">
        ◉
      </div>


      <p className="mt-5 text-sm text-gray-400">
        Awaiting inspection
      </p>


      <p className="mt-2 max-w-xs text-xs leading-5 text-gray-600">
        Upload an image to get a verdict, anomaly score and heatmap.
      </p>

    </div>

  );
}


// =========================================================
// SETTINGS ROW
// =========================================================

function SettingRow({
  title,
  description,
  enabled,
}: {
  title: string;
  description: string;
  enabled: boolean;
}) {

  return (

    <div className="flex items-center justify-between border-b border-white/[0.06] py-5 last:border-0">

      <div>

        <p className="text-sm font-medium text-gray-300">
          {title}
        </p>

        <p className="mt-1 text-xs text-gray-600">
          {description}
        </p>

      </div>


      <div
        className={`h-5 w-9 rounded-full p-0.5 ${
          enabled
            ? "bg-cyan-400"
            : "bg-gray-700"
        }`}
      >

        <div
          className={`h-4 w-4 rounded-full bg-white transition ${
            enabled
              ? "ml-4"
              : "ml-0"
          }`}
        />

      </div>

    </div>

  );
}


// =========================================================
// INSPECTION TABLE
// =========================================================

function InspectionTable({
  items,
}: {
  items: Inspection[];
}) {

  if (items.length === 0) {

    return (

      <div className="px-6 py-12 text-center">

        <p className="text-sm text-gray-400">
          No inspections yet
        </p>

        <p className="mt-2 text-xs text-gray-600">
          Results appear here after you run an AI inspection.
        </p>

      </div>

    );
  }

  return (

    <div className="overflow-x-auto">

      <table className="w-full min-w-[650px] text-left">

        <thead>

          <tr className="border-b border-white/[0.05] text-[9px] tracking-[0.15em] text-gray-600">

            <th className="px-6 py-4">
              INSPECTION
            </th>

            <th className="px-6 py-4">
              SAMPLE
            </th>

            <th className="px-6 py-4">
              ANOMALY SCORE
            </th>

            <th className="px-6 py-4">
              STATUS
            </th>

            <th className="px-6 py-4">
              TIME
            </th>

          </tr>

        </thead>


        <tbody>

          {items.map((item) => (

            <tr
              key={item.id}
              className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.015]"
            >

              <td className="px-6 py-4 font-mono text-xs font-medium text-gray-300">
                {item.id}
              </td>

              <td className="px-6 py-4 text-xs text-gray-500">
                {item.product}
              </td>

              <td className="px-6 py-4 font-mono text-xs text-gray-300">
                {formatScore(item.score)}
                <span className="ml-2 text-gray-600">
                  / {formatScore(item.threshold)}
                </span>
              </td>

              <td className="px-6 py-4">
                <StatusBadge status={item.status} />
              </td>

              <td className="px-6 py-4 text-xs text-gray-600">
                {formatTime(item.time)}
              </td>

            </tr>

          ))}

        </tbody>

      </table>

    </div>

  );
}


// =========================================================
// STATUS BADGE
// =========================================================

function StatusBadge({
  status,
}: {
  status: InspectionStatus;
}) {

  const styles: Record<
    InspectionStatus,
    string
  > = {

    PASS:
      "bg-emerald-400/10 text-emerald-400 border-emerald-400/15",

    REVIEW:
      "bg-orange-400/10 text-orange-400 border-orange-400/15",

    ALERT:
      "bg-red-400/10 text-red-400 border-red-400/15",

  };


  return (

    <span
      className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold tracking-wider ${styles[status]}`}
    >
      {status}
    </span>

  );
}

"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createXRStore } from "@react-three/xr";
import type { TourStyle } from "@/lib/properties";
import type { CaptureVariant, TourModel } from "@/lib/pipeline/types";
import { rooms } from "@/lib/tour-layout";
import { TourApi } from "./TourScene";

const TourScene = dynamic(() => import("./TourScene"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center text-sm text-white/80">
      Carregando tour 3D…
    </div>
  ),
});

type Props = {
  style: TourStyle;
  title: string;
  backHref: string;
  /** "embed" = dentro da página do imóvel; "full" = tela cheia (link/QR para celular) */
  variant?: "embed" | "full";
  fullHref?: string;
  /** Modelos gerados do vídeo/fotos (um por versão). Sem eles, só a maquete procedural. */
  models?: Partial<Record<CaptureVariant, TourModel>>;
  /** tela de calibração: mostra grade/haste de referência */
  calibration?: boolean;
};

type OrientationCtor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

export default function TourViewer({
  style,
  title,
  backHref,
  variant = "full",
  fullHref,
  models,
  calibration,
}: Props) {
  const [api] = useState(() => new TourApi());
  const store = useMemo(
    () =>
      createXRStore({
        emulate: false,
        controller: false,
        hand: false,
        offerSession: false,
      }),
    [],
  );

  const [furnished, setFurnished] = useState(true);
  const [room, setRoom] = useState("sala");
  const [gyroOn, setGyroOn] = useState(false);
  const [canGyro, setCanGyro] = useState(false);
  const [arSupported, setArSupported] = useState(false);
  const [hint, setHint] = useState(true);
  const [arMsg, setArMsg] = useState<string | null>(null);

  const hasModels = !!(models?.furnished || models?.empty);
  const [mode, setMode] = useState<"real" | "maquete">(
    hasModels ? "real" : "maquete",
  );
  const [modelStatus, setModelStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const wanted: CaptureVariant = furnished ? "furnished" : "empty";
  const model = models?.[wanted] ?? models?.furnished ?? models?.empty;
  const real = mode === "real" && !!model;
  const missingVariant = real && !models?.[wanted];

  useEffect(() => {
    const touch = "ontouchstart" in window;
    // detecção de recursos do navegador: só dá para saber no cliente
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanGyro(touch && typeof DeviceOrientationEvent !== "undefined");
    navigator.xr
      ?.isSessionSupported?.("immersive-ar")
      .then(setArSupported)
      .catch(() => setArSupported(false));
    const t = setTimeout(() => setHint(false), 6000);
    return () => clearTimeout(t);
  }, []);

  const toggleGyro = useCallback(async () => {
    if (gyroOn) return setGyroOn(false);
    const D = DeviceOrientationEvent as OrientationCtor;
    if (typeof D.requestPermission === "function") {
      try {
        const res = await D.requestPermission();
        if (res !== "granted") return;
      } catch {
        return;
      }
    }
    setGyroOn(true);
  }, [gyroOn]);

  const enterAR = useCallback(async () => {
    try {
      await store.enterAR();
    } catch {
      setArMsg("Não foi possível iniciar o AR neste aparelho.");
    }
  }, [store]);

  const goTo = (id: string) => {
    setRoom(id);
    api.jumpTo(id);
  };

  const embed = variant === "embed";

  return (
    <div
      className={
        embed
          ? "relative h-[70vh] min-h-[420px] w-full overflow-hidden rounded-(--radius) bg-[#d6e6f2] select-none"
          : "fixed inset-0 z-50 overflow-hidden bg-[#d6e6f2] select-none"
      }
    >
      <TourScene
        store={store}
        style={style}
        gyroOn={gyroOn}
        api={api}
        startRoomId="sala"
        onRoom={setRoom}
        mode={mode}
        model={model}
        onModelStatus={setModelStatus}
        calibration={calibration}
      />

      {real && modelStatus === "loading" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="rounded-full bg-black/60 px-4 py-2 text-sm text-white">
            Carregando o imóvel…
          </div>
        </div>
      )}
      {real && modelStatus === "error" && (
        <div className="absolute inset-0 grid place-items-center p-6">
          <div className="max-w-xs rounded-lg bg-black/75 p-4 text-center text-sm text-white">
            Não foi possível carregar o modelo 3D.{" "}
            <button className="underline" onClick={() => setMode("maquete")}>
              Ver a maquete
            </button>
          </div>
        </div>
      )}

      {/* Topo: voltar + título + cômodos */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 bg-linear-to-b from-black/45 to-transparent p-3 pb-8">
        <div className="pointer-events-auto flex items-center justify-between gap-2">
          <Link
            href={embed && fullHref ? fullHref : backHref}
            className="rounded-full bg-black/45 px-3 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-black/60"
          >
            {embed ? "⤢ Tela cheia" : "← Voltar ao imóvel"}
          </Link>
          <span className="truncate text-xs font-medium text-white/90">
            {title}
          </span>
        </div>
        <div className="pointer-events-auto flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {hasModels && (
            <div className="flex shrink-0 overflow-hidden rounded-full bg-black/55 p-0.5 backdrop-blur">
              {(
                [
                  ["real", "Fotorrealista"],
                  ["maquete", "Maquete"],
                ] as const
              ).map(([m, l]) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                    mode === m ? "bg-accent text-black" : "text-white/85"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
          {!real &&
            rooms.map((r) => (
              <button
                key={r.id}
                onClick={() => goTo(r.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur transition ${
                  room === r.id
                    ? "bg-brand text-brand-ink shadow"
                    : "bg-black/45 text-white hover:bg-black/60"
                }`}
              >
                {r.name}
              </button>
            ))}
        </div>
      </div>

      {/* Dica */}
      {hint && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex justify-center">
          <div className="rounded-full bg-black/55 px-4 py-2 text-xs text-white backdrop-blur">
            Arraste para olhar · use o joystick (ou WASD) para andar
          </div>
        </div>
      )}

      {/* Baixo esquerdo: joystick */}
      <Joystick onMove={(x, z) => api.setMove(x, z)} />

      {/* Baixo direito: ações */}
      <div className="absolute right-3 bottom-4 flex flex-col items-end gap-2">
        {arMsg && (
          <div className="max-w-56 rounded-lg bg-black/70 px-3 py-2 text-xs text-white">
            {arMsg}
          </div>
        )}
        {real ? null : arSupported ? (
          <button
            onClick={enterAR}
            className="rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-black shadow-lg"
          >
            ◎ Entrar em AR
          </button>
        ) : (
          <button
            onClick={() =>
              setArMsg(
                "AR em tamanho real funciona em Android (Chrome) e headsets. No iPhone, use o modo giroscópio.",
              )
            }
            className="rounded-full bg-black/45 px-3 py-2 text-xs font-semibold text-white/90 backdrop-blur"
          >
            ◎ AR indisponível aqui
          </button>
        )}
        {canGyro && (
          <button
            onClick={toggleGyro}
            className={`rounded-full px-4 py-2.5 text-sm font-semibold shadow-lg ${
              gyroOn
                ? "bg-white text-black"
                : "bg-black/55 text-white backdrop-blur"
            }`}
          >
            {gyroOn ? "Giroscópio: ligado" : "Usar giroscópio"}
          </button>
        )}
        {missingVariant && !calibration && (
          <div className="max-w-56 rounded-lg bg-black/70 px-3 py-2 text-xs text-white">
            Ainda não há captura {furnished ? "mobiliada" : "vazia"} deste
            imóvel.
          </div>
        )}
        {real && hasModels && !calibration && (
          <div className="flex overflow-hidden rounded-full bg-black/55 p-1 backdrop-blur">
            {[
              { v: true, l: "Mobiliado" },
              { v: false, l: "Vazio" },
            ].map((o) => (
              <button
                key={o.l}
                onClick={() => setFurnished(o.v)}
                className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                  furnished === o.v
                    ? "bg-brand text-brand-ink"
                    : "text-white/85"
                }`}
              >
                {o.l}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Joystick({ onMove }: { onMove: (x: number, z: number) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef(false);

  const update = (e: React.PointerEvent) => {
    const el = base.current;
    if (!el || !active.current) return;
    const r = el.getBoundingClientRect();
    const R = r.width / 2;
    let dx = e.clientX - (r.left + R);
    let dy = e.clientY - (r.top + R);
    const len = Math.hypot(dx, dy);
    const max = R * 0.6;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / max, -dy / max);
  };
  const end = () => {
    active.current = false;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      ref={base}
      className="absolute bottom-5 left-4 h-28 w-28 touch-none rounded-full border border-white/40 bg-black/30 backdrop-blur"
      onPointerDown={(e) => {
        active.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={update}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute top-1/2 left-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/85 shadow"
        style={{
          transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
        }}
      />
    </div>
  );
}

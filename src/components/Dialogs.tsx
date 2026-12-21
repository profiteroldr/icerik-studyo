"use client";
import { useEffect, useRef, useState } from "react";

/**
 * In-app dialogs and toasts – used instead of the browser's alert/confirm/prompt everywhere.
 *   await ask("Silinsin mi?", { danger: true })        -> boolean
 *   await askText("Format adı", { value: "…" })         -> string | null
 *   notify("Kaydedildi", "ok" | "err" | "info")
 */

type AskReq = {
  id: number;
  kind: "confirm" | "text";
  title?: string;
  message: string;
  value?: string;
  placeholder?: string;
  okLabel?: string;
  danger?: boolean;
  resolve: (v: unknown) => void;
};
type Toast = { id: number; kind: "ok" | "err" | "info"; message: string };

let seq = 0;
let dialogs: AskReq[] = [];
let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function ask(message: string, opts: { title?: string; okLabel?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    dialogs = [...dialogs, { id: ++seq, kind: "confirm", message, ...opts, resolve: (v) => resolve(!!v) }];
    emit();
  });
}

export function askText(message: string, opts: { title?: string; value?: string; placeholder?: string; okLabel?: string } = {}): Promise<string | null> {
  return new Promise((resolve) => {
    dialogs = [...dialogs, { id: ++seq, kind: "text", message, ...opts, resolve: (v) => resolve(typeof v === "string" ? v : null) }];
    emit();
  });
}

export function notify(message: string, kind: Toast["kind"] = "info") {
  const id = ++seq;
  toasts = [...toasts, { id, kind, message }];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  }, kind === "err" ? 7000 : 4000);
}

function close(d: AskReq, v: unknown) {
  dialogs = dialogs.filter((x) => x.id !== d.id);
  emit();
  d.resolve(v);
}

export default function DialogHost() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  const d = dialogs[0];
  return (
    <>
      {d && <DialogBox key={d.id} d={d} />}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`} onClick={() => { toasts = toasts.filter((x) => x.id !== t.id); emit(); }}>
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}

function DialogBox({ d }: { d: AskReq }) {
  const [val, setVal] = useState(d.value ?? "");
  const input = useRef<HTMLInputElement>(null);
  const okBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (d.kind === "text") {
      input.current?.focus();
      input.current?.select();
    } else okBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(d, d.kind === "text" ? null : false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [d]);
  const ok = () => (d.kind === "text" ? val.trim() && close(d, val.trim()) : close(d, true));
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && close(d, d.kind === "text" ? null : false)}>
      <div className="modal dialog" role="dialog" aria-modal="true">
        {d.title && <h2 style={{ marginTop: 0 }}>{d.title}</h2>}
        <div className="dialog-msg">{d.message}</div>
        {d.kind === "text" && (
          <input ref={input} value={val} placeholder={d.placeholder} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ok()} style={{ marginTop: 12 }} />
        )}
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 18 }}>
          <button className="btn" onClick={() => close(d, d.kind === "text" ? null : false)}>Vazgeç</button>
          <button ref={okBtn} className={`btn ${d.danger ? "danger-solid" : "primary"}`} onClick={ok} disabled={d.kind === "text" && !val.trim()}>
            {d.okLabel ?? (d.danger ? "Sil" : "Tamam")}
          </button>
        </div>
      </div>
    </div>
  );
}

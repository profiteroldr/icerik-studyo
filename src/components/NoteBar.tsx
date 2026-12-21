"use client";
import { ask, notify } from "./Dialogs";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Note } from "./types";

/** Saved notes: pick one to insert into the note field, save the current note, delete. */
export default function NoteBar({ businessId, note, setNote }: { businessId: number; note: string; setNote: (v: string) => void }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [picked, setPicked] = useState<number | "">("");
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [onlyThis, setOnlyThis] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    api<Note[]>(`/api/notes?business_id=${businessId}`).then(setNotes).catch(() => {});
  }, [businessId]);
  useEffect(() => {
    setPicked("");
    load();
  }, [load]);

  function choose(id: number) {
    setPicked(id);
    const n = notes.find((x) => x.id === id);
    if (!n) return;
    setNote(note.trim() ? `${note.trim()}\n${n.body}` : n.body);
  }

  async function save() {
    setErr("");
    try {
      await api("/api/notes", { body: { title, body: note, business_id: onlyThis ? businessId : null } });
      setSaving(false);
      setTitle("");
      load();
      notify("Not kaydedildi.", "ok");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function remove() {
    const n = notes.find((x) => x.id === picked);
    if (!n || !(await ask(`"${n.title}" notu silinsin mi?`, { danger: true }))) return;
    await api(`/api/notes/${n.id}`, { method: "DELETE" });
    setPicked("");
    load();
    notify("Not silindi.", "ok");
  }

  return (
    <div>
      <div className="notebar">
        <select value={picked} onChange={(e) => e.target.value && choose(Number(e.target.value))}>
          <option value="">Kayıtlı notlar ({notes.length})</option>
          {notes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title}
              {n.business_id ? "" : " · tüm işletmeler"}
            </option>
          ))}
        </select>
        {picked !== "" && <button className="btn small danger" onClick={remove}>Seçili notu sil</button>}
        <button className="btn small" onClick={() => setSaving(!saving)} disabled={!note.trim()}>
          Notu kaydet
        </button>
        {note.trim() && <button className="btn small" onClick={() => setNote("")}>Temizle</button>}
      </div>
      {saving && (
        <div className="notebar" style={{ marginTop: 8 }}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Not adı (örn: Keten kampanya)" style={{ maxWidth: 260 }} autoFocus />
          <label className="check">
            <input type="checkbox" checked={onlyThis} onChange={(e) => setOnlyThis(e.target.checked)} />
            Yalnızca bu işletme
          </label>
          <button className="btn small primary" onClick={save} disabled={!title.trim()}>Kaydet</button>
        </div>
      )}
      {err && <div className="msg err" style={{ marginTop: 6 }}>{err}</div>}
    </div>
  );
}

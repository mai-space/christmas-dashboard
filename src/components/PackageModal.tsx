"use client";

import { useState } from "react";
import type { Messages } from "@/lib/i18n";
import { PACKAGE_STATUSES, type PackageWithPeople, type Person } from "@/lib/types";

export function PackageModal({
  messages,
  people,
  initial,
  onClose,
  onSave,
  onDelete,
  onPeopleChanged,
}: {
  messages: Messages;
  people: Person[];
  initial: PackageWithPeople | null;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>, id?: string) => Promise<void>;
  onDelete?: () => void;
  onPeopleChanged: () => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [status, setStatus] = useState(initial?.status ?? "order_placed");
  const [tracking, setTracking] = useState(initial?.tracking_number ?? "");
  const [carrier, setCarrier] = useState(initial?.carrier ?? "");
  const [retailer, setRetailer] = useState(initial?.retailer ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [estimated, setEstimated] = useState(initial?.estimated_delivery ?? "");
  const [pickup, setPickup] = useState(initial?.pickup_deadline ?? "");
  const [secret, setSecret] = useState(initial?.secret ?? true);
  const [personIds, setPersonIds] = useState<string[]>(initial?.people.map((p) => p.id) ?? []);
  const [hidden, setHidden] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const a of initial?.assignments ?? []) map[a.person_id] = a.hidden_from_recipient;
    return map;
  });
  const [newPerson, setNewPerson] = useState("");
  const [saving, setSaving] = useState(false);

  function togglePerson(id: string) {
    setPersonIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  async function addPersonQuick() {
    if (!newPerson.trim()) return;
    const res = await fetch("/api/people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newPerson.trim() }),
    });
    const data = await res.json();
    await onPeopleChanged();
    setPersonIds((ids) => [...ids, data.person.id]);
    setNewPerson("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(
        {
          title,
          status,
          tracking_number: tracking || null,
          carrier: carrier || null,
          retailer: retailer || null,
          notes: notes || null,
          estimated_delivery: estimated || null,
          pickup_deadline: pickup || null,
          secret,
          person_ids: personIds,
          hidden_from_recipients: hidden,
        },
        initial?.id,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{initial ? messages.edit : messages.addPackage}</h2>
        <form className="form" onSubmit={submit}>
          <label>
            {messages.title}
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label>
            {messages.status}
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              {PACKAGE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {messages.columns[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {messages.tracking}
            <input value={tracking} onChange={(e) => setTracking(e.target.value)} />
          </label>
          <label>
            {messages.carrier}
            <input
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              placeholder="DHL / DPD / Hermes / UPS / Amazon"
            />
          </label>
          <label>
            {messages.retailer}
            <input value={retailer} onChange={(e) => setRetailer(e.target.value)} />
          </label>
          <label>
            {messages.estimatedDelivery}
            <input value={estimated} onChange={(e) => setEstimated(e.target.value)} placeholder="YYYY-MM-DD" />
          </label>
          <label>
            {messages.pickupDeadline}
            <input value={pickup} onChange={(e) => setPickup(e.target.value)} placeholder="YYYY-MM-DD" />
          </label>
          <label style={{ flexDirection: "row", alignItems: "center", gap: "0.5rem" }}>
            <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />
            {messages.secretGift}
          </label>
          <label>
            {messages.notes}
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div>
            <div style={{ marginBottom: "0.45rem", fontSize: "0.85rem" }}>{messages.assign}</div>
            <div className="checkbox-grid">
              {people.map((person) => (
                <label key={person.id} style={{ flexDirection: "column", alignItems: "flex-start" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <input
                      type="checkbox"
                      checked={personIds.includes(person.id)}
                      onChange={() => togglePerson(person.id)}
                    />
                    {person.name}
                  </span>
                  {personIds.includes(person.id) ? (
                    <span style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.75rem" }}>
                      <input
                        type="checkbox"
                        checked={Boolean(hidden[person.id])}
                        onChange={(e) =>
                          setHidden((h) => ({ ...h, [person.id]: e.target.checked }))
                        }
                      />
                      {messages.hideFromRecipient}
                    </span>
                  ) : null}
                </label>
              ))}
            </div>
            <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.55rem" }}>
              <input
                value={newPerson}
                onChange={(e) => setNewPerson(e.target.value)}
                placeholder={messages.name}
              />
              <button type="button" className="btn" onClick={addPersonQuick}>
                {messages.addPerson}
              </button>
            </div>
          </div>
          <div className="modal-actions">
            {onDelete ? (
              <button type="button" className="btn btn-danger" onClick={onDelete}>
                {messages.delete}
              </button>
            ) : null}
            <button type="button" className="btn" onClick={onClose}>
              {messages.cancel}
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {messages.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

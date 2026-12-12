"use client";

import Link from "next/link";
import { useState } from "react";
import type { Messages } from "@/lib/i18n";
import type { PersonWithStats } from "@/lib/types";

export function PeopleManager({
  initialPeople,
  messages,
  locale,
}: {
  initialPeople: PersonWithStats[];
  messages: Messages;
  locale: string;
}) {
  const [people, setPeople] = useState(initialPeople);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [wishlist, setWishlist] = useState("");
  const [budget, setBudget] = useState("");
  const [editing, setEditing] = useState<PersonWithStats | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editWishlist, setEditWishlist] = useState("");
  const [editBudget, setEditBudget] = useState("");

  async function createPerson(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email: email || null,
        wishlist: wishlist || null,
        budget: budget === "" ? null : Number(budget),
      }),
    });
    const data = await res.json();
    setPeople((list) => [...list, data.person].sort((a, b) => a.name.localeCompare(b.name)));
    setName("");
    setEmail("");
    setWishlist("");
    setBudget("");
  }

  function startEdit(person: PersonWithStats) {
    setEditing(person);
    setEditName(person.name);
    setEditEmail(person.email ?? "");
    setEditWishlist(person.wishlist ?? "");
    setEditBudget(person.budget == null ? "" : String(person.budget));
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`/api/people/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName,
        email: editEmail || null,
        wishlist: editWishlist || null,
        budget: editBudget === "" ? null : Number(editBudget),
      }),
    });
    const data = await res.json();
    setPeople((list) =>
      list
        .map((p) => (p.id === editing.id ? data.person : p))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
    setEditing(null);
  }

  async function remove(id: string) {
    if (!confirm(messages.confirmDeleteRecipient)) return;
    await fetch(`/api/people/${id}`, { method: "DELETE" });
    setPeople((list) => list.filter((p) => p.id !== id));
  }

  return (
    <div className="grid-2">
      <section className="panel">
        <h2>{messages.addRecipient}</h2>
        <p className="lead">{messages.peopleSubtitle}</p>
        <p className="hint" style={{ marginBottom: "1rem" }}>
          {messages.recipientsSetupHint}
        </p>
        <form className="form" onSubmit={createPerson}>
          <label>
            {messages.name}
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            {messages.email}
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            {messages.wishlist}
            <textarea value={wishlist} onChange={(e) => setWishlist(e.target.value)} />
          </label>
          <label>
            {messages.budget}
            <input
              type="number"
              step="0.01"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary">
            {messages.save}
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>{messages.navPeople}</h2>
        {people.length === 0 ? (
          <div className="empty" style={{ marginTop: "1rem" }}>
            <div style={{ fontSize: "1.6rem", marginBottom: "0.5rem" }} aria-hidden="true">
              🦌
            </div>
            <div>{messages.recipientsEmptyTitle}</div>
            <p className="hint" style={{ marginTop: "0.5rem" }}>
              {messages.recipientsEmptyBody}
            </p>
          </div>
        ) : (
          <div className="list" style={{ marginTop: "1rem" }}>
            {people.map((person) => (
              <div key={person.id} className="list-item">
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", minWidth: 0 }}>
                  <span
                    className="chip-dot"
                    style={{ width: "0.75rem", height: "0.75rem", background: person.color }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div>{person.name}</div>
                    {person.email ? (
                      <div style={{ fontSize: "0.82rem", color: "rgba(255,247,239,0.6)" }}>
                        {person.email}
                      </div>
                    ) : null}
                    <div style={{ fontSize: "0.78rem", color: "rgba(240,215,140,0.85)", marginTop: "0.2rem" }}>
                      {person.gift_count === 0
                        ? messages.recipientNoGifts
                        : messages.progressLabel
                            .replace("{arrived}", String(person.arrived_count))
                            .replace("{total}", String(person.gift_count))}
                    </div>
                    {person.wishlist ? (
                      <div className="hint" style={{ marginTop: "0.2rem" }}>
                        {messages.wishlist}: {person.wishlist}
                      </div>
                    ) : null}
                    {person.budget != null ? (
                      <div className="hint">
                        {messages.budget}: {person.budget}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.4rem", flexShrink: 0 }}>
                  <button type="button" className="btn" onClick={() => startEdit(person)}>
                    {messages.edit}
                  </button>
                  <button type="button" className="btn btn-danger" onClick={() => remove(person.id)}>
                    {messages.delete}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {people.length > 0 ? (
          <p className="hint" style={{ marginTop: "1rem" }}>
            {messages.recipientsAssignLater}{" "}
            <Link href={`/${locale}`} style={{ textDecoration: "underline", color: "inherit" }}>
              {messages.navBoard}
            </Link>
          </p>
        ) : null}
      </section>

      {editing ? (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{messages.editRecipient}</h2>
            <form className="form" onSubmit={saveEdit}>
              <label>
                {messages.name}
                <input value={editName} onChange={(e) => setEditName(e.target.value)} required />
              </label>
              <label>
                {messages.email}
                <input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
              </label>
              <label>
                {messages.wishlist}
                <textarea value={editWishlist} onChange={(e) => setEditWishlist(e.target.value)} />
              </label>
              <label>
                {messages.budget}
                <input
                  type="number"
                  step="0.01"
                  value={editBudget}
                  onChange={(e) => setEditBudget(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={() => setEditing(null)}>
                  {messages.cancel}
                </button>
                <button type="submit" className="btn btn-primary">
                  {messages.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

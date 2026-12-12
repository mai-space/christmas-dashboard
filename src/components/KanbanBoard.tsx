"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { Messages } from "@/lib/i18n";
import { PACKAGE_STATUSES, type PackageStatus, type PackageWithPeople, type Person } from "@/lib/types";
import { PackageCard } from "./PackageCard";
import { PackageModal } from "./PackageModal";

const COLUMN_MOTIFS: Record<PackageStatus, string> = {
  order_placed: "🎅",
  package_sent: "🛷",
  package_pickup: "🏠",
  package_delivered: "🎄",
};

function Column({
  status,
  title,
  packages,
  messages,
  onEdit,
}: {
  status: PackageStatus;
  title: string;
  packages: PackageWithPeople[];
  messages: Messages;
  onEdit: (pkg: PackageWithPeople) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <section
      className={`column${isOver ? " over" : ""}`}
      ref={setNodeRef}
      data-motif={COLUMN_MOTIFS[status]}
      data-status={status}
    >
      <div className="column-header">
        <h2 className="column-title">{title}</h2>
        <span className="column-count">{packages.length}</span>
      </div>
      <div className="column-body">
        {packages.length === 0 ? <div className="empty">{messages.emptyColumn}</div> : null}
        {packages.map((pkg) => (
          <PackageCard key={pkg.id} pkg={pkg} messages={messages} onEdit={onEdit} />
        ))}
      </div>
    </section>
  );
}

export function KanbanBoard({
  initialPackages,
  people,
  messages,
  locale,
}: {
  initialPackages: PackageWithPeople[];
  people: Person[];
  messages: Messages;
  locale: string;
}) {
  const [packages, setPackages] = useState(initialPackages);
  const [peopleState, setPeopleState] = useState(people);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<PackageWithPeople | null>(null);
  const [creating, setCreating] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter((pkg) => {
      const hay = [
        pkg.title,
        pkg.tracking_number,
        pkg.carrier,
        pkg.retailer,
        pkg.notes,
        ...pkg.people.map((p) => p.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [packages, query]);

  const byStatus = useMemo(() => {
    const map = Object.fromEntries(PACKAGE_STATUSES.map((s) => [s, [] as PackageWithPeople[]])) as Record<
      PackageStatus,
      PackageWithPeople[]
    >;
    for (const pkg of filtered) map[pkg.status].push(pkg);
    return map;
  }, [filtered]);

  async function persistStatus(id: string, status: PackageStatus) {
    const previous = packages;
    setPackages((list) =>
      list.map((pkg) => (pkg.id === id ? { ...pkg, status, updated_at: new Date().toISOString() } : pkg)),
    );
    try {
      const res = await fetch(`/api/packages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setPackages((list) => list.map((pkg) => (pkg.id === id ? data.package : pkg)));
    } catch {
      setPackages(previous);
    }
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const status = String(over.id) as PackageStatus;
    if (!PACKAGE_STATUSES.includes(status)) return;
    const pkg = packages.find((p) => p.id === active.id);
    if (!pkg || pkg.status === status) return;
    void persistStatus(pkg.id, status);
  }

  async function refreshPeople() {
    const res = await fetch("/api/people");
    const data = await res.json();
    setPeopleState(data.people);
  }

  async function savePackage(payload: Record<string, unknown>, id?: string) {
    if (id) {
      const res = await fetch(`/api/packages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setPackages((list) => list.map((pkg) => (pkg.id === id ? data.package : pkg)));
    } else {
      const res = await fetch("/api/packages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setPackages((list) => [data.package, ...list]);
    }
    setEditing(null);
    setCreating(false);
  }

  async function removePackage(id: string) {
    if (!confirm(messages.confirmDelete)) return;
    await fetch(`/api/packages/${id}`, { method: "DELETE" });
    setPackages((list) => list.filter((pkg) => pkg.id !== id));
    setEditing(null);
  }

  const activePkg = packages.find((pkg) => pkg.id === activeId) ?? null;

  return (
    <>
      {peopleState.length === 0 ? (
        <div className="banner">
          {messages.noRecipientsBanner}{" "}
          <Link
            href={`/${locale}/recipients`}
            style={{ textDecoration: "underline", color: "inherit" }}
          >
            {messages.navPeople}
          </Link>
        </div>
      ) : packages.length === 0 ? (
        <div className="banner">{messages.recipientsReadyBanner}</div>
      ) : (
        <div className="banner">{messages.sampleBanner}</div>
      )}
      <div className="toolbar">
        <input
          className="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={messages.searchPlaceholder}
        />
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <span className="hint">{messages.dragHint}</span>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            {messages.addPackage}
          </button>
        </div>
      </div>

      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <div className="board">
          {PACKAGE_STATUSES.map((status) => (
            <Column
              key={status}
              status={status}
              title={messages.columns[status]}
              packages={byStatus[status]}
              messages={messages}
              onEdit={setEditing}
            />
          ))}
        </div>
        <DragOverlay>
          {activePkg ? (
            <div className="card" style={{ width: 260 }}>
              <h3>{activePkg.title}</h3>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {(creating || editing) && (
        <PackageModal
          messages={messages}
          people={peopleState}
          initial={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSave={savePackage}
          onDelete={editing ? () => removePackage(editing.id) : undefined}
          onPeopleChanged={refreshPeople}
        />
      )}
    </>
  );
}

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
import {
  PACKAGE_STATUSES,
  type PackageStatus,
  type PackageWithPeople,
  type PersonWithStats,
} from "@/lib/types";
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
  people: PersonWithStats[];
  messages: Messages;
  locale: string;
}) {
  const [packages, setPackages] = useState(initialPackages);
  const [peopleState, setPeopleState] = useState(people);
  const [viewer, setViewer] = useState("");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<PackageWithPeople | null>(null);
  const [creating, setCreating] = useState(false);
  const [activity, setActivity] = useState<Array<{ id: string; message: string; actor: string; created_at: string }>>([]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  async function reload(nextViewer = viewer) {
    const url = nextViewer ? `/api/packages?viewer=${encodeURIComponent(nextViewer)}` : "/api/packages";
    const res = await fetch(url);
    const data = await res.json();
    setPackages(data.packages);
    const peopleRes = await fetch("/api/people");
    const peopleData = await peopleRes.json();
    setPeopleState(peopleData.people);
  }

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
    if (viewer) return;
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
      await reload();
    } catch {
      setPackages(previous);
    }
  }

  function onDragStart(event: DragStartEvent) {
    if (viewer) return;
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    if (viewer) return;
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
      await fetch(`/api/packages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } else {
      await fetch("/api/packages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }
    setEditing(null);
    setCreating(false);
    await reload();
  }

  async function removePackage(id: string) {
    if (!confirm(messages.confirmDelete)) return;
    await fetch(`/api/packages/${id}`, { method: "DELETE" });
    setEditing(null);
    await reload();
  }

  async function undo() {
    await fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "undo" }),
    });
    await reload();
  }

  async function loadActivity() {
    const res = await fetch("/api/activity");
    const data = await res.json();
    setActivity(data.events.slice(0, 8));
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
        <label className="hint" style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
          {messages.viewAs}
          <select
            value={viewer}
            onChange={(e) => {
              const v = e.target.value;
              setViewer(v);
              void reload(v);
            }}
            style={{
              background: "rgba(0,0,0,0.25)",
              color: "inherit",
              border: "1px solid rgba(255,220,170,0.2)",
              borderRadius: 8,
              padding: "0.4rem",
            }}
          >
            <option value="">{messages.viewAsManager}</option>
            {peopleState.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
          <a className="btn" href="/api/export/csv">
            {messages.exportCsv}
          </a>
          <a className="btn" href="/api/export/ics">
            {messages.exportIcs}
          </a>
          <button type="button" className="btn" onClick={() => void undo()}>
            {messages.undo}
          </button>
          <button type="button" className="btn" onClick={() => void loadActivity()}>
            {messages.activity}
          </button>
          {!viewer ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              {messages.addPackage}
            </button>
          ) : null}
        </div>
      </div>

      {peopleState.length > 0 ? (
        <div className="people-row" style={{ marginBottom: "0.85rem" }}>
          {peopleState.map((p) => (
            <span key={p.id} className="chip" style={{ background: "rgba(255,255,255,0.08)", color: "#fff7ef" }}>
              <span className="chip-dot" style={{ background: p.color }} />
              {p.name}:{" "}
              {messages.progressLabel
                .replace("{arrived}", String(p.arrived_count))
                .replace("{total}", String(p.gift_count))}
            </span>
          ))}
        </div>
      ) : null}

      {activity.length > 0 ? (
        <div className="panel" style={{ marginBottom: "1rem" }}>
          <h2>{messages.activity}</h2>
          <div className="list" style={{ marginTop: "0.75rem" }}>
            {activity.map((e) => (
              <div key={e.id} className="list-item">
                <div>
                  <div>{e.message}</div>
                  <div className="hint">
                    {messages.actor} {e.actor} · {e.created_at}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <div className="board">
          {PACKAGE_STATUSES.map((status) => (
            <Column
              key={status}
              status={status}
              title={messages.columns[status]}
              packages={byStatus[status]}
              messages={messages}
              onEdit={(pkg) => {
                if (!viewer) setEditing(pkg);
              }}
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

      {(creating || editing) && !viewer ? (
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
      ) : null}
    </>
  );
}

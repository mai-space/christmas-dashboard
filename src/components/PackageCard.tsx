"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { Messages } from "@/lib/i18n";
import type { PackageWithPeople } from "@/lib/types";
import { pickupReminderDue } from "@/lib/christmas";

export function PackageCard({
  pkg,
  messages,
  onEdit,
}: {
  pkg: PackageWithPeople;
  messages: Messages;
  onEdit: (pkg: PackageWithPeople) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: pkg.id,
    data: { package: pkg },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
  };

  const pickupSoon = pickupReminderDue({
    status: pkg.status,
    pickup_deadline: pkg.pickup_deadline,
  });

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`card${isDragging ? " dragging" : ""}`}
      {...listeners}
      {...attributes}
    >
      <h3>{pkg.title}</h3>
      <div className="people-row" style={{ marginBottom: "0.45rem" }}>
        <span className="chip">
          {messages.daysToEve.replace("{days}", String(pkg.days_to_christmas_eve))}
        </span>
        {pkg.at_risk ? <span className="chip chip-warn">{messages.atRisk}</span> : null}
        {pickupSoon ? <span className="chip chip-warn">{messages.pickupSoon}</span> : null}
        {pkg.secret && !pkg.redacted ? <span className="chip">🔒 {messages.secretGift}</span> : null}
        {pkg.redacted ? <span className="chip">🎁</span> : null}
      </div>
      <div className="meta">
        {!pkg.redacted && pkg.retailer ? (
          <span>
            {messages.retailer}: {pkg.retailer}
          </span>
        ) : null}
        {!pkg.redacted && pkg.tracking_number ? (
          <span>
            {messages.tracking}: {pkg.tracking_number}
            {pkg.tracking_url ? (
              <>
                {" "}
                <a
                  href={pkg.tracking_url}
                  target="_blank"
                  rel="noreferrer"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  style={{ color: "#8e1b1b", textDecoration: "underline" }}
                >
                  {messages.openTracking}
                </a>
              </>
            ) : null}
          </span>
        ) : null}
        {pkg.carrier ? (
          <span>
            {messages.carrier}: {pkg.carrier}
          </span>
        ) : null}
        {!pkg.redacted && pkg.estimated_delivery ? (
          <span>
            {messages.estimatedDelivery}: {pkg.estimated_delivery}
          </span>
        ) : null}
        {!pkg.redacted && pkg.pickup_deadline ? (
          <span>
            {messages.pickupDeadline}: {pkg.pickup_deadline}
          </span>
        ) : null}
      </div>
      <div className="people-row">
        {pkg.people.length === 0 ? (
          <span className="chip">{messages.noPeople}</span>
        ) : (
          pkg.people.map((person) => (
            <span key={person.id} className="chip">
              <span className="chip-dot" style={{ background: person.color }} />
              {person.name}
            </span>
          ))
        )}
        {pkg.people.length > 1 ? <span className="chip">{messages.shared}</span> : null}
      </div>
      {!pkg.redacted ? (
        <div className="card-actions">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(pkg);
            }}
          >
            {messages.edit}
          </button>
        </div>
      ) : null}
    </article>
  );
}

"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { Messages } from "@/lib/i18n";
import type { PackageWithPeople } from "@/lib/types";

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

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`card${isDragging ? " dragging" : ""}`}
      {...listeners}
      {...attributes}
    >
      <h3>{pkg.title}</h3>
      <div className="meta">
        {pkg.retailer ? <span>{messages.retailer}: {pkg.retailer}</span> : null}
        {pkg.tracking_number ? (
          <span>
            {messages.tracking}: {pkg.tracking_number}
          </span>
        ) : null}
        {pkg.carrier ? (
          <span>
            {messages.carrier}: {pkg.carrier}
          </span>
        ) : null}
        {pkg.estimated_delivery ? (
          <span>
            {messages.estimatedDelivery}: {pkg.estimated_delivery}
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
    </article>
  );
}

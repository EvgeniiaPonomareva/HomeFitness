import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { move } from "../domain/edit";
import type { Exercise } from "../domain/workout";
import s from "./Order.module.css";

export default function Order({
  list,
  index,
  update,
  remove,
}: {
  list: Exercise[];
  index: number;
  update: (list: Exercise[]) => void;
  remove: () => void;
}) {
  const [target, set] = useState<number>();
  const label = list[index].name + ", " + (index + 1);
  return (
    <div className={s.tools}>
      <span
        aria-hidden="true"
        className={s.grip}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          set(index);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const rows = e.currentTarget
            .closest("[data-order]")!
            .querySelectorAll("[data-row]");
          let closest = index,
            dist = Infinity;
          rows.forEach((row, i) => {
            const box = row.getBoundingClientRect();
            const d = Math.abs(box.top + box.height / 2 - e.clientY);
            if (d < dist) {
              dist = d;
              closest = i;
            }
          });
          set(closest);
        }}
        onLostPointerCapture={() => set(undefined)}
        onPointerUp={() => {
          if (target !== undefined && target !== index)
            update(move(list, index, target));
          set(undefined);
        }}
      >
        <GripVertical size={18} />
        {target === undefined ? index + 1 : "→ " + (target + 1)}
      </span>
      <button
        type="button"
        aria-label={"Выше — " + label}
        disabled={!index}
        onClick={() => update(move(list, index, index - 1))}
      >
        <ArrowUp size={18} />
      </button>
      <button
        type="button"
        aria-label={"Ниже — " + label}
        disabled={index === list.length - 1}
        onClick={() => update(move(list, index, index + 1))}
      >
        <ArrowDown size={18} />
      </button>
      <button
        type="button"
        aria-label={"Убрать из тренировки — " + label}
        onClick={remove}
      >
        <Trash2 size={18} />
      </button>
    </div>
  );
}

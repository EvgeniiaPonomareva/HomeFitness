import { GripVertical, Trash2 } from "lucide-react";
import { useRef } from "react";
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
  const drag = useRef<{
    start: number;
    target: number;
    rows: HTMLElement[];
  } | null>(null);
  function finish(commit: boolean) {
    const active = drag.current;
    if (!active) return;
    drag.current = null;
    const row = active.rows[index];
    row.style.removeProperty("translate");
    row.classList.remove(s.dragging);
    active.rows[active.target].classList.remove(s.destination);
    if (commit && active.target !== index)
      update(move(list, index, active.target));
  }
  return (
    <>
      <span
        className={s.grip}
        role="slider"
        tabIndex={0}
        aria-label={"Переместить — " + list[index].name}
        aria-orientation="vertical"
        aria-valuemin={1}
        aria-valuemax={list.length}
        aria-valuenow={index + 1}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          const to = index + (e.key === "ArrowUp" ? -1 : 1);
          if (!list[to]) return;
          const handles = e.currentTarget
            .closest("[data-order]")!
            .querySelectorAll<HTMLElement>('[role="slider"]');
          update(move(list, index, to));
          handles[to].focus();
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          const rows = Array.from(
            e.currentTarget
              .closest("[data-order]")!
              .querySelectorAll<HTMLElement>("[data-row]"),
          );
          e.currentTarget.setPointerCapture(e.pointerId);
          rows[index].classList.add(s.dragging);
          drag.current = { start: e.clientY, target: index, rows };
        }}
        onPointerMove={(e) => {
          const active = drag.current;
          if (!active || !e.currentTarget.hasPointerCapture(e.pointerId))
            return;
          const { rows, start } = active;
          const offset = e.clientY - start;
          rows[index].style.translate = "0 " + offset + "px";
          rows[active.target].classList.remove(s.destination);
          active.target = index;
          rows.forEach((row, i) => {
            if (i === index) return;
            const box = row.getBoundingClientRect();
            const center = box.top + box.height / 2;
            if (i < index && e.clientY < center)
              active.target = Math.min(i, active.target);
            if (i > index && e.clientY > center)
              active.target = Math.max(i, active.target);
          });
          if (active.target !== index)
            rows[active.target].classList.add(s.destination);
        }}
        onLostPointerCapture={() => finish(false)}
        onPointerUp={() => finish(true)}
      >
        <GripVertical size={20} />
      </span>
      <button
        type="button"
        className={s.remove}
        aria-label={"Убрать из тренировки — " + list[index].name}
        onClick={remove}
      >
        <Trash2 size={17} />
      </button>
    </>
  );
}

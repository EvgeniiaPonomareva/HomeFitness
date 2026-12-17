import { catalog } from "./workout";
import { equipmentLabel, muscles } from "./personal";
import { loadStep, type Ratings } from "./progress";
import type { Results } from "./calendar";
const normalize = (s: string) => s.toLowerCase().replaceAll("ё", "е").trim();
export function searchExercises(
  query: string,
  stage: string,
  gear: string,
  focus: string,
) {
  return catalog
    .filter((ex) => {
      const equipment = equipmentLabel(ex.name);
      return (
        (!stage || ex.stage === stage) &&
        normalize(ex.name).includes(normalize(query)) &&
        (!gear ||
          (gear === "Без инвентаря"
            ? !equipment
            : equipment.split(" · ").includes(gear))) &&
        (!focus || muscles[ex.name]?.includes(focus))
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
}
export function activity(results: Results, ratings: Ratings, today: string) {
  const days = [...new Set([...Object.keys(results), ...Object.keys(ratings)])]
    .filter((d) => d <= today)
    .sort()
    .reverse();
  const trained = days.filter((day) => results[day]);
  const full = trained.filter(
    (day) => results[day].done === results[day].total,
  );
  return {
    days,
    full: full.length,
    partial: trained.length - full.length,
    step: loadStep(ratings, today),
  };
}

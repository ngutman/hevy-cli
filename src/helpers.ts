export type ListResponse<T> = {
  data?: T[];
  items?: T[];
  workouts?: T[];
  exercise_templates?: T[];
  exercises?: T[];
  routines?: T[];
  page_count?: number;
};

export function getList<T>(response: T[] | ListResponse<T>): T[] {
  if (Array.isArray(response)) {
    return response;
  }
  return (
    response.data ??
    response.items ??
    response.workouts ??
    response.exercise_templates ??
    response.exercises ??
    response.routines ??
    []
  );
}

export function getExerciseTitle(exercise: Record<string, unknown>): string {
  const title = exercise.title ?? exercise.name;
  return typeof title === "string" && title.length > 0 ? title : "—";
}

export function getExerciseMuscleGroup(exercise: Record<string, unknown>): string {
  const muscle =
    exercise.primary_muscle_group ?? exercise.muscle_group ?? exercise.muscleGroup;
  return typeof muscle === "string" && muscle.length > 0 ? muscle : "—";
}

export function formatWorkoutDuration(workout: Record<string, unknown>): string {
  if (workout.duration !== undefined && workout.duration !== null) {
    return String(workout.duration);
  }
  if (workout.duration_minutes !== undefined && workout.duration_minutes !== null) {
    return `${workout.duration_minutes}m`;
  }
  const startRaw = workout.start_time ?? workout.startTime;
  const endRaw = workout.end_time ?? workout.endTime;
  if (typeof startRaw === "string" && typeof endRaw === "string") {
    const startMs = Date.parse(startRaw);
    const endMs = Date.parse(endRaw);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      const totalMinutes = Math.round((endMs - startMs) / 60_000);
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      if (hours > 0) {
        return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
      }
      return `${minutes}m`;
    }
  }
  return "—";
}

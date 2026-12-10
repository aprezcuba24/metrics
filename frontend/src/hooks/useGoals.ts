import {
  createGoal,
  deleteGoal,
  listGoals,
  updateGoal,
} from "../services/api/goals";
import type { Goal, GoalInput } from "../types/goal";
import { type CrudService, useCrud } from "./useCrud";

const goalService: CrudService<Goal, GoalInput> = {
  list: listGoals,
  create: createGoal,
  update: updateGoal,
  remove: deleteGoal,
};

export function useGoals() {
  return useCrud(goalService);
}

import { useState } from "react";
import type { UseCrudResult } from "./useCrud";

export function useCrudDialog<T extends { id: string }, Input>(
  crud: Pick<UseCrudResult<T, Input>, "create" | "update" | "remove">,
) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (item: T) => {
    setEditing(item);
    setFormError(null);
    setFormOpen(true);
  };

  const openDelete = (item: T) => {
    setDeleteError(null);
    setDeleting(item);
  };

  const submit = async (input: Input) => {
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await crud.update(editing.id, input);
      } else {
        await crud.create(input);
      }
      setFormOpen(false);
      setEditing(null);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error guardando");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await crud.remove(deleting.id);
      setDeleting(null);
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "Error eliminando");
    } finally {
      setDeleteLoading(false);
    }
  };

  return {
    formOpen,
    setFormOpen,
    editing,
    deleting,
    setDeleting,
    saving,
    deleteLoading,
    formError,
    deleteError,
    openCreate,
    openEdit,
    openDelete,
    submit,
    confirmDelete,
  };
}

"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { AdminCollectionDTO } from "@/server/dto/admin-catalog";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/lib/toast-context";
import { extractApiErrorMessage } from "@/lib/api-error";
import { ConfirmModal } from "@/components/admin/ConfirmModal";

const EMPTY_DRAFT = { slug: "", nameFr: "", nameEn: "", descriptionFr: "", descriptionEn: "" };

/** CRUD collections back-office (liste, création, édition inline, suppression avec confirmation). */
export function CollectionsManager({ collections }: { collections: AdminCollectionDTO[] }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const { showToast } = useToast();

  const [createDraft, setCreateDraft] = useState(EMPTY_DRAFT);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDrafts, setEditDrafts] = useState<Record<string, typeof EMPTY_DRAFT>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteTriggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const pendingDeleteCollection = collections.find((c) => c.id === pendingDeleteId) ?? null;

  function startEdit(collection: AdminCollectionDTO) {
    setEditingId(collection.id);
    setEditDrafts((prev) => ({
      ...prev,
      [collection.id]: {
        slug: collection.slug,
        nameFr: collection.nameFr,
        nameEn: collection.nameEn,
        descriptionFr: collection.descriptionFr ?? "",
        descriptionEn: collection.descriptionEn ?? "",
      },
    }));
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreating(true);
    setCreateError(null);

    try {
      const response = await fetch("/api/admin/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: createDraft.slug,
          nameFr: createDraft.nameFr,
          nameEn: createDraft.nameEn,
          descriptionFr: createDraft.descriptionFr || null,
          descriptionEn: createDraft.descriptionEn || null,
        }),
      });

      if (!response.ok) {
        setCreateError(await extractApiErrorMessage(response, t("collectionsSaveError")));
        return;
      }

      showToast(t("collectionsSaveSuccess"), { kind: "success" });
      setCreateDraft(EMPTY_DRAFT);
      router.refresh();
    } catch {
      setCreateError(t("collectionsSaveError"));
    } finally {
      setIsCreating(false);
    }
  }

  async function handleSaveEdit(collectionId: string) {
    const draft = editDrafts[collectionId];
    if (!draft) return;
    setSavingId(collectionId);

    try {
      const response = await fetch(`/api/admin/collections/${collectionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: draft.slug,
          nameFr: draft.nameFr,
          nameEn: draft.nameEn,
          descriptionFr: draft.descriptionFr || null,
          descriptionEn: draft.descriptionEn || null,
        }),
      });

      if (!response.ok) {
        showToast(await extractApiErrorMessage(response, t("collectionsSaveError")), { kind: "error" });
        return;
      }

      showToast(t("collectionsSaveSuccess"), { kind: "success" });
      setEditingId(null);
      router.refresh();
    } catch {
      showToast(t("collectionsSaveError"), { kind: "error" });
    } finally {
      setSavingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDeleteId) return;
    setIsDeleting(true);

    try {
      const response = await fetch(`/api/admin/collections/${pendingDeleteId}`, { method: "DELETE" });
      if (!response.ok && response.status !== 204) {
        showToast(await extractApiErrorMessage(response, t("collectionsDeleteError")), { kind: "error" });
      } else {
        showToast(t("collectionsDeleteSuccess"), { kind: "success" });
        router.refresh();
      }
    } catch {
      showToast(t("collectionsDeleteError"), { kind: "error" });
    } finally {
      setIsDeleting(false);
      setPendingDeleteId(null);
    }
  }

  return (
    <div>
      {collections.length === 0 && <EmptyState title={t("collectionsEmptyTitle")} />}

      {collections.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-border border-b text-left">
                <th scope="col" className="py-2 font-semibold">
                  {t("collectionsSlug")}
                </th>
                <th scope="col" className="py-2 font-semibold">
                  {t("collectionsNameFr")}
                </th>
                <th scope="col" className="py-2 font-semibold">
                  {t("collectionsNameEn")}
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  {t("collectionsColActions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {collections.map((collection) => {
                const isEditing = editingId === collection.id;
                const draft = editDrafts[collection.id];
                return (
                  <tr key={collection.id} className="border-border border-b align-top">
                    <td className="py-2 font-mono text-xs">
                      {isEditing ? (
                        <input
                          aria-label={t("collectionsSlug")}
                          value={draft?.slug ?? ""}
                          onChange={(event) =>
                            setEditDrafts((prev) => ({
                              ...prev,
                              [collection.id]: { ...prev[collection.id], slug: event.target.value },
                            }))
                          }
                          className="border-border h-9 w-full border px-2 text-xs"
                        />
                      ) : (
                        collection.slug
                      )}
                    </td>
                    <td className="py-2">
                      {isEditing ? (
                        <input
                          aria-label={t("collectionsNameFr")}
                          value={draft?.nameFr ?? ""}
                          onChange={(event) =>
                            setEditDrafts((prev) => ({
                              ...prev,
                              [collection.id]: { ...prev[collection.id], nameFr: event.target.value },
                            }))
                          }
                          className="border-border h-9 w-full border px-2 text-sm"
                        />
                      ) : (
                        collection.nameFr
                      )}
                    </td>
                    <td className="py-2">
                      {isEditing ? (
                        <input
                          aria-label={t("collectionsNameEn")}
                          value={draft?.nameEn ?? ""}
                          onChange={(event) =>
                            setEditDrafts((prev) => ({
                              ...prev,
                              [collection.id]: { ...prev[collection.id], nameEn: event.target.value },
                            }))
                          }
                          className="border-border h-9 w-full border px-2 text-sm"
                        />
                      ) : (
                        collection.nameEn
                      )}
                    </td>
                    <td className="py-2 text-right">
                      <div className="flex justify-end gap-3">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(collection.id)}
                              disabled={savingId === collection.id}
                              className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                            >
                              {savingId === collection.id ? t("saving") : t("save")}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                            >
                              {t("cancel")}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(collection)}
                              className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                            >
                              {t("collectionsEdit")}
                            </button>
                            <button
                              type="button"
                              ref={(node) => {
                                if (node) deleteTriggerRefs.current.set(collection.id, node);
                              }}
                              onClick={() => setPendingDeleteId(collection.id)}
                              className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                            >
                              {t("collectionsDelete")}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={handleCreate} className="border-border mt-8 flex flex-col gap-4 border p-5">
        <p className="font-heading text-sm font-semibold uppercase">{t("collectionsNew")}</p>

        {createError && (
          <p role="alert" className="bg-surface-alt border border-black p-3 text-sm">
            {createError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="collection-slug" className="font-heading mb-1 block text-xs font-semibold uppercase">
              {t("collectionsSlug")} *
            </label>
            <input
              id="collection-slug"
              required
              value={createDraft.slug}
              onChange={(event) => setCreateDraft((prev) => ({ ...prev, slug: event.target.value }))}
              className="border-border h-10 w-full border px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="collection-name-fr" className="font-heading mb-1 block text-xs font-semibold uppercase">
              {t("collectionsNameFr")} *
            </label>
            <input
              id="collection-name-fr"
              required
              value={createDraft.nameFr}
              onChange={(event) => setCreateDraft((prev) => ({ ...prev, nameFr: event.target.value }))}
              className="border-border h-10 w-full border px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="collection-name-en" className="font-heading mb-1 block text-xs font-semibold uppercase">
              {t("collectionsNameEn")} *
            </label>
            <input
              id="collection-name-en"
              required
              value={createDraft.nameEn}
              onChange={(event) => setCreateDraft((prev) => ({ ...prev, nameEn: event.target.value }))}
              className="border-border h-10 w-full border px-3 text-sm"
            />
          </div>
        </div>

        <Button type="submit" variant="primary" disabled={isCreating} className="self-start">
          {isCreating ? t("collectionsAdding") : t("collectionsAdd")}
        </Button>
      </form>

      <ConfirmModal
        isOpen={pendingDeleteId !== null}
        title={t("collectionsDeleteConfirmTitle")}
        description={
          pendingDeleteCollection ? t("collectionsDeleteConfirmText", { name: pendingDeleteCollection.nameFr }) : undefined
        }
        confirmLabel={t("collectionsDelete")}
        isPending={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDeleteId(null)}
        triggerRef={{ current: pendingDeleteId ? (deleteTriggerRefs.current.get(pendingDeleteId) ?? null) : null }}
      />
    </div>
  );
}

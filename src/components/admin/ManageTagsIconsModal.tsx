"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Plus,
  Edit3,
  Trash2,
  Check,
  Tag as TagIcon,
  Shapes,
  Search,
  Loader2,
} from "lucide-react";
import { LUCIDE_ICON_OPTIONS, getCategoryIcon } from "@/lib/icons";
import { useToast } from "@/context/ToastContext";

export type ManageModalTab = "tags" | "icons";

const MAX_TAGS = 15;
const MAX_ICON_TOKENS = 15;

export interface DbTag {
  _id: string;
  name: string;
  slug: string;
  order: number;
}

export interface DbIconToken {
  _id: string;
  label: string;
  iconName: string;
  order: number;
}

interface ManageTagsIconsModalProps {
  isOpen: boolean;
  initialTab?: ManageModalTab;
  tags: DbTag[];
  iconTokens: DbIconToken[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onTagRenamed?: (oldName: string, newName: string) => void;
  onTagDeleted?: (name: string) => void;
  onIconRenamed?: (oldIconName: string, newIconName: string) => void;
  onIconDeleted?: (iconName: string) => void;
}

export function ManageTagsIconsModal({
  isOpen,
  initialTab = "tags",
  tags,
  iconTokens,
  onClose,
  onRefresh,
  onTagRenamed,
  onTagDeleted,
  onIconRenamed,
  onIconDeleted,
}: ManageTagsIconsModalProps) {
  const { showError, showSuccess, showPopup } = useToast();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<ManageModalTab>(initialTab);
  const [busy, setBusy] = useState(false);

  // Tag state
  const [newTagName, setNewTagName] = useState("");
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editingTagName, setEditingTagName] = useState("");

  // Icon Token state
  const [editingIconId, setEditingIconId] = useState<string | null>(null);
  const [iconLabel, setIconLabel] = useState("");
  const [selectedIconName, setSelectedIconName] = useState("Package");
  const [iconSearch, setIconSearch] = useState("");

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setEditingTagId(null);
      setEditingTagName("");
      setNewTagName("");
      setEditingIconId(null);
      setIconLabel("");
      setSelectedIconName("Package");
      setIconSearch("");
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  // --- TAG HANDLERS ---
  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) return;

    setBusy(true);
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || "Failed to add tag.", "Add Tag Failed");
        return;
      }
      setNewTagName("");
      await onRefresh();
      showSuccess(`Tag "${trimmed}" added.`);
    } catch (err: any) {
      showError(err.message || "Failed to add tag.", "Add Tag Failed");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTagEdit = async (tag: DbTag) => {
    const trimmed = editingTagName.trim();
    if (!trimmed) return;
    if (trimmed === tag.name) {
      setEditingTagId(null);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/tags", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ _id: tag._id, name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || "Failed to update tag.", "Update Failed");
        return;
      }
      setEditingTagId(null);
      onTagRenamed?.(tag.name, trimmed);
      await onRefresh();
      showSuccess(`Tag renamed to "${trimmed}". Categories updated.`);
    } catch (err: any) {
      showError(err.message || "Failed to update tag.", "Update Failed");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTag = (tag: DbTag) => {
    showPopup({
      type: "warning",
      title: "Delete Tag?",
      message: `Delete "${tag.name}"? It will also be removed from any categories that currently use it.`,
      actionLabel: "Delete Tag",
      onAction: async () => {
        setBusy(true);
        try {
          const res = await fetch(`/api/tags?id=${tag._id}`, {
            method: "DELETE",
          });
          const data = await res.json();
          if (!res.ok) {
            showError(data.error || "Failed to delete tag.", "Delete Failed");
            return;
          }
          onTagDeleted?.(tag.name);
          await onRefresh();
          showSuccess(`Tag "${tag.name}" deleted.`);
        } catch (err: any) {
          showError(err.message || "Failed to delete tag.", "Delete Failed");
        } finally {
          setBusy(false);
        }
      },
    });
  };

  // --- ICON TOKEN HANDLERS ---
  const startEditIcon = (token: DbIconToken) => {
    setEditingIconId(token._id);
    setIconLabel(token.label);
    setSelectedIconName(token.iconName);
    bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetIconForm = () => {
    setEditingIconId(null);
    setIconLabel("");
    setSelectedIconName("Package");
  };

  const handleSaveIconToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = iconLabel.trim();
    if (!trimmedLabel || !selectedIconName) {
      showError("Please provide a label and select an icon.", "Missing Fields");
      return;
    }

    setBusy(true);
    try {
      const isEdit = Boolean(editingIconId);
      const oldToken = isEdit
        ? iconTokens.find((t) => t._id === editingIconId)
        : null;

      const res = await fetch("/api/icon-tokens", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit
            ? {
                _id: editingIconId,
                label: trimmedLabel,
                iconName: selectedIconName,
              }
            : { label: trimmedLabel, iconName: selectedIconName }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(
          data.error || "Failed to save icon token.",
          "Save Icon Failed"
        );
        return;
      }

      if (oldToken && oldToken.iconName !== selectedIconName) {
        onIconRenamed?.(oldToken.iconName, selectedIconName);
      }
      resetIconForm();
      await onRefresh();
      showSuccess(
        isEdit
          ? `Icon token "${trimmedLabel}" updated.`
          : `Icon token "${trimmedLabel}" added.`
      );
    } catch (err: any) {
      showError(err.message || "Failed to save icon token.", "Save Failed");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteIconToken = (token: DbIconToken) => {
    showPopup({
      type: "warning",
      title: "Delete Icon Token?",
      message: `Delete "${token.label}" (${token.iconName})? Any categories using it will fall back to "Package".`,
      actionLabel: "Delete Icon",
      onAction: async () => {
        setBusy(true);
        try {
          const res = await fetch(`/api/icon-tokens?id=${token._id}`, {
            method: "DELETE",
          });
          const data = await res.json();
          if (!res.ok) {
            showError(
              data.error || "Failed to delete icon token.",
              "Delete Failed"
            );
            return;
          }
          if (editingIconId === token._id) {
            resetIconForm();
          }
          onIconDeleted?.(token.iconName);
          await onRefresh();
          showSuccess(`Icon token "${token.label}" deleted.`);
        } catch (err: any) {
          showError(
            err.message || "Failed to delete icon token.",
            "Delete Failed"
          );
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const isTagLimitReached = tags.length >= MAX_TAGS;
  const isIconLimitReached = iconTokens.length >= MAX_ICON_TOKENS;
  const filteredIcons = LUCIDE_ICON_OPTIONS.filter((opt) =>
    opt.name.toLowerCase().includes(iconSearch.trim().toLowerCase())
  );
  const SelectedIconPreview = getCategoryIcon(selectedIconName);

  return (
    <div className="fixed inset-0 z-[110] bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card rounded-card border border-card-border shadow-elevation w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-border/60 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-black text-lg text-ink">
              Manage Tags & Icon Tokens
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Add, edit, or remove database tags and category icon tokens.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manage modal"
            className="p-2 text-ink-muted hover:text-ink rounded-button hover:bg-canvas-soft transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 sm:px-6 pt-3 border-b border-border/60 flex items-center gap-2 bg-canvas-soft/50">
          <button
            type="button"
            onClick={() => setActiveTab("tags")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === "tags"
                ? "border-primary text-primary"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            <TagIcon className="w-3.5 h-3.5" />
            <span>
              Database Tags ({tags.length}/{MAX_TAGS})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("icons")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === "icons"
                ? "border-primary text-primary"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            <Shapes className="w-3.5 h-3.5" />
            <span>
              Icon Tokens ({iconTokens.length}/{MAX_ICON_TOKENS})
            </span>
          </button>
        </div>

        {/* Body */}
        <div ref={bodyRef} className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === "tags" ? (
            <div className="space-y-5">
              {/* Add Tag Form */}
              <form onSubmit={handleAddTag} className="space-y-2">
                <div className="flex gap-2.5">
                  <input
                    type="text"
                    placeholder={
                      isTagLimitReached
                        ? `Maximum of ${MAX_TAGS} tags reached`
                        : "New tag name (e.g. Eco-Friendly)"
                    }
                    disabled={isTagLimitReached}
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-button bg-canvas-soft border border-border text-xs text-ink disabled:opacity-50 focus:outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={busy || isTagLimitReached || !newTagName.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-button bg-primary text-primary-foreground font-bold text-xs hover:bg-primary-hover disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>Add Tag</span>
                  </button>
                </div>
                {isTagLimitReached && (
                  <p className="text-[11px] text-amber-600 font-medium">
                    Maximum limit of {MAX_TAGS} tags reached. Delete an existing tag to add a new one.
                  </p>
                )}
              </form>

              {/* Tag List */}
              <div className="divide-y divide-border/50 border border-border/70 rounded-theme overflow-hidden bg-canvas-soft/30">
                {tags.length === 0 ? (
                  <p className="p-6 text-center text-xs text-ink-muted">
                    No tags found. Add one above.
                  </p>
                ) : (
                  tags.map((tag) => {
                    const isEditing = editingTagId === tag._id;
                    return (
                      <div
                        key={tag._id}
                        className="flex items-center justify-between gap-3 px-4 py-3 bg-card"
                      >
                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-2">
                            <input
                              type="text"
                              value={editingTagName}
                              onChange={(e) =>
                                setEditingTagName(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleSaveTagEdit(tag);
                                } else if (e.key === "Escape") {
                                  setEditingTagId(null);
                                }
                              }}
                              autoFocus
                              className="flex-1 px-3 py-1.5 rounded-button bg-canvas-soft border border-primary text-xs text-ink focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSaveTagEdit(tag)}
                              className="p-2 rounded-button bg-primary text-primary-foreground hover:bg-primary-hover cursor-pointer"
                              title="Save"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTagId(null)}
                              className="p-2 rounded-button border border-border text-ink-muted hover:text-ink cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <TagIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                              <span className="font-bold text-xs text-ink truncate">
                                {tag.name}
                              </span>
                              <span className="text-[11px] font-mono text-ink-muted hidden sm:inline">
                                /{tag.slug}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTagId(tag._id);
                                  setEditingTagName(tag.name);
                                }}
                                className="p-2 text-ink-muted hover:text-primary hover:bg-canvas-soft rounded-button transition-colors cursor-pointer"
                                title="Edit tag"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTag(tag)}
                                className="p-2 text-ink-muted hover:text-red-500 hover:bg-red-50 rounded-button transition-colors cursor-pointer"
                                title="Delete tag"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Add / Edit Icon Token Form */}
              <form
                onSubmit={handleSaveIconToken}
                className={`p-4 rounded-theme border space-y-4 transition-colors ${
                  editingIconId
                    ? "border-primary/50 bg-primary-pale/25"
                    : "border-border/80 bg-canvas-soft/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink">
                    {editingIconId ? "Edit Icon Token" : "Add New Icon Token"}
                  </span>
                  {editingIconId && (
                    <button
                      type="button"
                      onClick={resetIconForm}
                      className="text-[11px] font-semibold text-ink-muted hover:text-ink cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-ink-muted mb-1">
                      Display Label *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Sparkles / Luxury"
                      value={iconLabel}
                      onChange={(e) => setIconLabel(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-button bg-card border border-border text-xs text-ink focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-ink-muted mb-1">
                      Selected Icon
                    </label>
                    <div className="flex items-center gap-2.5 px-3.5 py-2 min-h-[42px] rounded-button bg-card border border-border text-xs text-ink">
                      <div className="w-6 h-6 rounded bg-primary-pale text-primary flex items-center justify-center shrink-0">
                        <SelectedIconPreview className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-mono font-semibold truncate">
                        {selectedIconName}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Visual Icon Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-ink-muted">
                      Choose an Icon *
                    </label>
                    <div className="relative w-44">
                      <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Filter icons..."
                        value={iconSearch}
                        onChange={(e) => setIconSearch(e.target.value)}
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-button bg-card border border-border text-[11px] text-ink focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="max-h-52 overflow-y-auto p-3 rounded-theme bg-card border border-border">
                    {filteredIcons.length === 0 ? (
                      <p className="py-6 text-center text-xs text-ink-muted">
                        No icons match &ldquo;{iconSearch}&rdquo;.
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                        {filteredIcons.map((opt) => {
                          const IconComp = opt.component;
                          const isSelected = selectedIconName === opt.name;
                          return (
                            <button
                              key={opt.name}
                              type="button"
                              onClick={() => {
                                setSelectedIconName(opt.name);
                                if (!iconLabel.trim()) {
                                  setIconLabel(opt.name);
                                }
                              }}
                              title={opt.name}
                              className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-1.5 rounded-theme border transition-colors cursor-pointer ${
                                isSelected
                                  ? "border-primary bg-primary-pale text-primary shadow-soft"
                                  : "border-border/40 bg-canvas-soft/40 hover:bg-canvas-soft hover:border-border text-ink-muted hover:text-ink"
                              }`}
                            >
                              <IconComp className="w-4 h-4 shrink-0" />
                              <span className="text-[10px] font-semibold truncate w-full text-center leading-tight">
                                {opt.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  {isIconLimitReached && !editingIconId ? (
                    <p className="text-[11px] text-amber-600 font-medium">
                      Maximum limit of {MAX_ICON_TOKENS} icon tokens reached. Delete or edit an existing one below.
                    </p>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    disabled={
                      busy ||
                      !iconLabel.trim() ||
                      (!editingIconId && isIconLimitReached)
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-button bg-primary text-primary-foreground font-bold text-xs hover:bg-primary-hover disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : editingIconId ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>
                      {editingIconId ? "Update Icon Token" : "Add Icon Token"}
                    </span>
                  </button>
                </div>
              </form>

              {/* Existing Icon Tokens List */}
              <div className="divide-y divide-border/50 border border-border/70 rounded-theme overflow-hidden">
                {iconTokens.length === 0 ? (
                  <p className="p-6 text-center text-xs text-ink-muted bg-card">
                    No icon tokens found.
                  </p>
                ) : (
                  iconTokens.map((token) => {
                    const IconComp = getCategoryIcon(token.iconName);
                    const isEditingRow = editingIconId === token._id;
                    return (
                      <div
                        key={token._id}
                        className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                          isEditingRow ? "bg-primary-pale/30" : "bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-theme bg-primary-pale text-primary flex items-center justify-center shrink-0">
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-ink truncate">
                              {token.label}
                            </p>
                            <p className="text-[11px] font-mono text-ink-muted">
                              {token.iconName}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditIcon(token)}
                            className="p-2 text-ink-muted hover:text-primary hover:bg-canvas-soft rounded-button transition-colors cursor-pointer"
                            title="Edit icon token"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIconToken(token)}
                            className="p-2 text-ink-muted hover:text-red-500 hover:bg-red-50 rounded-button transition-colors cursor-pointer"
                            title="Delete icon token"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-border/60 bg-canvas-soft/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 min-h-[40px] rounded-button border border-border text-xs font-bold text-ink hover:bg-canvas-soft transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

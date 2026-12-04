"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AssetActivityComments } from "@/components/explore/asset-activity-comments";
import { AssetPreviewWithFaces } from "@/components/explore/asset-preview-with-faces";
import { originalDownloadPath } from "@/lib/immich/asset-original-path";
import { assetThumbnailPath } from "@/lib/immich/asset-thumbnail-path";
import type { AssetPreviewTarget } from "@/components/grid/asset-preview-modal";
import { AssetMetadataFields } from "@/components/assets/asset-metadata-fields";
import { PostcardTranscriptFields } from "@/components/grid/postcard-transcript-fields";
import type { TranscriptSections } from "@/lib/postcards/sections";
import { AssetTagEditor } from "@/components/explore/asset-tag-editor";
import { normalizeAssetDetail } from "@/lib/assets/grid-asset";
import { parsePostcardFileName } from "@/lib/assets/postcard-pair";
import {
  datetimeLocalToImmichDateTimeOriginal,
  immichLocalDateTimeToDatetimeLocal,
  sameImmichCaptureWallClock,
} from "@/lib/immich/captured-datetime";
import type { ImmichAssetWithEnrichment } from "@/lib/immich/types";

export type CurationPanelConfig = {
  operatorUserId: string | null;
  operatorCommentsEnabled: boolean;
};

export type AssetCurationPanelProps = {
  assetId: string;
  albumId: string | null;
  asset: ImmichAssetWithEnrichment | null;
  defaultScanDpi?: number;
  loading: boolean;
  operatorUserId: string | null;
  operatorCommentsEnabled: boolean;
  onAssetUpdated: (asset: ImmichAssetWithEnrichment) => void;
  onAssetDeleted: (assetId: string) => void;
  /** Writing side of a postcard pair already loaded in the grid. */
  writingMate?: AssetPreviewTarget | null;
  /** Stored transcription for this postcard, when one has been obtained. */
  transcript?: TranscriptSections | null;
  /** Keep the grid hover in step after a section is saved. */
  onTranscriptSaved?: (sections: TranscriptSections) => void;
  /** Open zoom/pan full-image modal for the clicked side. Grid selects only. */
  onOpenFullPreview?: (asset: AssetPreviewTarget) => void;
};

export function AssetCurationPanel({
  assetId,
  albumId,
  asset,
  loading,
  operatorUserId,
  operatorCommentsEnabled,
  onAssetUpdated,
  onAssetDeleted,
  onOpenFullPreview,
  writingMate = null,
  transcript = null,
  onTranscriptSaved,
  defaultScanDpi = 600,
}: AssetCurationPanelProps) {
  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Loading details…</p>
    );
  }

  if (!asset) {
    return (
      <p className="text-sm text-destructive">Could not load asset details.</p>
    );
  }

  return (
    <div className="space-y-4">
      {writingMate ? (
        <div className="space-y-3">
          <PostcardSidePreview
            label="Picture"
            asset={{
              id: assetId,
              originalFileName: asset.originalFileName,
              type: asset.type,
            }}
            showFaces
            onOpenFullPreview={onOpenFullPreview}
            download
          />
          <PostcardSidePreview
            label="Message"
            asset={writingMate}
            onOpenFullPreview={onOpenFullPreview}
            download
          />
        </div>
      ) : (
        <div className="relative">
          <AssetPreviewWithFaces
            assetId={assetId}
            alt={asset.originalFileName}
            onOpenFullPreview={
              onOpenFullPreview
                ? () =>
                    onOpenFullPreview({
                      id: assetId,
                      originalFileName: asset.originalFileName,
                      type: asset.type,
                    })
                : undefined
            }
          />
          <DownloadOriginalButton
            assetId={assetId}
            fileName={asset.originalFileName}
          />
        </div>
      )}
      {transcript ? (
        <PostcardTranscriptFields
          key={parsePostcardFileName(asset.originalFileName)?.stamp ?? asset.id}
          pairId={parsePostcardFileName(asset.originalFileName)?.stamp ?? ""}
          sections={transcript}
          onSaved={onTranscriptSaved}
        />
      ) : null}
      <AssetTagEditor
        key={`tags-${asset.id}`}
        assetId={assetId}
        asset={asset}
        onAssetUpdated={onAssetUpdated}
      />
      <AssetMetadataEditor
        key={asset.id}
        assetId={assetId}
        asset={asset}
        onAssetUpdated={onAssetUpdated}
      />
      <AssetMetadataFields
        asset={asset}
        enrichment={asset.curatorEnrichment}
        defaultScanDpi={defaultScanDpi}
        hideStoredIds={["tags"]}
      />
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Asset ID
        </p>
        <code className="text-xs">{assetId}</code>
      </div>
      <AssetDeleteActions assetId={assetId} onAssetDeleted={onAssetDeleted} />
      {albumId ? (
        <AssetActivityComments
          key={`${albumId}-${assetId}`}
          albumId={albumId}
          assetId={assetId}
          operatorUserId={operatorUserId}
          operatorCommentsEnabled={operatorCommentsEnabled}
        />
      ) : (
        <p className="border-t border-border pt-4 text-xs text-muted-foreground">
          Open this photo from an album-scoped view to see and post comments.
        </p>
      )}
    </div>
  );
}

function PostcardSidePreview({
  label,
  asset,
  showFaces = false,
  download = false,
  onOpenFullPreview,
}: {
  label: string;
  asset: AssetPreviewTarget;
  showFaces?: boolean;
  download?: boolean;
  onOpenFullPreview?: (asset: AssetPreviewTarget) => void;
}) {
  const open = onOpenFullPreview
    ? () => onOpenFullPreview(asset)
    : undefined;
  return (
    <figure className="space-y-1">
      <figcaption className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </figcaption>
      <div className="relative">
        {showFaces ? (
          <AssetPreviewWithFaces
            assetId={asset.id}
            alt={asset.originalFileName}
            onOpenFullPreview={open}
          />
        ) : (
          <button
            type="button"
            className="block w-full overflow-hidden rounded-md bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={open}
            disabled={!open}
            aria-label={`Open full image preview of ${label}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={assetThumbnailPath(asset.id, "preview")}
              alt={asset.originalFileName}
              className="max-h-64 w-full object-contain"
            />
          </button>
        )}
        {download ? (
          <DownloadOriginalButton
            assetId={asset.id}
            fileName={asset.originalFileName}
          />
        ) : null}
      </div>
    </figure>
  );
}

function downloadOriginal(assetId: string, fileName: string) {
  const link = document.createElement("a");
  link.href = originalDownloadPath(assetId, fileName);
  link.download = fileName || "download";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function DownloadOriginalButton({
  assetId,
  fileName,
}: {
  assetId: string;
  fileName: string;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="icon-xs"
      className="absolute top-1.5 right-1.5 z-20 bg-background/85 shadow-sm"
      aria-label={`Download ${fileName}`}
      title="Download original"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        downloadOriginal(assetId, fileName);
      }}
    >
      <Download className="size-3.5" />
    </Button>
  );
}

function AssetMetadataEditor({
  assetId,
  asset,
  onAssetUpdated,
}: {
  assetId: string;
  asset: ImmichAssetWithEnrichment;
  onAssetUpdated: (asset: ImmichAssetWithEnrichment) => void;
}) {
  const [description, setDescription] = useState(asset.description ?? "");
  const [capturedLocal, setCapturedLocal] = useState(
    immichLocalDateTimeToDatetimeLocal(asset.localDateTime),
  );
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaMessage, setMetaMessage] = useState<string | null>(null);
  const descriptionFocusedRef = useRef(false);

  useEffect(() => {
    if (descriptionFocusedRef.current) return;
    setDescription(asset.description ?? "");
    setCapturedLocal(immichLocalDateTimeToDatetimeLocal(asset.localDateTime));
  }, [asset.id, asset.description, asset.localDateTime]);

  async function saveMetadata() {
    setSavingMeta(true);
    setMetaMessage(null);
    try {
      const body: { description?: string; localDateTime?: string } = {};
      if (description !== (asset.description ?? "")) {
        body.description = description;
      }
      const wallClockIso = capturedLocal
        ? datetimeLocalToImmichDateTimeOriginal(capturedLocal)
        : null;
      if (
        wallClockIso &&
        !sameImmichCaptureWallClock(wallClockIso, asset.localDateTime)
      ) {
        body.localDateTime = wallClockIso;
      }
      if (Object.keys(body).length === 0) {
        setMetaMessage("No changes to save.");
        return;
      }
      const res = await fetch(`/api/immich/assets/${assetId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setMetaMessage(data.error ?? "Save failed");
        return;
      }
      const enriched = normalizeAssetDetail(data as Record<string, unknown>);
      onAssetUpdated(enriched);
      setDescription(enriched.description ?? "");
      setCapturedLocal(
        immichLocalDateTimeToDatetimeLocal(enriched.localDateTime),
      );
      setMetaMessage("Saved.");
    } catch {
      setMetaMessage("Save failed");
    } finally {
      setSavingMeta(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-medium uppercase tracking-wide text-muted-foreground">
          Description
        </span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onFocus={() => {
            descriptionFocusedRef.current = true;
          }}
          onBlur={() => {
            descriptionFocusedRef.current = false;
          }}
          rows={4}
          className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-medium uppercase tracking-wide text-muted-foreground">
          Captured
        </span>
        <input
          type="datetime-local"
          value={capturedLocal}
          onChange={(e) => setCapturedLocal(e.target.value)}
          className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
        />
      </label>
      <Button
        type="button"
        size="sm"
        disabled={savingMeta}
        onClick={() => void saveMetadata()}
      >
        Save metadata
      </Button>
      {metaMessage ? (
        <p className="text-xs text-muted-foreground">{metaMessage}</p>
      ) : null}
    </div>
  );
}

function AssetDeleteActions({
  assetId,
  onAssetDeleted,
}: {
  assetId: string;
  onAssetDeleted: (assetId: string) => void;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDeleteAsset() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/immich/assets/${assetId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Delete failed");
        return;
      }
      setDeleteOpen(false);
      onAssetDeleted(assetId);
    } catch {
      setError("Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-2 border-t border-border pt-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="destructive"
          onClick={() => setDeleteOpen(true)}
        >
          Delete asset
        </Button>
        <Button type="button" size="sm" variant="outline" disabled title="UC-011">
          Remove from album (UC-011)
        </Button>
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete asset permanently?"
        description="This removes the scan from the target library. This cannot be undone."
        confirmLabel="Delete"
        confirmVariant="destructive"
        loading={deleting}
        onConfirm={() => void confirmDeleteAsset()}
      />
    </div>
  );
}

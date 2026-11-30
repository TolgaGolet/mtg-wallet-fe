// @ts-check
import { Text } from "@mantine/core";
import { modals } from "@mantine/modals";

/**
 * The "Delete this x?" confirmation every delete button opens; `onConfirm` runs on the confirm button.
 * @param {{ label?: string, title?: string, confirmLabel?: string, message: string, onConfirm: () => void }} options
 * Either `label` (the x) or a whole `title`.
 */
export default function openDeleteConfirm({
  label = "item",
  title = `Delete this ${label.toLowerCase()}?`,
  confirmLabel = "Confirm",
  message,
  onConfirm,
}) {
  modals.openConfirmModal({
    title,
    centered: true,
    children: <Text size="sm">{message}</Text>,
    labels: { confirm: confirmLabel, cancel: "Cancel" },
    confirmProps: { color: "red" },
    onConfirm,
  });
}

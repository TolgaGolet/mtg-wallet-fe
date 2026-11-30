import { useState } from "react";
import { Modal } from "@mantine/core";
import BackupCodes from "./BackupCodes";
import { TotpSetup } from "./TotpSetup";

/** Turns 2FA on or off; `onChange(enabled)` reports the new state. New backup codes are shown until confirmed. */
export default function TwoFactorDialog({
  opened,
  onClose,
  twoFactorEnabled,
  onChange,
}) {
  // Readable only once, so while they are shown the dialog closes only with their own button,
  // and while they are being created not at all
  const [backupCodes, setBackupCodes] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const canClose = !backupCodes && !isBusy;
  const setupTitle = twoFactorEnabled
    ? "Manage two-factor authentication"
    : "Set up two-factor authentication";

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      closeOnClickOutside={canClose}
      closeOnEscape={canClose}
      withCloseButton={canClose}
      title={backupCodes ? "Your backup codes" : setupTitle}
    >
      {backupCodes ? (
        <BackupCodes
          codes={backupCodes}
          onDone={() => {
            onClose();
            setBackupCodes(null);
          }}
        />
      ) : (
        <TotpSetup
          close={onClose}
          twoFactorEnabled={twoFactorEnabled}
          onChange={onChange}
          onBackupCodes={setBackupCodes}
          onBusyChange={setIsBusy}
        />
      )}
    </Modal>
  );
}

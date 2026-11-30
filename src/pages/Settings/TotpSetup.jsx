import { useContext, useState } from "react";
import {
  Card,
  Text,
  Button,
  TextInput,
  PasswordInput,
  Stack,
  Group,
  Alert,
  CopyButton,
  ActionIcon,
  Code,
  Skeleton,
  FocusTrap,
  Center,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import {
  IconCopy,
  IconCheck,
  IconAlertCircle,
  IconShieldLock,
} from "@tabler/icons-react";
import useAxios from "../../utils/useAxios";
import showNotification from "../../components/showNotification";
import LoadError from "../../components/LoadError";
import useApiQuery from "../../utils/useApiQuery";
import SecondFactorInput from "../../components/SecondFactorInput";
import {
  requirePassword,
  TOTP_INPUT_PROPS,
  validateSecondFactor,
  validateTotp,
} from "../../validation/rules";
import AuthContext from "../../context/AuthContext";

/** Password + code, validated as the user types: a session alone must not change 2FA. */
const useCodeForm = (validateCode) =>
  useForm({
    validateInputOnChange: true,
    initialValues: { code: "", password: "" },
    validate: { code: validateCode, password: requirePassword },
  });

/**
 * Turns 2FA on or off (TwoFactorDialog shows it).
 * `onChange(enabled)` tells the parent the new 2FA state, so it can update without a reload.
 * `onBackupCodes(codes)` hands it new backup codes, which it then shows instead of this.
 * `onBusyChange(busy)` tells it when a request runs whose answer must not be missed (it can carry those codes).
 */
export function TotpSetup({
  close,
  twoFactorEnabled,
  onChange,
  onBackupCodes,
  onBusyChange,
}) {
  const [isDisabling, setIsDisabling] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const callApi = useAxios();
  const { adoptTokens } = useContext(AuthContext);
  const enableForm = useCodeForm(validateTotp);
  const disableForm = useCodeForm(validateSecondFactor);
  // Only a user without 2FA needs a new secret and QR code
  const setupQuery = useApiQuery(
    (signal) =>
      twoFactorEnabled
        ? Promise.resolve(null)
        : callApi
            .post("auth/totp/setup", {}, { signal })
            .then((response) => response?.data),
    [twoFactorEnabled]
  );
  const qrData = setupQuery.data;
  const loading = setupQuery.loading || isDisabling;
  const loadError = Boolean(setupQuery.error);

  const run = (setRunning, request, onDone) => {
    const setBusy = (busy) => {
      setRunning(busy);
      onBusyChange(busy);
    };
    setBusy(true);
    request
      .then(onDone)
      .catch(() => {
        // The API client has shown the error
      })
      .finally(() => setBusy(false));
  };

  const verifyAndEnableTotp = ({ code, password }) => {
    run(
      setVerifying,
      callApi.post("auth/totp/verify-setup", { code, password }),
      ({ data }) => {
        // Enabling 2FA revokes every session, this one too, and answers a fresh token pair:
        // keep using the old tokens and the next request logs the user out
        if (data?.accessToken) {
          adoptTokens(data);
        }
        showNotification("2FA has been successfully enabled!", "success");
        onBackupCodes(data.backupCodes);
        onChange(true);
      }
    );
  };

  const handleRegenerate = ({ code, password }) => {
    run(
      setIsRegenerating,
      callApi.post("auth/totp/backup-codes", { code, password }),
      ({ data }) => onBackupCodes(data.backupCodes)
    );
  };

  const handleDisable2FA = ({ code, password }) => {
    run(
      setIsDisabling,
      callApi.post("auth/totp/disable", { code, password }),
      () => {
        showNotification("2FA has been successfully disabled!", "success");
        close();
        onChange(false);
      }
    );
  };

  if (twoFactorEnabled) {
    return (
      <Card shadow="sm" padding="lg" radius="md" withBorder>
        <Stack gap="md">
          <Alert
            icon={<IconShieldLock size="1rem" />}
            title="2FA is Currently Enabled"
            color="teal"
          >
            Your account is currently protected with two-factor authentication.
            To disable it or to get new backup codes, please enter your password
            and a current code.
          </Alert>

          <form onSubmit={disableForm.onSubmit(handleDisable2FA)}>
            <Stack gap="md">
              <SecondFactorInput
                label="Current 2FA Code"
                placeholder="6-digit code or backup code"
                {...disableForm.getInputProps("code")}
                autoFocus
              />
              <PasswordInput
                label="Password"
                autoComplete="current-password"
                {...disableForm.getInputProps("password")}
                required
                size="md"
              />

              <Group justify="center">
                <Button
                  variant="light"
                  loading={isRegenerating}
                  disabled={!disableForm.isValid() || loading}
                  onClick={disableForm.onSubmit(handleRegenerate)}
                  size="md"
                >
                  Get new backup codes
                </Button>
                <Button
                  type="submit"
                  color="red"
                  loading={loading}
                  disabled={!disableForm.isValid() || isRegenerating}
                  size="md"
                >
                  Verify and Disable 2FA
                </Button>
              </Group>
            </Stack>
          </form>
        </Stack>
      </Card>
    );
  }

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Stack gap="md">
        {loading ? (
          <>
            <Skeleton height={190} mt={10} />
            <Skeleton height={250} mt={10} />
          </>
        ) : loadError ? (
          <LoadError
            title="Couldn't start 2FA setup"
            onRetry={setupQuery.retry}
          />
        ) : (
          <>
            <Alert
              icon={<IconAlertCircle size="1rem" />}
              title="Important!"
              color="yellow"
            >
              Scan this QR code with your authenticator app (Google
              Authenticator, Microsoft Authenticator, etc.). If you can't scan
              the QR code, you can manually enter the secret key below.
            </Alert>

            <Card.Section p="md">
              <div style={{ display: "flex", justifyContent: "center" }}>
                <img
                  src={`data:image/png;base64,${qrData.qrCodeImage}`}
                  alt="2FA QR Code"
                  style={{ width: 200, height: 200 }}
                />
              </div>
            </Card.Section>
            <Center>
              <form onSubmit={enableForm.onSubmit(verifyAndEnableTotp)}>
                <FocusTrap active={true}>
                  <Text size="sm">Secret Key:</Text>
                  <Group gap="xs" mt="xs" mb="sm">
                    <Code>{qrData.secret}</Code>
                    <CopyButton value={qrData.secret} timeout={2000}>
                      {({ copied, copy }) => (
                        <ActionIcon
                          color={copied ? "teal" : "gray"}
                          onClick={copy}
                          aria-label={
                            copied ? "Secret key copied" : "Copy secret key"
                          }
                        >
                          {copied ? (
                            <IconCheck size="1rem" aria-hidden />
                          ) : (
                            <IconCopy size="1rem" aria-hidden />
                          )}
                        </ActionIcon>
                      )}
                    </CopyButton>
                  </Group>

                  <TextInput
                    label="Verification Code"
                    placeholder="Enter the 6-digit code"
                    {...enableForm.getInputProps("code")}
                    {...TOTP_INPUT_PROPS}
                    autoFocus
                    size="md"
                  />
                  <PasswordInput
                    label="Password"
                    autoComplete="current-password"
                    {...enableForm.getInputProps("password")}
                    required
                    mt="sm"
                    size="md"
                  />

                  <Group justify="space-between">
                    <Button
                      type="submit"
                      loading={verifying}
                      disabled={!enableForm.isValid()}
                      style={{ margin: "auto" }}
                      mt="md"
                      size="md"
                    >
                      Verify and Enable 2FA
                    </Button>
                  </Group>
                </FocusTrap>
              </form>
            </Center>
          </>
        )}
      </Stack>
    </Card>
  );
}

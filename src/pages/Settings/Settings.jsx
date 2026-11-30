import { useContext, useState } from "react";
import {
  TextInput,
  PasswordInput,
  Button,
  Box,
  Title,
  Switch,
  Modal,
  Container,
  Stack,
  Text,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import TwoFactorDialog from "./TwoFactorDialog";
import useAxios from "../../utils/useAxios";
import showNotification from "../../components/showNotification";
import { useForm } from "@mantine/form";
import PasswordStrength from "../../components/PasswordStrength";
import TrustedDevices from "./TrustedDevices";
import { SecureDeleteAccount } from "./SecureDeleteAccount";
import AuthContext from "../../context/AuthContext";
import LoadError from "../../components/LoadError";
import SecondFactorInput from "../../components/SecondFactorInput";
import useApiQuery from "../../utils/useApiQuery";
import {
  requirePassword,
  validateEmail,
  validatePassword,
  validatePersonName,
  validateSecondFactor,
  validateSurname,
} from "../../validation/rules";

/** The fields UpdateSettingsRequest accepts; a user registered without a surname has null there */
const toProfile = (data) => ({
  email: data?.email ?? "",
  name: data?.name ?? "",
  surname: data?.surname ?? "",
});

const SettingsPage = () => {
  // Separate flags, so saving the profile doesn't show a spinner in the password dialog
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const { logoutUser } = useContext(AuthContext);
  const [
    passwordModalOpened,
    { open: openPasswordModal, close: closePasswordModal },
  ] = useDisclosure(false);
  const [
    deleteModalOpened,
    { open: openDeleteModal, close: closeDeleteModal },
  ] = useDisclosure(false);
  const [
    twoFactorModalOpened,
    { open: openTwoFactorModal, close: closeTwoFactorModal },
  ] = useDisclosure(false);
  const callApi = useAxios();
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  // The address in use, and the one that replaces it once its link has been opened
  const [savedEmail, setSavedEmail] = useState(null);
  const [pendingEmail, setPendingEmail] = useState(null);
  const userInfoForm = useForm({
    validateInputOnBlur: true,
    initialValues: {
      email: "",
      name: "",
      surname: "",
      currentPassword: "",
      verificationCode: "",
    },

    validate: {
      email: validateEmail,
      name: validatePersonName,
      surname: validateSurname,
      // Only a new email address needs the password (and a code when 2FA is on)
      currentPassword: (val, { email }) =>
        isNewEmail(email) ? requirePassword(val) : null,
      verificationCode: (val, { email }) =>
        isNewEmail(email) && twoFactorEnabled
          ? validateSecondFactor(val)
          : null,
    },
  });
  const changePasswordForm = useForm({
    validateInputOnChange: true,
    initialValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },

    validate: {
      // The server checks whether the current password is right
      currentPassword: requirePassword,
      newPassword: validatePassword,
      confirmPassword: (val, { newPassword }) => {
        if (val !== newPassword) {
          return "Passwords do not match";
        }
        return null;
      },
    },
  });

  const settingsQuery = useApiQuery(
    (signal) => callApi.get("settings", { signal }).then((r) => r.data),
    [],
    {
      onSuccess: (data) => {
        setTwoFactorEnabled(Boolean(data?.totpEnabled));
        setSavedEmail(data?.email ?? null);
        setPendingEmail(data?.pendingEmail ?? null);
        userInfoForm.setValues(toProfile(data));
      },
    }
  );
  const isNewEmail = (email) => Boolean(savedEmail) && email !== savedEmail;
  const isEmailChanged = isNewEmail(userInfoForm.values.email);
  const isLoading = settingsQuery.loading || isSavingProfile;
  const loadError = Boolean(settingsQuery.error);

  const handleChangeUserInfo = (values) => {
    const { email, ...names } = toProfile(values);
    setIsSavingProfile(true);
    callApi
      .post("settings/update", {
        ...names,
        // Only when the user changed it: the address shown may no longer be the one in use
        // (its successor confirmed in another tab), and sending it would ask to change it back
        ...(isEmailChanged && {
          email,
          currentPassword: values.currentPassword,
          ...(twoFactorEnabled && {
            verificationCode: values.verificationCode,
          }),
        }),
      })
      .then(({ data }) => {
        setIsSavingProfile(false);
        // The old address stays in use until the new one is confirmed; typed secrets don't stay
        const emailInUse = data?.email ?? savedEmail;
        setSavedEmail(emailInUse);
        setPendingEmail(data?.pendingEmail ?? null);
        userInfoForm.setValues({
          email: emailInUse,
          currentPassword: "",
          verificationCode: "",
        });
        showNotification(
          isEmailChanged && email !== emailInUse
            ? "Settings saved. Open the link we sent to your new email address to start using it"
            : "Settings saved successfully",
          "success"
        );
      })
      .catch(() => setIsSavingProfile(false));
  };

  // Typed passwords must not survive closing the dialog
  const closePasswordDialog = () => {
    changePasswordForm.reset();
    closePasswordModal();
  };

  // The backend revokes every session on a password change (this one too), so the user logs in again
  const handleChangePassword = ({
    currentPassword,
    newPassword,
    confirmPassword,
  }) => {
    setIsSavingPassword(true);
    callApi
      .post("user/change-password", {
        currentPassword,
        newPassword,
        confirmPassword,
      })
      .then(() => {
        setIsSavingPassword(false);
        closePasswordDialog();
        logoutUser("Password changed. Please log in again");
      })
      .catch(() => setIsSavingPassword(false));
  };

  // Errors propagate so the dialog stays open; the API client has already shown the server's message.
  // Logging out clears the deleted user's tokens, which the backend has already revoked.
  const handleDeleteAccount = async (credentials) => {
    await callApi.delete("settings/account", { data: credentials });
    logoutUser("Your account has been deleted");
  };

  return (
    <Container size="sm">
      <Box p={{ base: "md", sm: "xl" }}>
        <Title order={2} mb="md" ta="center">
          Settings
        </Title>
        {loadError && (
          <LoadError
            mb="md"
            title="Couldn't load your settings"
            onRetry={settingsQuery.retry}
          />
        )}
        <Stack gap="sm">
          <form onSubmit={userInfoForm.onSubmit(handleChangeUserInfo)}>
            <TextInput
              label="Email"
              {...userInfoForm.getInputProps("email")}
              required
              size="md"
            />
            <Text size="sm" c="dimmed" role="status">
              {pendingEmail &&
                `Waiting for confirmation: ${pendingEmail}. Until then your current address stays in use.`}
            </Text>
            {isEmailChanged && (
              <>
                <PasswordInput
                  label="Current Password"
                  description="Needed to change your email address"
                  autoComplete="current-password"
                  {...userInfoForm.getInputProps("currentPassword")}
                  required
                  size="md"
                />
                {twoFactorEnabled && (
                  <SecondFactorInput
                    label="2FA Code"
                    description="The 6-digit code or a backup code"
                    {...userInfoForm.getInputProps("verificationCode")}
                  />
                )}
              </>
            )}
            <TextInput
              label="Name"
              {...userInfoForm.getInputProps("name")}
              required
              size="md"
            />
            <TextInput
              label="Surname"
              {...userInfoForm.getInputProps("surname")}
              size="md"
            />
            <Button
              type="submit"
              loading={isLoading}
              disabled={loadError}
              mt="lg"
              size="md"
            >
              Save Settings
            </Button>
          </form>
          <Switch
            label="Two-Factor Authentication (TOTP)"
            labelPosition="left"
            checked={twoFactorEnabled}
            disabled={isLoading || loadError}
            onChange={() => openTwoFactorModal()}
            size="md"
            fw={500}
            styles={{ body: { justifyContent: "space-between" } }}
          />
        </Stack>
        <Stack align="flex-start" justify="center" gap="xs" mt="md">
          <Button onClick={openPasswordModal} size="md">
            Change Password
          </Button>
          {/* The dialog asks for a 2FA code only once settings say whether 2FA is on */}
          <Button
            color="red"
            onClick={openDeleteModal}
            disabled={isLoading || loadError}
            size="md"
          >
            Delete Account
          </Button>
        </Stack>
        <Modal
          opened={passwordModalOpened}
          onClose={closePasswordDialog}
          title="Change Password"
          closeOnClickOutside={false}
        >
          <Stack gap="sm">
            <form onSubmit={changePasswordForm.onSubmit(handleChangePassword)}>
              <PasswordInput
                label="Current Password"
                placeholder="Current Password"
                {...changePasswordForm.getInputProps("currentPassword")}
                required
                size="md"
              />
              <PasswordInput
                label="New Password"
                placeholder="New Password"
                {...changePasswordForm.getInputProps("newPassword")}
                required
                size="md"
              />
              <PasswordInput
                label="Confirm Password"
                placeholder="Confirm Password"
                {...changePasswordForm.getInputProps("confirmPassword")}
                required
                size="md"
              />
              <PasswordStrength value={changePasswordForm.values.newPassword} />
              <Button
                type="submit"
                loading={isSavingPassword}
                mt="lg"
                size="md"
              >
                Change Password
              </Button>
            </form>
          </Stack>
        </Modal>
        <TrustedDevices />
        <SecureDeleteAccount
          opened={deleteModalOpened}
          onClose={closeDeleteModal}
          onDelete={handleDeleteAccount}
          twoFactorEnabled={twoFactorEnabled}
        />
        <TwoFactorDialog
          opened={twoFactorModalOpened}
          onClose={closeTwoFactorModal}
          twoFactorEnabled={twoFactorEnabled}
          onChange={setTwoFactorEnabled}
        />
      </Box>
    </Container>
  );
};

export default SettingsPage;

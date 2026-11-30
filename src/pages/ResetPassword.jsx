import { useContext, useEffect, useState } from "react";
import AuthContext from "../context/AuthContext";
import { useNavigate, useParams } from "react-router-dom";
import {
  Paper,
  Container,
  Button,
  FocusTrap,
  Title,
  Text,
  PasswordInput,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import PasswordStrength from "../components/PasswordStrength";
import SecondFactorInput from "../components/SecondFactorInput";
import openSuccessDialog from "../components/openSuccessDialog";
import { saveDeviceToken } from "../utils/deviceToken";
import { publicApi } from "../api/client";
import { getErrorCode, SECOND_FACTOR_REQUIRED } from "../api/errorCodes";
import { validatePassword, validateSecondFactor } from "../validation/rules";

const ResetPassword = () => {
  const { user } = useContext(AuthContext);
  const { token } = useParams();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  // Known only from the server's answer: accounts with 2FA need a code besides the emailed link
  const [isCodeRequired, setIsCodeRequired] = useState(false);
  const form = useForm({
    validateInputOnChange: true,
    initialValues: {
      password: "",
      confirmPassword: "",
      verificationCode: "",
    },

    validate: {
      password: validatePassword,
      confirmPassword: (val, { password }) => {
        if (val !== password) {
          return "Passwords do not match";
        }
        return null;
      },
      verificationCode: (val) =>
        isCodeRequired ? validateSecondFactor(val) : null,
    },
  });

  useEffect(() => {
    if (user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (values) => {
    setIsLoading(true);
    try {
      const { data } = await publicApi.post(
        `auth/password-reset/reset/${token}`,
        {
          password: values.password,
          ...(isCodeRequired && { verificationCode: values.verificationCode }),
        }
      );
      // Resetting makes this browser a trusted device
      if (data?.username) {
        saveDeviceToken(data.username, data.deviceToken);
      }
      openSuccessDialog({
        title: "Password reset successful",
        message:
          "Your password has been reset successfully. You can now login.",
        onOk: () => navigate("/", { replace: true }),
      });
    } catch (error) {
      if (getErrorCode(error.response) === SECOND_FACTOR_REQUIRED) {
        setIsCodeRequired(true);
      }
      // The API client has shown the server's message or a network error
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Container size={420} my={40}>
      <Paper withBorder shadow="md" p={30} mt={30} radius="md">
        <Title order={2} mb="md">
          Reset password
        </Title>
        <Text mb="md">Enter your new password to reset your password.</Text>
        <FocusTrap active={true}>
          <form onSubmit={form.onSubmit(handleSubmit)}>
            <PasswordInput
              label="Password"
              placeholder="Password"
              {...form.getInputProps("password")}
              required
              size="md"
            />
            <PasswordInput
              label="Confirm password"
              placeholder="Confirm password"
              {...form.getInputProps("confirmPassword")}
              required
              size="md"
            />
            <PasswordStrength value={form.values.password} />
            {isCodeRequired && (
              <SecondFactorInput
                label="2FA code"
                description="The 6-digit code from your authenticator app, or a backup code"
                {...form.getInputProps("verificationCode")}
                autoFocus
                mt="md"
              />
            )}
            <Button
              type="submit"
              loading={isLoading}
              fullWidth
              mt="xl"
              size="md"
            >
              Confirm
            </Button>
          </form>
        </FocusTrap>
      </Paper>
    </Container>
  );
};

export default ResetPassword;

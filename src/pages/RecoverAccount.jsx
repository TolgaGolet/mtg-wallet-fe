import TokenActionPage from "../components/TokenActionPage";

export default function RecoverAccount() {
  return (
    <TokenActionPage
      title="Account recovery"
      url={(token) => `auth/account-recovery/recover/${token}`}
      successMessage="Two-factor authentication will be turned off for your account in 72 hours. We have emailed you a link to cancel this; signing in with an authenticator or backup code cancels it too."
    />
  );
}

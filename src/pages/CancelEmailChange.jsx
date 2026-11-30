import { useContext } from "react";
import TokenActionPage from "../components/TokenActionPage";
import AuthContext from "../context/AuthContext";

export default function CancelEmailChange() {
  const { endLocalSession } = useContext(AuthContext);

  return (
    <TokenActionPage
      title="Cancel email change"
      url={(token) => `email-verification/cancel-change/${token}`}
      successMessage="Your email address stays as it was, and every device has been signed out. Set a new password now with “Forgot password?” on the login page."
      // The server signed this account out everywhere: a dead session here would keep the login page closed
      onSuccess={(data) => endLocalSession(data?.username)}
    />
  );
}

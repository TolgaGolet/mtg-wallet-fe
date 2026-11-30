import { TextInput } from "@mantine/core";

/**
 * A required field for an authenticator code or a backup code (so no number pad). Validate it with
 * `validateSecondFactor`; every prop goes to the TextInput.
 */
export default function SecondFactorInput(props) {
  return (
    <TextInput
      maxLength={14}
      autoComplete="one-time-code"
      autoCapitalize="characters"
      required
      size="md"
      {...props}
    />
  );
}

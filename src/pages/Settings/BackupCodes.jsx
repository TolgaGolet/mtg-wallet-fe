import {
  Alert,
  Button,
  Code,
  CopyButton,
  Group,
  SimpleGrid,
  Stack,
} from "@mantine/core";
import { IconAlertCircle, IconCheck, IconCopy } from "@tabler/icons-react";

/** Shows freshly created backup codes; the server can't show them again. */
export default function BackupCodes({ codes, onDone }) {
  const text = codes.join("\n");

  return (
    <Stack gap="md">
      <Alert
        icon={<IconAlertCircle size="1rem" aria-hidden />}
        title="Save these codes now"
        color="yellow"
      >
        Each code signs you in once when you don't have your authenticator. They
        won't be shown again, and they replace any earlier codes.
      </Alert>
      <SimpleGrid cols={2} spacing="xs" component="ul" p={0} m={0}>
        {codes.map((code) => (
          <li key={code} style={{ listStyle: "none" }}>
            <Code fz="md">{code}</Code>
          </li>
        ))}
      </SimpleGrid>
      <Group>
        <CopyButton value={text} timeout={2000}>
          {({ copied, copy }) => (
            <Button
              variant="light"
              onClick={copy}
              leftSection={
                copied ? (
                  <IconCheck size="1rem" aria-hidden />
                ) : (
                  <IconCopy size="1rem" aria-hidden />
                )
              }
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          )}
        </CopyButton>
        <Button
          component="a"
          variant="light"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
          download="mtg-wallet-backup-codes.txt"
        >
          Download
        </Button>
      </Group>
      <Button onClick={onDone} size="md" data-autofocus>
        I have saved my codes
      </Button>
    </Stack>
  );
}

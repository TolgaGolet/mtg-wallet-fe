import { useContext, useState } from "react";
import { Badge, Button, Card, Group, Stack, Text, Title } from "@mantine/core";
import AuthContext from "../../context/AuthContext";
import ListSkeleton from "../../components/ListSkeleton";
import LoadError from "../../components/LoadError";
import openDeleteConfirm from "../../components/openDeleteConfirm";
import showNotification from "../../components/showNotification";
import useApiQuery from "../../utils/useApiQuery";
import useAxios from "../../utils/useAxios";
import deviceLabel from "../../utils/deviceLabel";
import { forgetDeviceToken } from "../../utils/deviceToken";
import { LIMITS } from "../../validation/rules";

const formatDate = (value) => new Date(value).toLocaleString();

/** The browsers the account is or was signed in on. Removing one ends its session. */
export default function TrustedDevices() {
  const callApi = useAxios();
  const { user, logoutUser } = useContext(AuthContext);
  const username = user?.sub;
  // Which removal is running: a device id, "others", or null
  const [removing, setRemoving] = useState(null);
  const query = useApiQuery(
    (signal) =>
      callApi
        .get("settings/trusted-devices", { signal })
        .then((response) => response.data),
    [username]
  );
  const devices = query.data ?? [];
  const hasOthers = devices.some((device) => !device.current);

  const run = (key, request, onDone) => {
    setRemoving(key);
    request
      .then(onDone)
      .catch(() => {
        // The API client has shown the error
      })
      .finally(() => setRemoving(null));
  };

  const reload = (message) => {
    showNotification(message, "success");
    query.retry();
  };

  const confirm = (message, onConfirm) =>
    openDeleteConfirm({
      title: "Remove device?",
      confirmLabel: "Remove",
      message,
      onConfirm,
    });

  const remove = (device) =>
    confirm(
      device.current
        ? "You will be signed out on this device."
        : `${deviceLabel(device.userAgent)} will be signed out right away.`,
      () =>
        run(
          device.id,
          callApi.delete(`settings/trusted-devices/${device.id}`),
          () => {
            if (device.current) {
              forgetDeviceToken(username);
              logoutUser("This device has been removed and signed out");
            } else {
              reload("The device has been signed out");
            }
          }
        )
    );

  const removeOthers = () =>
    confirm("Every device except this one will be signed out right away.", () =>
      run(
        "others",
        callApi.post("settings/trusted-devices/remove-others"),
        () => reload("All other devices have been signed out")
      )
    );

  const renderList = () => {
    if (query.loading) {
      return <ListSkeleton count={2} height={80} />;
    }
    if (query.error) {
      return (
        <LoadError title="Couldn't load your devices" onRetry={query.retry} />
      );
    }
    if (devices.length === 0) {
      return <Text c="dimmed">No devices yet.</Text>;
    }
    return (
      <Stack component="ul" gap="xs" p={0} m={0}>
        {devices.map((device) => {
          const label = deviceLabel(device.userAgent);
          const lastActive = formatDate(device.lastUsedAt);
          return (
            <Card
              component="li"
              key={device.id}
              withBorder
              padding="sm"
              radius="md"
              style={{ listStyle: "none" }}
            >
              <Group justify="space-between">
                <div>
                  <Group gap="xs">
                    <Text fw={500}>{label}</Text>
                    {device.current && <Badge>This device</Badge>}
                  </Group>
                  <Text size="sm" c="dimmed">
                    Last active {lastActive}
                  </Text>
                  <Text size="sm" c="dimmed">
                    Added {formatDate(device.createdDate)}
                  </Text>
                </div>
                <Button
                  variant="light"
                  color="red"
                  loading={removing === device.id}
                  disabled={removing !== null}
                  onClick={() => remove(device)}
                  aria-label={`Remove ${label}, last active ${lastActive}`}
                >
                  Remove
                </Button>
              </Group>
            </Card>
          );
        })}
      </Stack>
    );
  };

  return (
    <Stack component="section" gap="sm" mt="xl" aria-labelledby="devices-title">
      <Title order={3} id="devices-title">
        Your devices
      </Title>
      <Text size="sm" c="dimmed">
        Browsers you have signed in from. Removing one signs it out right away.
        Don't recognise one? Remove it and change your password. You can be
        signed in on up to {LIMITS.trustedDevices} devices.
      </Text>
      {renderList()}
      {hasOthers && (
        <Button
          variant="light"
          color="red"
          loading={removing === "others"}
          disabled={removing !== null}
          onClick={removeOthers}
          style={{ alignSelf: "flex-start" }}
        >
          Remove all others
        </Button>
      )}
    </Stack>
  );
}

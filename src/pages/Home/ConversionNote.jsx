// @ts-check
import { Group, Stack, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { formatDateTime } from "../../utils/dates";
import { formatRate } from "../../utils/format";

/**
 * One unit of `currency` is worth `rate` in the shown currency.
 * @typedef {{ currency: { value: string }, rate: number }} UsedRate
 */

/**
 * "1 USD = 40.50 TRY", from the currency worth more, so the number never starts with "0.0".
 * @param {UsedRate} usedRate
 * @param {string} shownCurrency
 */
function rateLabel({ currency, rate }, shownCurrency) {
  return rate >= 1
    ? `1 ${currency.value} = ${formatRate(rate)} ${shownCurrency}`
    : `1 ${shownCurrency} = ${formatRate(1 / rate)} ${currency.value}`;
}

/** @param {{ children: import("react").ReactNode }} props */
function Warning({ children }) {
  return (
    <Group role="status" gap={6} wrap="nowrap" align="flex-start">
      <IconAlertTriangle
        size="1rem"
        stroke={1.5}
        color="var(--mantine-color-orange-6)"
        style={{ flexShrink: 0 }}
        aria-hidden
      />
      <Text size="xs">{children}</Text>
    </Group>
  );
}

/**
 * Under Home's total: the exchange rates it was worked out with, and a warning when they are
 * outdated or missing. Nothing when no amount had to be converted (`conversion` is null then, and
 * undefined from a backend that doesn't convert yet).
 * @param {{
 *   conversion?: { available: boolean, outdated: boolean, publishedAt: string | null, rates: UsedRate[] } | null,
 *   currency: string,
 * }} props
 */
export default function ConversionNote({ conversion, currency }) {
  if (!conversion) {
    return null;
  }
  if (!conversion.available) {
    return (
      <Stack mt="xs">
        <Warning>
          Exchange rates aren&apos;t available right now, so only your{" "}
          {currency} accounts are counted.
        </Warning>
      </Stack>
    );
  }
  return (
    <Stack gap={4} mt="xs">
      <Text size="xs" c="dimmed">
        {conversion.rates.map((rate) => rateLabel(rate, currency)).join(" · ")}
        {` (${formatDateTime(conversion.publishedAt)})`}
      </Text>
      {conversion.outdated && (
        <Warning>
          These exchange rates are out of date, so the total may be a little
          off.
        </Warning>
      )}
    </Stack>
  );
}

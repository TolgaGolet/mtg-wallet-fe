// @ts-check
import { Group, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { formatDateTime } from "../../utils/dates";
import { formatRate } from "../../utils/format";

/**
 * One unit of `currency` is worth `rate` in the shown currency.
 * @typedef {{ currency: { value: string }, rate: number }} UsedRate
 */

/** @typedef {{ available: boolean, outdated: boolean, publishedAt: string | null, rates: UsedRate[] }} Conversion */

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

/**
 * @param {Conversion | null | undefined} conversion
 * @param {string} currency
 */
function warningText(conversion, currency) {
  if (conversion && !conversion.available) {
    return `Exchange rates aren't available right now, so only your ${currency} accounts are counted.`;
  }
  if (conversion?.outdated) {
    return "These exchange rates are out of date, so the total may be a little off.";
  }
  return null;
}

/**
 * Under Home's total: the exchange rates it was worked out with, and a warning when they are
 * outdated or missing. Shows nothing when no amount had to be converted (`conversion` is null
 * then, and undefined from a backend that doesn't convert yet), but keep it mounted while loading:
 * screen readers announce only what changes inside a status element that is already there.
 * @param {{ conversion?: Conversion | null, currency: string }} props
 */
export default function ConversionNote({ conversion, currency }) {
  const warning = warningText(conversion, currency);
  return (
    <>
      {conversion?.available && (
        <Text size="xs" c="dimmed" mt="xs">
          {conversion.rates
            .map((rate) => rateLabel(rate, currency))
            .join(" · ")}
          {` (${formatDateTime(conversion.publishedAt)})`}
        </Text>
      )}
      <div role="status">
        {warning && (
          <Group gap={6} mt={4} wrap="nowrap" align="flex-start">
            <IconAlertTriangle
              size="1rem"
              stroke={1.5}
              color="var(--mantine-color-orange-6)"
              style={{ flexShrink: 0 }}
              aria-hidden
            />
            <Text size="xs">{warning}</Text>
          </Group>
        )}
      </div>
    </>
  );
}

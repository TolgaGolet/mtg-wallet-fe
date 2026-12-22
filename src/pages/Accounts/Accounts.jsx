import { Group, Text } from "@mantine/core";
import cx from "clsx";
import classes from "./Accounts.module.css";
import { IconArrowRight } from "@tabler/icons-react";
import AmountFormatter from "../../components/AmountFormatter";
import ClickableCard from "../../components/ClickableCard";
import PagedEntityList from "../../components/PagedEntityList";
import { LIMITS } from "../../validation/rules";
import { formatAmount } from "../../utils/format";

const renderAccountCard = (account) => (
  <ClickableCard
    withBorder
    p="md"
    pr="xs"
    radius="md"
    key={account.id}
    to={`/accounts/${account.id}`}
    aria-label={`${account.name}, ${account.type?.label}, balance ${formatAmount(account.balance)} ${account.currency?.value}`}
  >
    {/* One line at every width: the name shrinks (with an ellipsis), the balance never does */}
    <Group justify="space-between" wrap="nowrap" gap="sm">
      <div className={classes.info}>
        <Text fz="xl" truncate className={classes.label}>
          {account.name}
        </Text>
        <Text fz="sm" truncate>
          {account.type?.label}
        </Text>
      </div>

      <Group wrap="nowrap" gap="xs" className={classes.balanceAndArrow}>
        <AmountFormatter
          prefix={account.currency?.value}
          value={account.balance}
          className={cx(
            classes.balance,
            account.balance < 0 && classes.negativeBalance
          )}
        />
        <IconArrowRight aria-hidden className={classes.arrow} />
      </Group>
    </Group>
  </ClickableCard>
);

export default function Accounts() {
  return (
    <PagedEntityList
      title="Accounts"
      entity="account"
      basePath="/accounts"
      singularLabel="Account"
      limit={LIMITS.accounts}
      renderItem={renderAccountCard}
    />
  );
}

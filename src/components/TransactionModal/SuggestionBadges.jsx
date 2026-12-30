import { Badge, rem } from "@mantine/core";
import classes from "./SuggestionBadges.module.css";

/** Quick-pick buttons under a select, e.g. recent payees or accounts. */
export default function SuggestionBadges({ items, ariaLabelPrefix, onSelect }) {
  return items.map((item) => (
    <Badge
      key={item.id}
      className={classes.badge}
      variant="light"
      mt="xs"
      mr={rem(5)}
      component="button"
      type="button"
      aria-label={`${ariaLabelPrefix} ${item.name}`}
      onClick={() => onSelect(item)}
    >
      {item.name}
    </Badge>
  ));
}

// @ts-check
import { createTheme, Switch } from "@mantine/core";

/** Where Mantine's newer defaults would change how the app already looks, this keeps the look. */
export const theme = createTheme({
  // Mantine 9 rounds corners more (md), and makes buttons and labels bolder (600)
  defaultRadius: "sm",
  fontWeights: { medium: "500" },
  components: {
    // Since Mantine 8 a switch draws a dot inside its thumb
    Switch: Switch.extend({ defaultProps: { withThumbIndicator: false } }),
  },
});

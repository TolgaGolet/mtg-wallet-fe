// @ts-check
import { createTheme } from "@mantine/core";

/** Where Mantine's newer defaults would change how the app already looks, this keeps the look. */
export const theme = createTheme({
  // Mantine 9 rounds corners more (md), and makes buttons and labels bolder (600)
  defaultRadius: "sm",
  fontWeights: { medium: "500" },
  components: {
    // Since Mantine 8 a switch draws a dot inside its thumb. Not `Switch.extend`: importing the
    // component here would put its code in the main bundle.
    Switch: { defaultProps: { withThumbIndicator: false } },
  },
});

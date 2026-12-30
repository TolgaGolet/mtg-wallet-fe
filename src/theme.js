// @ts-check
import { createTheme, rem } from "@mantine/core";

/** Where Mantine's newer defaults would change how the app already looks, this keeps the look. */
export const theme = createTheme({
  // Mantine 9 rounds corners more (md), and makes labels and titles bolder (600)
  defaultRadius: "sm",
  fontWeights: { medium: "500" },
  components: {
    // Buttons were always 600; since Mantine 9 they follow the medium weight above
    Button: { styles: { root: { fontWeight: 600 } } },
    // Mantine 9 rounds the selected item 4px less than its frame, which leaves none with "sm", and
    // makes the control flatter
    SegmentedControl: {
      styles: {
        label: { borderRadius: "var(--mantine-radius-default)" },
        indicator: { borderRadius: "var(--mantine-radius-default)" },
      },
      vars: () => ({ root: { "--sc-padding": `${rem(5)} ${rem(10)}` } }),
    },
    // Since Mantine 8 a switch draws a dot inside its thumb. Not `Switch.extend`: importing the
    // component here would put its code in the main bundle.
    Switch: { defaultProps: { withThumbIndicator: false } },
  },
});

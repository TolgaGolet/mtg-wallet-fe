// @ts-check
import { createTheme, Switch } from "@mantine/core";

/** Where Mantine's newer defaults would change how the app already looks, this keeps the look. */
export const theme = createTheme({
  components: {
    // Since Mantine 8 a switch draws a dot inside its thumb
    Switch: Switch.extend({ defaultProps: { withThumbIndicator: false } }),
  },
});

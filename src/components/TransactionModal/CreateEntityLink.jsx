// @ts-check
import { Box, Button, Text } from "@mantine/core";
import { useId } from "react";
import { useNavigate } from "react-router-dom";
import classes from "./CreateEntityLink.module.css";

/**
 * What a Select in the transaction dialog shows when nothing matches (its `nothingFoundMessage`):
 * `text`, and a button that closes the dialog and opens the create form at `path`.
 *
 * Tab can't reach it, because a Select closes its dropdown on blur. `data-combobox-option` makes it
 * one of the Select's options instead: the arrow keys choose it and Enter opens it.
 *
 * @param {{ text: string, label: string, path: string, close: () => void }} props
 */
export default function CreateEntityLink({ text, label, path, close }) {
  const navigate = useNavigate();
  const id = useId();

  return (
    <Box component="span" style={{ display: "block" }}>
      <Text size="sm" component="span" style={{ display: "block" }}>
        {text}
      </Text>
      <Button
        id={id}
        className={classes.link}
        variant="subtle"
        size="compact-sm"
        component="a"
        role="option"
        data-combobox-option
        href={path}
        onClick={(e) => {
          e.preventDefault();
          close();
          navigate(path);
        }}
      >
        {label}
      </Button>
    </Box>
  );
}
